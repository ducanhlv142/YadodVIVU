import { describe, expect, it } from "vitest";
import { computePrice, computeVoucherDiscount, groupDiscountPercent } from "@/lib/pricing";
import { refundPercent } from "@/server/bookings";

describe("giảm giá theo nhóm", () => {
  it.each([
    [1, 0],
    [2, 0],
    [3, 5],
    [5, 5],
    [6, 10], // bản cũ tính sai thành 5%
    [9, 10],
    [10, 15],
    [20, 15],
  ])("%i khách → %i%%", (n, p) => expect(groupDiscountPercent(n)).toBe(p));
});

describe("computePrice", () => {
  it("tính đúng tổng với giảm nhóm + voucher %", () => {
    const r = computePrice({
      unitPrice: 1_000_000,
      travelers: 6,
      voucher: { percentOff: 10, amountOff: null, maxDiscount: 300_000, minOrderAmount: 0 },
    });
    expect(r.subtotal).toBe(6_000_000);
    expect(r.groupDiscount).toBe(600_000);
    expect(r.voucherDiscount).toBe(300_000); // 10% của 5.4tr = 540k, bị chặn trần 300k
    expect(r.total).toBe(5_100_000);
  });

  it("voucher không áp nếu chưa đạt giá trị tối thiểu", () => {
    const v = { percentOff: 10, amountOff: null, maxDiscount: null, minOrderAmount: 2_000_000 };
    expect(computeVoucherDiscount(1_999_999, v)).toBe(0);
  });

  it("voucher số tiền không làm tổng âm", () => {
    const r = computePrice({
      unitPrice: 100_000,
      travelers: 1,
      voucher: { percentOff: null, amountOff: 500_000, maxDiscount: null, minOrderAmount: 0 },
    });
    expect(r.total).toBe(0);
  });

  it("từ chối dữ liệu không hợp lệ", () => {
    expect(() => computePrice({ unitPrice: 100.5, travelers: 1 })).toThrow();
    expect(() => computePrice({ unitPrice: 100, travelers: 0 })).toThrow();
  });
});

describe("chính sách hoàn tiền", () => {
  it.each([
    [30, 100],
    [7, 100],
    [6, 50],
    [3, 50],
    [2, 0],
  ])("huỷ trước %i ngày → hoàn %i%%", (d, p) => expect(refundPercent(d)).toBe(p));
});
