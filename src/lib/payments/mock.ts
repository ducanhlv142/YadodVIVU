import { AppError } from "@/lib/errors";
import { hmacHex, safeEqual } from "./crypto";
import type { CreatePaymentInput, NotificationInput, PaymentGateway, VerifiedNotification } from "./types";

export type MockOutcome = "success" | "failed";

export type MockNotification = {
  ref: string;
  outcome: MockOutcome;
  amount: number;
  txnId: string;
  signature: string;
};

function payload(n: Omit<MockNotification, "signature">) {
  return `${n.ref}|${n.outcome}|${n.amount}|${n.txnId}`;
}

/**
 * Cổng giả lập. Đi đúng đường của cổng thật: tạo link → trang thanh toán →
 * callback có chữ ký → xác thực → xác nhận đơn. Nhờ vậy test được toàn bộ luồng.
 */
export class MockGateway implements PaymentGateway {
  readonly id = "mock" as const;
  readonly label = "Cổng giả lập (test)";

  constructor(
    private readonly secret: string,
    private readonly appUrl: string,
  ) {}

  sign(n: Omit<MockNotification, "signature">): MockNotification {
    return { ...n, signature: hmacHex("sha256", this.secret, payload(n)) };
  }

  async createPayment(input: CreatePaymentInput) {
    return { kind: "redirect" as const, url: `${this.appUrl}/pay/mock/${input.ref}` };
  }

  async verifyNotification({ body }: NotificationInput): Promise<VerifiedNotification> {
    const n = body as Partial<MockNotification>;
    if (!n || typeof n.ref !== "string" || typeof n.signature !== "string" || typeof n.amount !== "number") {
      throw new AppError("INVALID_SIGNATURE", "Callback mock không hợp lệ");
    }
    const expected = hmacHex("sha256", this.secret, payload(n as MockNotification));
    if (!safeEqual(expected, n.signature)) throw new AppError("INVALID_SIGNATURE", "Sai chữ ký mock");
    return {
      match: { by: "ref", value: n.ref },
      providerTxnId: String(n.txnId),
      amount: n.amount,
      success: n.outcome === "success",
      raw: n,
    };
  }
}
