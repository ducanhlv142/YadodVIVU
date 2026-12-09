import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { AppError } from "@/lib/errors";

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
