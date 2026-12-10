import { eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Giới hạn tần suất kiểu cửa sổ cố định, lưu trong Postgres (một câu UPSERT atomic).
 * Đủ dùng cho chống dò mật khẩu / spam form; không cần Redis.
 */

export type Policy = { max: number; windowSec: number };

export const POLICIES = {
  /** Sai mật khẩu: 5 lần / 15 phút cho mỗi email */
  loginEmail: { max: 5, windowSec: 15 * 60 },
  /** Sai mật khẩu: 30 lần / 15 phút cho mỗi IP (chặn dò nhiều tài khoản từ 1 máy) */
  loginIp: { max: 30, windowSec: 15 * 60 },
  /** Đăng ký: 5 tài khoản / giờ / IP */
  registerIp: { max: 5, windowSec: 60 * 60 },
  /** Xin mã khôi phục: 10 lần / giờ / IP (ngoài giới hạn 3 mã / 15 phút cho mỗi tài khoản) */
  resetIp: { max: 10, windowSec: 60 * 60 },
  /** Gửi lại email xác minh: 3 lần / 15 phút / tài khoản */
  verifyResend: { max: 3, windowSec: 15 * 60 },
} satisfies Record<string, Policy>;

export type RateResult = { allowed: boolean; count: number; retryAfterSec: number };

/** Tính thêm 1 lần cho key. allowed=false khi đã vượt giới hạn. */
export async function hit(key: string, p: Policy, now = new Date()): Promise<RateResult> {
  const windowStart = new Date(now.getTime() - p.windowSec * 1000);
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.windowStart} <= ${windowStart} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${rateLimits.windowStart} <= ${windowStart} THEN ${now} ELSE ${rateLimits.windowStart} END`,
      },
    })
    .returning();
  const retryAfterSec = Math.max(0, Math.ceil((row.windowStart.getTime() + p.windowSec * 1000 - now.getTime()) / 1000));
  return { allowed: row.count <= p.max, count: row.count, retryAfterSec };
}

/** Xem key đã chạm giới hạn chưa (không tính thêm lần nào). */
export async function check(key: string, p: Policy, now = new Date()): Promise<RateResult> {
  const [row] = await db.select().from(rateLimits).where(eq(rateLimits.key, key));
  if (!row || row.windowStart.getTime() <= now.getTime() - p.windowSec * 1000) {
    return { allowed: true, count: 0, retryAfterSec: 0 };
  }
  const retryAfterSec = Math.ceil((row.windowStart.getTime() + p.windowSec * 1000 - now.getTime()) / 1000);
  return { allowed: row.count < p.max, count: row.count, retryAfterSec };
}

export async function reset(key: string) {
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}

/** Dọn bản ghi cũ (gọi từ cron). */
export async function cleanupRateLimits(now = new Date()) {
  await db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(now.getTime() - 24 * 3600 * 1000)));
}

/**
 * IP của client. Lấy từ x-forwarded-for do reverse proxy / Vercel gắn vào.
 * Lưu ý: nếu chạy trực tiếp không qua proxy, header này có thể bị giả — giới hạn theo email vẫn luôn có hiệu lực.
 */
export function clientIp(headers: Headers | null | undefined): string | null {
  const v = headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || headers?.get("x-real-ip")?.trim();
  return v || null;
}

export function minutesText(sec: number) {
  return `${Math.max(1, Math.ceil(sec / 60))} phút`;
}

export const keys = {
  loginEmail: (email: string) => `login:email:${email.trim().toLowerCase()}`,
  loginIp: (ip: string) => `login:ip:${ip}`,
  registerIp: (ip: string) => `register:ip:${ip}`,
  resetIp: (ip: string) => `reset:ip:${ip}`,
  verifyResend: (userId: string) => `verify:user:${userId}`,
};
