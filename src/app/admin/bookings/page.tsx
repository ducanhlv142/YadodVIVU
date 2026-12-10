import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { BookingStatusBadge } from "@/components/ui";
import { formatVnd } from "@/lib/pricing";
import { formatDate, formatDateTime } from "@/lib/utils";
import { adminListBookings } from "@/server/admin";
import { todayVN } from "@/server/queries";
import { markCompletedAction } from "../actions";

export const metadata = { title: "Đơn đặt tour" };

const STATUSES = [
  ["", "Tất cả"],
  ["PENDING_PAYMENT", "Chờ thanh toán"],
  ["PAID", "Đã thanh toán"],
  ["COMPLETED", "Hoàn thành"],
  ["REFUND_REQUESTED", "Chờ hoàn tiền"],
  ["REFUNDED", "Đã hoàn"],
  ["EXPIRED", "Hết hạn"],
  ["CANCELLED", "Đã huỷ"],
] as const;

type Search = { status?: string; q?: string; page?: string };

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { rows, total, page, pages } = await adminListBookings({ status: sp.status, q: sp.q?.trim(), page: Number(sp.page) || 1 });
  const today = todayVN();
  const link = (p: number) => `/admin/bookings?${new URLSearchParams({ ...(sp.status && { status: sp.status }), ...(sp.q && { q: sp.q }), page: String(p) })}`;

  return (
    <div>
      <h1 className="text-2xl font-extrabold">Đơn đặt tour</h1>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {STATUSES.map(([v, l]) => (
          <Link
            key={v}
            href={`/admin/bookings?${new URLSearchParams({ ...(v && { status: v }), ...(sp.q && { q: sp.q }) })}`}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${(sp.status ?? "") === v ? "bg-ink text-white ring-ink" : "bg-white ring-black/10 hover:ring-brand-500"}`}
          >
            {l}
          </Link>
        ))}
      </div>
      <form className="mt-3 flex gap-2">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <input name="q" defaultValue={sp.q} placeholder="Mã đơn, tên khách, email, SĐT..." className="input max-w-sm" />
      </form>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm text-ink/60">{total} đơn</p>
        <a
          href={`/admin/bookings/export?${new URLSearchParams({ ...(sp.status && { status: sp.status }), ...(sp.q && { q: sp.q }) })}`}
          className="rounded-xl bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-black/10 hover:bg-black/[.03]"
        >
          ⬇ Xuất Excel (CSV)
        </a>
      </div>
      <div className="mt-2 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <table className="w-full text-left text-sm">
          <thead className="bg-black/[.02] text-xs text-ink/50">
            <tr>
              <th className="px-4 py-3">Mã / đặt lúc</th>
              <th>Khách</th>
              <th>Tour</th>
              <th className="text-right">Tổng</th>
              <th className="pl-4">Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((b) => (
              <tr key={b.code}>
                <td className="px-4 py-3">
                  <span className="font-mono text-xs font-semibold">{b.code}</span>
                  <p className="text-xs text-ink/50">{formatDateTime(b.createdAt)}</p>
                </td>
                <td>
                  {b.contactName}
                  <p className="text-xs text-ink/50">{b.contactPhone}</p>
                </td>
                <td className="max-w-64">
                  <span className="line-clamp-1">{b.tour}</span>
                  <p className="text-xs text-ink/50">{formatDate(b.startDate)} · {b.travelers} khách</p>
                </td>
                <td className="text-right font-semibold">{formatVnd(b.total)}</td>
                <td className="pl-4"><BookingStatusBadge status={b.status} /></td>
                <td className="py-2 pr-4 text-right">
                  {b.status === "PAID" && b.endDate < today && (
                    <ActionForm action={markCompletedAction.bind(null, b.code)}>
                      <Submit variant="secondary" className="px-3 py-1 text-xs">Đã đi xong</Submit>
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-10 text-center text-sm text-ink/50">Không có đơn phù hợp.</p>}
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm">
          {page > 1 && <Link href={link(page - 1)} className="rounded-lg px-3 py-1.5 ring-1 ring-black/10">← Trước</Link>}
          <span className="text-ink/60">Trang {page}/{pages}</span>
          {page < pages && <Link href={link(page + 1)} className="rounded-lg px-3 py-1.5 ring-1 ring-black/10">Sau →</Link>}
        </div>
      )}
    </div>
  );
}
