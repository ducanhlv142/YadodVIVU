import { completeRefundAction } from "@/app/actions";
import { BookingStatusBadge, Button, Card } from "@/components/ui";
import { paymentMode } from "@/lib/payments";
import { formatVnd } from "@/lib/pricing";
import { requireAdmin } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/utils";
import { adminOverview } from "@/server/queries";

export const metadata = { title: "Quản trị" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();
  const o = await adminOverview();

  const stats = [
    { label: "Doanh thu tháng này", value: formatVnd(o.revenueThisMonth) },
    { label: "Đơn chờ thanh toán", value: o.pendingBookings },
    { label: "Đơn đã thanh toán", value: o.paidBookings },
    { label: "Yêu cầu hoàn tiền", value: o.refundRequests },
    { label: "Khách hàng", value: o.customers },
  ];

  return (
    <div className="container-page py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Bảng điều khiển</h1>
        <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-semibold">Thanh toán: {paymentMode()}</span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <Card key={s.label}>
            <p className="text-xs text-ink/60">{s.label}</p>
            <p className="mt-1 text-2xl font-extrabold">{s.value}</p>
          </Card>
        ))}
      </div>

      {o.pendingRefunds.length > 0 && (
        <Card className="mt-8">
          <h2 className="mb-4 font-bold">Hoàn tiền cần xử lý</h2>
          <ul className="divide-y divide-black/5">
            {o.pendingRefunds.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <span className="font-mono">{r.code}</span> · {r.customer} · <b>{formatVnd(r.amount)}</b>
                  <p className="text-xs text-ink/60">{r.reason} · {formatDateTime(r.createdAt)}</p>
                </div>
                <form action={completeRefundAction}>
                  <input type="hidden" name="refundId" value={r.id} />
                  <Button variant="secondary" className="py-1.5 text-xs">Đã hoàn tiền xong</Button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-8 overflow-x-auto">
        <h2 className="mb-4 font-bold">Đơn mới nhất</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-ink/50">
            <tr>
              <th className="py-2">Mã</th><th>Khách</th><th>Tour</th><th>Khởi hành</th><th>Tổng</th><th>Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {o.latest.map((b) => (
              <tr key={b.code}>
                <td className="py-2.5 font-mono text-xs">{b.code}</td>
                <td>{b.customer}</td>
                <td className="max-w-56 truncate">{b.tour}</td>
                <td>{formatDate(b.startDate)}</td>
                <td className="font-semibold">{formatVnd(b.total)}</td>
                <td><BookingStatusBadge status={b.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!o.latest.length && <p className="py-6 text-center text-sm text-ink/50">Chưa có đơn nào.</p>}
      </Card>

      <p className="mt-8 text-sm text-ink/50">
        Sắp làm: quản lý tour / lịch khởi hành / khách sạn / voucher, biểu đồ doanh thu (xem ROADMAP trong README).
      </p>
    </div>
  );
}
