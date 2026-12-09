import { describe, expect, it } from "vitest";
import { assertSafePaymentConfig, type Env } from "@/lib/env";
import { MockGateway } from "@/lib/payments/mock";
import { SepayGateway } from "@/lib/payments/sepay";
import { VnpayGateway, vnpayDate } from "@/lib/payments/vnpay";

const input = {
  ref: "ABCDEFGHJK234567",
  amount: 3_490_000,
  bookingCode: "YDVAB23CD45",
  description: "Thanh toán đơn YDVAB23CD45",
  returnUrl: "http://localhost:3000/api/payments/vnpay/return",
  clientIp: "127.0.0.1",
  expiresAt: new Date("2026-12-09T10:15:00Z"),
};
const noHeaders = new Headers();

describe("VNPay", () => {
  const gw = new VnpayGateway(
    { tmnCode: "TESTCODE", hashSecret: "SECRETKEY", paymentUrl: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html" },
    () => new Date("2026-12-09T10:00:00Z"),
  );

  it("định dạng ngày theo giờ VN", () => {
    expect(vnpayDate(new Date("2026-12-09T10:00:00Z"))).toBe("20261209170000");
  });

  it("tạo URL có chữ ký, số tiền x100, OrderInfo không dấu", async () => {
    const r = await gw.createPayment(input);
    expect(r.kind).toBe("redirect");
    const url = new URL((r as { url: string }).url);
    expect(url.searchParams.get("vnp_Amount")).toBe("349000000");
    expect(url.searchParams.get("vnp_OrderInfo")).toBe("Thanh toan don YDVAB23CD45");
    expect(url.searchParams.get("vnp_SecureHash")).toMatch(/^[a-f0-9]{128}$/);
  });

  function ipnQuery(overrides: Record<string, string> = {}) {
    const p: Record<string, string> = {
      vnp_Amount: "349000000",
      vnp_BankCode: "NCB",
      vnp_OrderInfo: "Thanh toan don YDVAB23CD45",
      vnp_ResponseCode: "00",
      vnp_TmnCode: "TESTCODE",
      vnp_TransactionNo: "14512345",
      vnp_TransactionStatus: "00",
      vnp_TxnRef: input.ref,
      ...overrides,
    };
    p.vnp_SecureHash = gw.sign(p);
    return new URLSearchParams(p);
  }

  it("xác thực IPN hợp lệ", async () => {
    const n = await gw.verifyNotification({ query: ipnQuery(), headers: noHeaders, body: null });
    expect(n).toMatchObject({ match: { by: "ref", value: input.ref }, amount: 3_490_000, success: true, providerTxnId: "14512345" });
  });

  it("từ chối IPN bị sửa số tiền", async () => {
    const q = ipnQuery();
    q.set("vnp_Amount", "100");
    await expect(gw.verifyNotification({ query: q, headers: noHeaders, body: null })).rejects.toThrow(/chữ ký/);
  });

  it("giao dịch bị huỷ → success=false", async () => {
    const n = await gw.verifyNotification({
      query: ipnQuery({ vnp_ResponseCode: "24", vnp_TransactionStatus: "02", vnp_TransactionNo: "0" }),
      headers: noHeaders,
      body: null,
    });
    expect(n.success).toBe(false);
  });
});

describe("SePay", () => {
  const gw = new SepayGateway({ apiKey: "KEY123", bankCode: "MBBank", accountNumber: "0123456789", prefix: "YDV" });
  const body = { id: 92704, transferType: "in", transferAmount: 3_490_000, content: "NGUYEN VAN A chuyen tien ydvab23cd45 FT2534", code: null };

  it("tạo QR với số tiền và nội dung là mã đơn", async () => {
    const r = await gw.createPayment(input);
    expect(r.kind).toBe("bank_transfer");
    const qr = new URL((r as { qrImageUrl: string }).qrImageUrl);
    expect(qr.searchParams.get("amount")).toBe("3490000");
    expect(qr.searchParams.get("des")).toBe("YDVAB23CD45");
  });

  it("khớp mã đơn trong nội dung CK bị ngân hàng chèn thêm chữ", async () => {
    const headers = new Headers({ authorization: "Apikey KEY123" });
    const n = await gw.verifyNotification({ query: new URLSearchParams(), headers, body });
    expect(n.match).toEqual({ by: "bookingCode", value: "YDVAB23CD45" });
    expect(n.providerTxnId).toBe("92704");
  });

  it("từ chối sai API key", async () => {
    const headers = new Headers({ authorization: "Apikey WRONG" });
    await expect(gw.verifyNotification({ query: new URLSearchParams(), headers, body })).rejects.toThrow(/API key/);
  });
});

describe("Mock", () => {
  const gw = new MockGateway("secret", "http://localhost:3000");
  it("chỉ chấp nhận callback có chữ ký đúng", async () => {
    const signed = gw.sign({ ref: "R1", outcome: "success", amount: 100, txnId: "T1" });
    await expect(gw.verifyNotification({ query: new URLSearchParams(), headers: noHeaders, body: signed })).resolves.toMatchObject({ success: true });
    await expect(
      gw.verifyNotification({ query: new URLSearchParams(), headers: noHeaders, body: { ...signed, amount: 1 } }),
    ).rejects.toThrow();
  });
});

describe("chặn cấu hình nguy hiểm", () => {
  const base = {
    NODE_ENV: "development",
    DATABASE_URL: "x",
    APP_URL: "http://localhost:3000",
    AUTH_SECRET: "x".repeat(40),
    PAYMENT_MODE: "mock",
    PAYMENT_PROVIDERS: ["mock"],
    BOOKING_HOLD_MINUTES: 15,
    VNPAY_PAYMENT_URL: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    SEPAY_PAYMENT_PREFIX: "YDV",
  } as Env;

  it("mock hợp lệ", () => expect(() => assertSafePaymentConfig(base)).not.toThrow());
  it("không cho production chạy ở máy dev", () =>
    expect(() =>
      assertSafePaymentConfig({ ...base, PAYMENT_MODE: "production", PAYMENT_PROVIDERS: ["vnpay"], VNPAY_TMN_CODE: "a", VNPAY_HASH_SECRET: "b" }),
    ).toThrow(/NODE_ENV=production/));
  it("không cho production trỏ vào URL sandbox", () =>
    expect(() =>
      assertSafePaymentConfig({
        ...base,
        NODE_ENV: "production",
        PAYMENT_MODE: "production",
        PAYMENT_PROVIDERS: ["vnpay"],
        VNPAY_TMN_CODE: "a",
        VNPAY_HASH_SECRET: "b",
      }),
    ).toThrow(/sandbox/));
  it("không cho bật cổng mock ngoài chế độ mock", () =>
    expect(() => assertSafePaymentConfig({ ...base, PAYMENT_MODE: "sandbox", PAYMENT_PROVIDERS: ["mock"] })).toThrow(/mock/));
});
