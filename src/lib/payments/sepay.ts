import { AppError } from "@/lib/errors";
import { safeEqual } from "./crypto";
import type { CreatePaymentInput, NotificationInput, PaymentGateway, VerifiedNotification } from "./types";

/**
 * SePay: khách quét VietQR chuyển khoản vào tài khoản của mình,
 * SePay theo dõi biến động số dư và gọi webhook khi có tiền vào.
 * Đơn được khớp qua mã đơn nằm trong nội dung chuyển khoản.
 *
 * Webhook xác thực bằng header `Authorization: Apikey <key>` (cấu hình khi tạo webhook trên my.sepay.vn).
 * Test không mất tiền: tài khoản Demo → Giao dịch → Giả lập giao dịch.
 */

export type SepayWebhookBody = {
  id: number;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  code?: string | null;
  content?: string;
  transferType: "in" | "out";
  transferAmount: number;
  referenceCode?: string;
};

export class SepayGateway implements PaymentGateway {
  readonly id = "sepay" as const;
  readonly label = "Chuyển khoản QR (VietQR)";

  constructor(
    private readonly cfg: {
      apiKey: string;
      bankCode: string;
      accountNumber: string;
      accountName?: string;
      prefix: string;
    },
  ) {}

  async createPayment(input: CreatePaymentInput) {
    const qr = new URL("https://qr.sepay.vn/img");
    qr.searchParams.set("acc", this.cfg.accountNumber);
    qr.searchParams.set("bank", this.cfg.bankCode);
    qr.searchParams.set("amount", String(input.amount));
    qr.searchParams.set("des", input.bookingCode);
    return {
      kind: "bank_transfer" as const,
      qrImageUrl: qr.toString(),
      bankCode: this.cfg.bankCode,
      accountNumber: this.cfg.accountNumber,
      accountName: this.cfg.accountName,
      amount: input.amount,
      transferContent: input.bookingCode,
    };
  }

  /** Lấy mã đơn từ nội dung CK: ngân hàng hay chèn thêm chữ, nên tìm theo pattern. */
  extractBookingCode(body: SepayWebhookBody): string | null {
    const re = new RegExp(`${this.cfg.prefix}[A-Z0-9]{8}`);
    for (const s of [body.code, body.content]) {
      const m = s?.toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").match(re);
      if (m) return m[0];
    }
    return null;
  }

  async verifyNotification({ headers, body }: NotificationInput): Promise<VerifiedNotification> {
    const auth = headers.get("authorization") ?? "";
    if (!safeEqual(auth, `Apikey ${this.cfg.apiKey}`)) {
      throw new AppError("INVALID_SIGNATURE", "Sai API key SePay");
    }
    const b = body as SepayWebhookBody;
    if (!b || typeof b.id !== "number" || typeof b.transferAmount !== "number") {
      throw new AppError("VALIDATION", "Webhook SePay thiếu dữ liệu");
    }
    const code = this.extractBookingCode(b);
    if (!code) throw new AppError("NOT_FOUND", "Không tìm thấy mã đơn trong nội dung chuyển khoản");
    return {
      match: { by: "bookingCode", value: code },
      providerTxnId: String(b.id),
      amount: b.transferAmount,
      success: b.transferType === "in",
      raw: b,
    };
  }
}
