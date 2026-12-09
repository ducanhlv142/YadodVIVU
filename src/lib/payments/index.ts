import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { MockGateway } from "./mock";
import { SepayGateway } from "./sepay";
import type { PaymentGateway, ProviderId } from "./types";
import { VnpayGateway } from "./vnpay";

export * from "./types";

function build(id: ProviderId): PaymentGateway {
  const e = env();
  switch (id) {
    case "mock":
      return new MockGateway(e.AUTH_SECRET, e.APP_URL);
    case "vnpay":
      return new VnpayGateway({
        tmnCode: e.VNPAY_TMN_CODE!,
        hashSecret: e.VNPAY_HASH_SECRET!,
        paymentUrl: e.VNPAY_PAYMENT_URL,
      });
    case "sepay":
      return new SepayGateway({
        apiKey: e.SEPAY_WEBHOOK_API_KEY!,
        bankCode: e.SEPAY_BANK_CODE!,
        accountNumber: e.SEPAY_ACCOUNT_NUMBER!,
        accountName: e.SEPAY_ACCOUNT_NAME,
        prefix: e.SEPAY_PAYMENT_PREFIX,
      });
  }
}

export function enabledProviders(): ProviderId[] {
  return env().PAYMENT_PROVIDERS;
}

export function paymentMode() {
  return env().PAYMENT_MODE;
}

/** Lấy cổng theo id — chỉ trả về cổng đang được bật trong cấu hình. */
export function getGateway(id: string): PaymentGateway {
  const enabled = enabledProviders();
  if (!enabled.includes(id as ProviderId)) {
    throw new AppError("PROVIDER_DISABLED", "Phương thức thanh toán này chưa được bật");
  }
  return build(id as ProviderId);
}
