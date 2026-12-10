import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { check, hit, keys, POLICIES, reset } from "./rate-limit";
import { sendVerificationEmail } from "./verification";

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Nhập họ tên").max(100),
    email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
    phone: z
      .string()
      .trim()
      .regex(/^(\+84|0)\d{9,10}$/, "Số điện thoại không hợp lệ")
      .optional()
      .or(z.literal("")),
    password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(72),
    confirmPassword: z.string(),
    agree: z.literal("on", { message: "Bạn cần đồng ý với Điều khoản và Chính sách bảo mật" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu nhập lại không khớp",
  });

export async function registerUser(raw: z.input<typeof registerSchema>) {
  const input = registerSchema.parse(raw);
  const passwordHash = await bcrypt.hash(input.password, 12);
  const [user] = await db
    .insert(users)
    .values({ name: input.name, email: input.email, phone: input.phone || null, passwordHash })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) throw new AppError("VALIDATION", "Email đã được đăng ký");
  await sendVerificationEmail(user.id).catch((e) => console.error("[verify-email]", e));
  return user;
}

let dummyHash: string | undefined;

/** Trả về user nếu đúng mật khẩu. So sánh hash kể cả khi không có user để tránh dò email qua thời gian phản hồi. */
export async function verifyCredentials(email: string, password: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
  dummyHash ??= await bcrypt.hash("dummy-password", 12);
  const hash = user?.passwordHash ?? dummyHash;
  const ok = await bcrypt.compare(password, hash);
  if (!user || !ok || user.isBlocked) return null;
  return user;
}

export type AuthResult =
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof verifyCredentials>>> }
  | { ok: false; reason: "invalid" | "rate_limited"; retryAfterSec?: number };

/**
 * Đăng nhập có giới hạn: sai quá 5 lần / 15 phút cho một email (hoặc 30 lần cho một IP) thì tạm khoá.
 * Khi đang bị khoá, kể cả mật khẩu đúng cũng bị từ chối — để kẻ dò không biết đã đoán trúng.
 */
export async function authenticate(email: string, password: string, ip: string | null, now = new Date()): Promise<AuthResult> {
  const emailKey = keys.loginEmail(email);
  const ipKey = ip ? keys.loginIp(ip) : null;
  const [byEmail, byIp] = await Promise.all([
    check(emailKey, POLICIES.loginEmail, now),
    ipKey ? check(ipKey, POLICIES.loginIp, now) : Promise.resolve({ allowed: true, retryAfterSec: 0, count: 0 }),
  ]);
  if (!byEmail.allowed || !byIp.allowed) {
    return { ok: false, reason: "rate_limited", retryAfterSec: Math.max(byEmail.retryAfterSec, byIp.retryAfterSec) };
  }

  const user = await verifyCredentials(email, password);
  if (!user) {
    const [e] = await Promise.all([hit(emailKey, POLICIES.loginEmail, now), ipKey && hit(ipKey, POLICIES.loginIp, now)]);
    return e.count >= POLICIES.loginEmail.max
      ? { ok: false, reason: "rate_limited", retryAfterSec: e.retryAfterSec }
      : { ok: false, reason: "invalid" };
  }
  await reset(emailKey);
  return { ok: true, user };
}
