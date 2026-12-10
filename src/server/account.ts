import bcrypt from "bcryptjs";
import { and, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, passwordResetTokens, users } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { passwordResetEmail } from "@/lib/email-templates";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { hmacHex, safeEqual } from "@/lib/payments/crypto";

/**
 * Hồ sơ, đổi mật khẩu, khôi phục mật khẩu bằng mã OTP qua email, tài khoản Google.
 */

export const RESET_CODE_MINUTES = 15;
export const RESET_MAX_ATTEMPTS = 5;
/** Tối đa số lần xin mã trong 15 phút cho một tài khoản (chống spam email). */
export const RESET_MAX_REQUESTS = 3;

const password = z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(72);
const phone = z
  .string()
  .trim()
  .regex(/^(\+84|0)\d{9,10}$/, "Số điện thoại không hợp lệ")
  .optional()
  .or(z.literal(""));

function codeHash(userId: string, code: string) {
  return hmacHex("sha256", env().AUTH_SECRET, `pwreset:${userId}:${code}`);
}

const normEmail = (e: string) => e.trim().toLowerCase();

// ───────────────────────── Khôi phục mật khẩu ─────────────────────────

/**
 * Gửi mã 6 số. Luôn "thành công" với người gọi dù email không tồn tại / bị khoá / quá giới hạn
 * — để không ai dò được email nào đã đăng ký.
 */
export async function requestPasswordReset(rawEmail: string, now = new Date()) {
  const email = z.string().trim().email("Email không hợp lệ").parse(rawEmail);
  const [user] = await db.select().from(users).where(eq(users.email, normEmail(email)));
  if (!user || user.isBlocked) return;

  const [recent] = await db
    .select({ n: count() })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.userId, user.id),
        gt(passwordResetTokens.createdAt, new Date(now.getTime() - 15 * 60_000)),
      ),
    );
  if (recent.n >= RESET_MAX_REQUESTS) return;

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.transaction(async (tx) => {
    // Mã cũ chưa dùng bị vô hiệu — chỉ mã mới nhất có tác dụng
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));
    await tx.insert(passwordResetTokens).values({
      userId: user.id,
      codeHash: codeHash(user.id, code),
      expiresAt: new Date(now.getTime() + RESET_CODE_MINUTES * 60_000),
      createdAt: now,
    });
  });
  await sendEmail({
    to: user.email,
    ...passwordResetEmail({ appUrl: env().APP_URL, name: user.name, email: user.email, code, minutes: RESET_CODE_MINUTES }),
  });
}

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().email("Email không hợp lệ"),
    code: z.string().trim().regex(/^\d{6}$/, "Mã gồm 6 chữ số"),
    password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Mật khẩu nhập lại không khớp" });

export async function resetPassword(raw: unknown, now = new Date()) {
  const input = resetPasswordSchema.parse(raw);
  const invalid = new AppError("VALIDATION", "Mã không đúng hoặc đã hết hạn");

  const [user] = await db.select().from(users).where(eq(users.email, normEmail(input.email)));
  if (!user || user.isBlocked) throw invalid;

  const [token] = await db
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.userId, user.id),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
      ),
    )
    .orderBy(desc(passwordResetTokens.createdAt))
    .limit(1);
  if (!token) throw invalid;
  if (token.attempts >= RESET_MAX_ATTEMPTS) {
    throw new AppError("VALIDATION", "Nhập sai quá nhiều lần — hãy yêu cầu mã mới");
  }

  if (!safeEqual(codeHash(user.id, input.code), token.codeHash)) {
    await db
      .update(passwordResetTokens)
      .set({ attempts: sql`${passwordResetTokens.attempts} + 1` })
      .where(eq(passwordResetTokens.id, token.id));
    const left = RESET_MAX_ATTEMPTS - token.attempts - 1;
    throw new AppError("VALIDATION", left > 0 ? `Mã không đúng — còn ${left} lần thử` : "Nhập sai quá nhiều lần — hãy yêu cầu mã mới");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  await db.transaction(async (tx) => {
    // Đánh dấu đã dùng có điều kiện → 2 request cùng lúc chỉ 1 cái thành công
    const [used] = await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(and(eq(passwordResetTokens.id, token.id), isNull(passwordResetTokens.usedAt)))
      .returning({ id: passwordResetTokens.id });
    if (!used) throw invalid;
    await tx
      .update(users)
      // Nhận được mã qua email = đã chứng minh sở hữu email
      .set({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1`, emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, now())` })
      .where(eq(users.id, user.id));
    await tx.insert(auditLogs).values({ actorId: user.id, action: "user.password_reset", entity: "user", entityId: user.id });
  });
}

// ───────────────────────── Hồ sơ ─────────────────────────

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Nhập họ tên").max(100),
  phone,
});

export async function updateProfile(userId: string, raw: unknown) {
  const input = profileSchema.parse(raw);
  await db
    .update(users)
    .set({ name: input.name, phone: input.phone || null })
    .where(eq(users.id, userId));
}

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().optional(),
    password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Mật khẩu nhập lại không khớp" });

/**
 * Đổi mật khẩu. Tài khoản tạo bằng Google chưa có mật khẩu thì được đặt mới không cần mật khẩu cũ.
 * Sau khi đổi, mọi phiên đăng nhập (kể cả phiên hiện tại) bị đăng xuất.
 */
export async function changePassword(userId: string, raw: unknown) {
  const input = changePasswordSchema.parse(raw);
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw new AppError("NOT_FOUND", "Không tìm thấy tài khoản");
  if (user.passwordHash) {
    const ok = input.currentPassword ? await bcrypt.compare(input.currentPassword, user.passwordHash) : false;
    if (!ok) throw new AppError("VALIDATION", "Mật khẩu hiện tại không đúng");
  }
  const passwordHash = await bcrypt.hash(input.password, 12);
  await db
    .update(users)
    .set({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId));
  await db.insert(auditLogs).values({ actorId: userId, action: "user.password_change", entity: "user", entityId: userId });
}

// ───────────────────────── Đăng nhập Google ─────────────────────────

/** Tìm hoặc tạo user theo email Google đã xác minh. Trả null nếu tài khoản bị khoá. */
export async function findOrCreateOAuthUser(rawEmail: string, name: string | null | undefined) {
  const email = normEmail(rawEmail);
  // Google đã xác minh email → coi như đã xác minh ở hệ thống mình
  await db
    .insert(users)
    .values({ email, name: name?.trim() || email.split("@")[0], emailVerifiedAt: new Date() })
    .onConflictDoNothing({ target: users.email });
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(and(eq(users.email, email), isNull(users.emailVerifiedAt)));
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user && !user.isBlocked ? user : null;
}

export function googleEnabled() {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}
