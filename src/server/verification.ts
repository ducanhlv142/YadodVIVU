import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { verifyEmailEmail } from "@/lib/email-templates";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { hmacHex, safeEqual } from "@/lib/payments/crypto";
import { hit, keys, minutesText, POLICIES } from "./rate-limit";

/**
 * Xác minh email bằng link có chữ ký (không cần bảng token).
 * Token = userId.hạn.chữ_ký — chữ ký gồm cả email, nên đổi email thì link cũ vô hiệu.
 */

export const VERIFY_TTL_HOURS = 24;

function sign(userId: string, email: string, exp: number) {
  return hmacHex("sha256", env().AUTH_SECRET, `verify-email:${userId}:${email.toLowerCase()}:${exp}`);
}

export function createVerifyToken(userId: string, email: string, now = new Date()) {
  const exp = Math.floor(now.getTime() / 1000) + VERIFY_TTL_HOURS * 3600;
  return `${userId}.${exp}.${sign(userId, email, exp)}`;
}

export type VerifyResult = "verified" | "already" | "expired" | "invalid";

export async function verifyEmailToken(token: string, now = new Date()): Promise<VerifyResult> {
  const m = /^([0-9a-f-]{36})\.(\d{1,12})\.([0-9a-f]{64})$/.exec(token ?? "");
  if (!m) return "invalid";
  const [, userId, expStr, sig] = m;
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user || !safeEqual(sign(userId, user.email, Number(expStr)), sig)) return "invalid";
  if (user.emailVerifiedAt) return "already";
  if (Number(expStr) * 1000 < now.getTime()) return "expired";
  await db
    .update(users)
    .set({ emailVerifiedAt: now })
    .where(and(eq(users.id, userId), isNull(users.emailVerifiedAt)));
  return "verified";
}

/** Gửi (hoặc gửi lại) email xác minh. Giới hạn 3 lần / 15 phút / tài khoản. */
export async function sendVerificationEmail(userId: string, now = new Date()) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw new AppError("NOT_FOUND", "Không tìm thấy tài khoản");
  if (user.emailVerifiedAt) return { alreadyVerified: true };
  const r = await hit(keys.verifyResend(userId), POLICIES.verifyResend, now);
  if (!r.allowed) throw new AppError("VALIDATION", `Đã gửi nhiều lần. Thử lại sau ${minutesText(r.retryAfterSec)}.`);
  const link = `${env().APP_URL}/verify-email?token=${createVerifyToken(user.id, user.email, now)}`;
  await sendEmail({ to: user.email, ...verifyEmailEmail({ appUrl: env().APP_URL, name: user.name, link, hours: VERIFY_TTL_HOURS }) });
  return { alreadyVerified: false };
}
