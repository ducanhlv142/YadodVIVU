import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { getGateway } from "@/lib/payments";
import type { VnpayGateway } from "@/lib/payments/vnpay";

/**
 * Trang VNPay trả khách về. CHỈ để hiển thị — không xác nhận đơn ở đây
 * (khách có thể tự sửa URL). Việc xác nhận nằm ở IPN.
 */
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  let target = "/bookings";
  try {
    const p = (getGateway("vnpay") as VnpayGateway).verifyQuery(query);
    const [row] = await db
      .select({ code: bookings.code, status: bookings.status })
      .from(payments)
      .innerJoin(bookings, eq(bookings.id, payments.bookingId))
      .where(eq(payments.ref, p.vnp_TxnRef));
    if (row) {
      const ok = p.vnp_ResponseCode === "00";
      const result = row.status === "PAID" ? "confirmed" : ok ? "pending" : "failed";
      target = `/bookings/${row.code}?payment=${result}`;
    }
  } catch {
    // chữ ký sai → về danh sách đơn
  }
  redirect(target);
}
