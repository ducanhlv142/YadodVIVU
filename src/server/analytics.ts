import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { bookings, tourDepartures, tours } from "@/db/schema";

/** Số liệu cho dashboard admin. Mọi mốc thời gian tính theo giờ Việt Nam. */

export type MonthPoint = { month: string; label: string; revenue: number; refunds: number; net: number; paidBookings: number };

/**
 * Doanh thu 12 tháng gần nhất (kể cả tháng không có giao dịch = 0).
 * revenue: tiền vào (payment thành công) · refunds: tiền đã hoàn (refund completed) · net = revenue - refunds
 */
export async function monthlyRevenue(months = 12): Promise<MonthPoint[]> {
  const res = await db.execute<{ month: string; revenue: string; refunds: string; paid_bookings: string }>(sql`
    WITH m AS (
      SELECT generate_series(
        date_trunc('month', (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) - make_interval(months => ${months - 1}),
        date_trunc('month', (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')),
        interval '1 month'
      ) AS month
    ),
    pay AS (
      SELECT date_trunc('month', paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month,
             sum(amount) AS revenue, count(DISTINCT booking_id) AS paid_bookings
      FROM payments WHERE status IN ('succeeded', 'refunded') AND paid_at IS NOT NULL GROUP BY 1
    ),
    ref AS (
      SELECT date_trunc('month', processed_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month, sum(amount) AS refunds
      FROM refunds WHERE status = 'completed' AND processed_at IS NOT NULL GROUP BY 1
    )
    SELECT to_char(m.month, 'YYYY-MM') AS month,
           coalesce(pay.revenue, 0) AS revenue,
           coalesce(ref.refunds, 0) AS refunds,
           coalesce(pay.paid_bookings, 0) AS paid_bookings
    FROM m LEFT JOIN pay USING (month) LEFT JOIN ref USING (month)
    ORDER BY m.month`);

  return res.rows.map((r) => {
    const [y, mo] = r.month.split("-");
    const revenue = Number(r.revenue);
    const refunds = Number(r.refunds);
    return { month: r.month, label: `T${Number(mo)}/${y.slice(2)}`, revenue, refunds, net: revenue - refunds, paidBookings: Number(r.paid_bookings) };
  });
}

/** Top tour theo doanh thu (đơn đã trả / đã đi) trong N ngày gần nhất, tính theo ngày đặt. */
export async function topTours(days = 90, limit = 5) {
  return db
    .select({
      title: tours.title,
      slug: tours.slug,
      revenue: sql<number>`sum(${bookings.total})`.mapWith(Number),
      travelers: sql<number>`sum(${bookings.travelers})`.mapWith(Number),
      orders: sql<number>`count(*)`.mapWith(Number),
    })
    .from(bookings)
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
    .where(and(inArray(bookings.status, ["PAID", "COMPLETED"]), gte(bookings.createdAt, sql`now() - make_interval(days => ${days})`)))
    .groupBy(tours.id, tours.title, tours.slug)
    .orderBy(desc(sql`sum(${bookings.total})`))
    .limit(limit);
}

// ───────────────────────── Xuất CSV ─────────────────────────

/** Escape 1 ô CSV + chặn CSV/formula injection khi mở bằng Excel (ô bắt đầu bằng = + - @). */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  // BOM để Excel nhận đúng UTF-8 (tiếng Việt có dấu)
  return "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
