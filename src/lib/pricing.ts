/**
 * Tính giá đơn — chạy trên server, không bao giờ tin giá từ client gửi lên.
 * Mọi số tiền là số nguyên VND.
 */

/** Giảm giá theo nhóm: xét từ bậc cao xuống thấp (bản cũ bị ghi đè sai thứ tự). */
export const GROUP_DISCOUNT_TIERS = [
  { minTravelers: 10, percent: 15 },
  { minTravelers: 6, percent: 10 },
  { minTravelers: 3, percent: 5 },
] as const;

export function groupDiscountPercent(travelers: number): number {
  return GROUP_DISCOUNT_TIERS.find((t) => travelers >= t.minTravelers)?.percent ?? 0;
}

export type VoucherRule = {
  percentOff: number | null;
  amountOff: number | null;
  maxDiscount: number | null;
  minOrderAmount: number;
};

export type PriceBreakdown = {
  unitPrice: number;
  travelers: number;
  subtotal: number;
  groupDiscountPercent: number;
  groupDiscount: number;
  voucherDiscount: number;
  total: number;
};

export function computeVoucherDiscount(amount: number, v: VoucherRule): number {
  if (amount < v.minOrderAmount) return 0;
  let discount = 0;
  if (v.percentOff != null) {
    discount = Math.floor((amount * v.percentOff) / 100);
    if (v.maxDiscount != null) discount = Math.min(discount, v.maxDiscount);
  } else if (v.amountOff != null) {
    discount = v.amountOff;
  }
  return Math.min(discount, amount);
}

export function computePrice(input: {
  unitPrice: number;
  travelers: number;
  voucher?: VoucherRule | null;
}): PriceBreakdown {
  const { unitPrice, travelers } = input;
  if (!Number.isInteger(unitPrice) || unitPrice <= 0) throw new Error("unitPrice không hợp lệ");
  if (!Number.isInteger(travelers) || travelers <= 0) throw new Error("travelers không hợp lệ");

  const subtotal = unitPrice * travelers;
  const gPercent = groupDiscountPercent(travelers);
  const groupDiscount = Math.floor((subtotal * gPercent) / 100);
  const afterGroup = subtotal - groupDiscount;
  // Voucher áp trên số tiền sau giảm nhóm
  const voucherDiscount = input.voucher ? computeVoucherDiscount(afterGroup, input.voucher) : 0;

  return {
    unitPrice,
    travelers,
    subtotal,
    groupDiscountPercent: gPercent,
    groupDiscount,
    voucherDiscount,
    total: afterGroup - voucherDiscount,
  };
}

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
export function formatVnd(amount: number): string {
  return vnd.format(amount);
}
