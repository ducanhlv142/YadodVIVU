/**
 * Chính sách dùng chung cho code tính tiền VÀ trang chính sách — sửa ở đây là cả hai cùng đổi.
 */

/** Mức hoàn khi khách tự huỷ đơn đã thanh toán, xét từ bậc cao xuống. */
export const REFUND_TIERS = [
  { minDaysBefore: 7, percent: 100 },
  { minDaysBefore: 3, percent: 50 },
] as const;

export function refundPercent(daysBeforeStart: number): number {
  return REFUND_TIERS.find((t) => daysBeforeStart >= t.minDaysBefore)?.percent ?? 0;
}

/** Số ngày làm việc để chuyển tiền hoàn. */
export const REFUND_PROCESS_DAYS = "3–5 ngày làm việc";
