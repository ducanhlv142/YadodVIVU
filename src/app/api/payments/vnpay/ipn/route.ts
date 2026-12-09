import { isAppError } from "@/lib/errors";
import { processNotification } from "@/server/payments";

/**
 * IPN — VNPay gọi server-to-server sau khi khách thanh toán.
 * Đây là nơi DUY NHẤT xác nhận đơn VNPay. Khai báo URL này trên trang merchant VNPay.
 * VNPay yêu cầu trả JSON { RspCode, Message } với mã quy ước.
 */
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  try {
    const { outcome } = await processNotification("vnpay", { query, headers: req.headers, body: null });
    switch (outcome) {
      case "confirmed":
      case "failed":
      case "refund_required":
        return Response.json({ RspCode: "00", Message: "Confirm Success" });
      case "already_processed":
        return Response.json({ RspCode: "02", Message: "Order already confirmed" });
      case "amount_mismatch":
        return Response.json({ RspCode: "04", Message: "Invalid amount" });
      case "not_found":
        return Response.json({ RspCode: "01", Message: "Order not found" });
    }
  } catch (e) {
    if (isAppError(e) && e.code === "INVALID_SIGNATURE") {
      return Response.json({ RspCode: "97", Message: "Invalid signature" });
    }
    console.error("[vnpay-ipn]", e);
    return Response.json({ RspCode: "99", Message: "Unknown error" });
  }
}
