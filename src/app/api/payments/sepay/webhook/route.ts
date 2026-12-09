import { isAppError } from "@/lib/errors";
import { processNotification } from "@/server/payments";

/**
 * Webhook SePay — gọi khi tài khoản nhận tiền.
 * Cấu hình trên my.sepay.vn: URL = <APP_URL>/api/payments/sepay/webhook,
 * kiểu chứng thực API Key, sự kiện "Có tiền vào".
 * Trả 2xx + {success:true} để SePay không gửi lại.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }
  try {
    const { outcome } = await processNotification("sepay", { query: new URLSearchParams(), headers: req.headers, body });
    return Response.json({ success: true, outcome });
  } catch (e) {
    if (isAppError(e) && e.code === "INVALID_SIGNATURE") {
      return Response.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    if (isAppError(e)) {
      // Giao dịch không liên quan đơn nào (vd. tiền chuyển nhầm) — ghi nhận, không cần retry
      return Response.json({ success: true, outcome: "ignored", message: e.message });
    }
    console.error("[sepay-webhook]", e);
    return Response.json({ success: false }, { status: 500 });
  }
}
