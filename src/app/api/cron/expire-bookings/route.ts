import { env } from "@/lib/env";
import { safeEqual } from "@/lib/payments/crypto";
import { expireStaleBookings } from "@/server/bookings";

/** Chạy định kỳ (vercel.json) để huỷ đơn quá hạn giữ chỗ và trả chỗ về kho. */
export async function GET(req: Request) {
  const secret = env().CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const expired = await expireStaleBookings();
  return Response.json({ expired });
}
