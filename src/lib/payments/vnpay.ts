import { AppError } from "@/lib/errors";
import { hmacHex, safeEqual } from "./crypto";
import type { CreatePaymentInput, NotificationInput, PaymentGateway, VerifiedNotification } from "./types";

/**
 * VNPay API v2.1.0.
 * Chữ ký: sắp xếp tham số theo key, encode giá trị (dấu cách thành "+"),
 * nối thành query string rồi HMAC-SHA512 với vnp_HashSecret.
 */

function encode(v: string) {
  return encodeURIComponent(v).replace(/%20/g, "+");
}

export function vnpaySignData(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k.startsWith("vnp_") && k !== "vnp_SecureHash" && k !== "vnp_SecureHashType")
    .filter((k) => params[k] !== "" && params[k] != null)
    .sort()
    .map((k) => `${encode(k)}=${encode(params[k])}`)
    .join("&");
}

/** yyyyMMddHHmmss theo giờ Việt Nam (GMT+7), không phụ thuộc timezone của server. */
export function vnpayDate(d: Date): string {
  const t = new Date(d.getTime() + 7 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}${p(t.getUTCHours())}${p(t.getUTCMinutes())}${p(t.getUTCSeconds())}`;
}

/** Bỏ dấu tiếng Việt — VNPay khuyến nghị vnp_OrderInfo không dấu. */
function stripDiacritics(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export class VnpayGateway implements PaymentGateway {
  readonly id = "vnpay" as const;
  readonly label = "VNPay (thẻ ATM / Visa / QR)";

  constructor(
    private readonly cfg: { tmnCode: string; hashSecret: string; paymentUrl: string },
    private readonly now: () => Date = () => new Date(),
  ) {}

  sign(params: Record<string, string>): string {
    return hmacHex("sha512", this.cfg.hashSecret, vnpaySignData(params));
  }

  async createPayment(input: CreatePaymentInput) {
    const params: Record<string, string> = {
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_TmnCode: this.cfg.tmnCode,
      vnp_Amount: String(input.amount * 100), // VNPay tính theo đơn vị x100
      vnp_CurrCode: "VND",
      vnp_TxnRef: input.ref,
      vnp_OrderInfo: stripDiacritics(input.description),
      vnp_OrderType: "other",
      vnp_Locale: "vn",
      vnp_ReturnUrl: input.returnUrl,
      vnp_IpAddr: input.clientIp,
      vnp_CreateDate: vnpayDate(this.now()),
      vnp_ExpireDate: vnpayDate(input.expiresAt),
    };
    const query = vnpaySignData(params);
    const hash = this.sign(params);
    return { kind: "redirect" as const, url: `${this.cfg.paymentUrl}?${query}&vnp_SecureHash=${hash}` };
  }

  /** Dùng cho cả IPN (server-to-server) và trang return. */
  verifyQuery(query: URLSearchParams): Record<string, string> {
    const params = Object.fromEntries(query.entries());
    const received = params.vnp_SecureHash;
    if (!received || !safeEqual(this.sign(params).toLowerCase(), received.toLowerCase())) {
      throw new AppError("INVALID_SIGNATURE", "Sai chữ ký VNPay");
    }
    if (params.vnp_TmnCode !== this.cfg.tmnCode) {
      throw new AppError("INVALID_SIGNATURE", "Sai mã website VNPay");
    }
    return params;
  }

  async verifyNotification({ query }: NotificationInput): Promise<VerifiedNotification> {
    const p = this.verifyQuery(query);
    const amount = Number(p.vnp_Amount) / 100;
    return {
      match: { by: "ref", value: p.vnp_TxnRef },
      // Giao dịch lỗi có thể không có TransactionNo → dùng ref để vẫn ghi nhận duy nhất
      providerTxnId: p.vnp_TransactionNo && p.vnp_TransactionNo !== "0" ? p.vnp_TransactionNo : `fail-${p.vnp_TxnRef}`,
      amount,
      success: p.vnp_ResponseCode === "00" && p.vnp_TransactionStatus === "00",
      raw: p,
    };
  }
}
