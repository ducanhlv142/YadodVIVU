import { env } from "@/lib/env";
import { safeEqual } from "@/lib/payments/crypto";
import { expireStaleBookings } from "@/server/bookings";
import { cleanupRateLimits } from "@/server/rate-limit";
import { autoCompleteBookings } from "@/server/reviews";

/** Chạy định kỳ (vercel.json): huỷ đơn quá hạn giữ chỗ, hoàn thành đơn đã đi xong. */
export async function GET(req: Request) {
  const secret = env().CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const expired = await expireStaleBookings();
  // Đơn đã đi xong → hoàn thành + email mời đánh giá
  const completed = await autoCompleteBookings();
  await cleanupRateLimits();
  return Response.json({ expired, completed });
}
