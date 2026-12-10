import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { bookings, tourDepartures, tours, users } from "@/db/schema";
import { currentUser } from "@/lib/session";
import { toCsv } from "@/server/analytics";

const STATUS_VI: Record<string, string> = {
  PENDING_PAYMENT: "Chờ thanh toán",
  PAID: "Đã thanh toán",
  COMPLETED: "Hoàn thành",
  EXPIRED: "Hết hạn",
  CANCELLED: "Đã huỷ",
  REFUND_REQUESTED: "Chờ hoàn tiền",
  REFUNDED: "Đã hoàn",
};

/** Xuất danh sách đơn (theo đúng bộ lọc đang xem) ra CSV mở được bằng Excel. */
export async function GET(req: Request) {
  const me = await currentUser();
  if (me?.role !== "admin") return new Response("Forbidden", { status: 403 });

  const sp = new URL(req.url).searchParams;
  const status = sp.get("status");
  const q = sp.get("q")?.trim();
  const statusOk = status && (bookings.status.enumValues as readonly string[]).includes(status);

  const rows = await db
    .select({
      code: bookings.code,
      createdAt: bookings.createdAt,
      status: bookings.status,
      contactName: bookings.contactName,
      contactPhone: bookings.contactPhone,
      contactEmail: bookings.contactEmail,
      account: users.email,
      tour: tours.title,
      startDate: tourDepartures.startDate,
      travelers: bookings.travelers,
      subtotal: bookings.subtotal,
      groupDiscount: bookings.groupDiscount,
      voucherDiscount: bookings.voucherDiscount,
      total: bookings.total,
      paidAt: bookings.paidAt,
    })
    .from(bookings)
    .innerJoin(users, eq(users.id, bookings.userId))
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
    .where(
      and(
        statusOk ? eq(bookings.status, status as (typeof bookings.status.enumValues)[number]) : undefined,
        q ? or(ilike(bookings.code, `%${q}%`), ilike(bookings.contactEmail, `%${q}%`), ilike(bookings.contactPhone, `%${q}%`), ilike(users.name, `%${q}%`)) : undefined,
      ),
    )
    .orderBy(desc(bookings.createdAt))
    .limit(20_000);

  const vn = (d: Date | null) => (d ? new Date(d.getTime() + 7 * 3600e3).toISOString().replace("T", " ").slice(0, 16) : "");
  const csv = toCsv(
    ["Mã đơn", "Đặt lúc", "Trạng thái", "Khách", "SĐT", "Email liên hệ", "Tài khoản", "Tour", "Khởi hành", "Số khách", "Tạm tính", "Giảm nhóm", "Giảm voucher", "Tổng", "Thanh toán lúc"],
    rows.map((r) => [
      r.code, vn(r.createdAt), STATUS_VI[r.status] ?? r.status, r.contactName, r.contactPhone, r.contactEmail, r.account,
      r.tour, r.startDate, r.travelers, r.subtotal, r.groupDiscount, r.voucherDiscount, r.total, vn(r.paidAt),
    ]),
  );
  const stamp = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="don-dat-tour-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
