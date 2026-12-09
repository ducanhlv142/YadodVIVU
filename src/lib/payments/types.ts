export type ProviderId = "mock" | "vnpay" | "sepay";
export type PaymentModeId = "mock" | "sandbox" | "production";

export type CreatePaymentInput = {
  /** Mã tham chiếu duy nhất của lần thanh toán (payments.ref). */
  ref: string;
  amount: number;
  bookingCode: string;
  description: string;
  /** URL cổng trả khách về sau khi thanh toán (chỉ để hiển thị, KHÔNG dùng để xác nhận). */
  returnUrl: string;
  clientIp: string;
  expiresAt: Date;
};

export type CreatePaymentResult =
  | { kind: "redirect"; url: string }
  | {
      kind: "bank_transfer";
      qrImageUrl: string;
      bankCode: string;
      accountNumber: string;
      accountName?: string;
      amount: number;
      transferContent: string;
    };

/** Dữ liệu callback/webhook gốc từ cổng. */
export type NotificationInput = {
  query: URLSearchParams;
  headers: Headers;
  body: unknown;
};

/** Kết quả sau khi đã xác thực chữ ký — chỉ những gì đã qua bước này mới được tin. */
export type VerifiedNotification = {
  /** Cách tìm lại payment: theo ref (VNPay, mock) hoặc theo mã đơn trong nội dung CK (SePay). */
  match: { by: "ref"; value: string } | { by: "bookingCode"; value: string };
  providerTxnId: string;
  amount: number;
  success: boolean;
  raw: unknown;
};

export interface PaymentGateway {
  readonly id: ProviderId;
  readonly label: string;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /** Ném AppError("INVALID_SIGNATURE") nếu chữ ký/khoá không hợp lệ. */
  verifyNotification(input: NotificationInput): Promise<VerifiedNotification>;
}
