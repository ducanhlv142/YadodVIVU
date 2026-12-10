import { notFound } from "next/navigation";
import { BookingStatusBadge, Card } from "@/components/ui";
import { getGateway, enabledProviders } from "@/lib/payments";
import { formatVnd } from "@/lib/pricing";
import { requireUser } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/utils";
import { refundPercent } from "@/server/bookings";
import { getMyBooking, todayVN } from "@/server/queries";
import { ticketQrDataUrl } from "@/server/tickets";
import { createReviewAction } from "@/app/actions";
import { CancelForm, Countdown, PayForm } from "./booking-actions";
import { ReviewForm } from "./review-form";

export const metadata = { title: "Chi tiết đơn" };

const PAYMENT_MESSAGES: Record<string, { text: string; ok: boolean }> = {
  confirmed: { text: "Thanh toán thành công! Vé điện tử đã được xuất.", ok: true },
  already_processed: { text: "Giao dịch đã được ghi nhận trước đó.", ok: true },
  failed: { text: "Thanh toán không thành công. Bạn có thể thử lại.", ok: false },
  amount_mismatch: { text: "Số tiền thanh toán không khớp, vui lòng liên hệ hỗ trợ.", ok: false },
  refund_required: { text: "Đã nhận tiền nhưng tour đã hết chỗ — chúng tôi sẽ hoàn tiền cho bạn.", ok: false },
  pending: { text: "Đang chờ cổng thanh toán xác nhận, trang sẽ cập nhật sau ít phút.", ok: true },
};

const PAYMENT_STATUS: Record<string, string> = {
  pending: "Đang chờ",
  succeeded: "Thành công",
  failed: "Thất bại",
  expired: "Hết hạn",
  refunded: "Đã hoàn",
};

export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const { code } = await params;
  const { payment } = await searchParams;
  const user = await requireUser(`/bookings/${code}`);
  const b = await getMyBooking(user.id, code);
  if (!b) notFound();

  const dep = b.departure;
  const payable = b.status === "PENDING_PAYMENT" && b.expiresAt > new Date();
  const providers = enabledProviders().map((id) => ({ id, label: getGateway(id).label }));
  const daysLeft = Math.floor((new Date(`${dep.startDate}T00:00:00+07:00`).getTime() - Date.now()) / 86_400_000);
  const msg = payment ? PAYMENT_MESSAGES[payment] : undefined;

  return (
    <div className="container-page py-10">
      {msg && (
        <div className={`mb-6 rounded-2xl p-4 text-sm font-medium ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{msg.text}</div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">Đơn {b.code}</h1>
        <BookingStatusBadge status={b.status} />
      </div>
      <p className="text-sm text-ink/60">Đặt lúc {formatDateTime(b.createdAt)}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <h2 className="font-bold">{dep.tour.title}</h2>
            <p className="text-sm text-ink/60">📍 {dep.tour.destination.name}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-ink/50">Khởi hành</dt><dd className="font-semibold">{formatDate(dep.startDate)}</dd></div>
              <div><dt className="text-ink/50">Kết thúc</dt><dd className="font-semibold">{formatDate(dep.endDate)}</dd></div>
              <div><dt className="text-ink/50">Số khách</dt><dd className="font-semibold">{b.travelers}</dd></div>
              <div><dt className="text-ink/50">Liên hệ</dt><dd className="font-semibold">{b.contactName} · {b.contactPhone}</dd></div>
            </dl>
          </Card>

          {b.ticket && (
            <Card className="flex flex-wrap items-center gap-5 border-2 border-dashed border-brand-500 bg-brand-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={await ticketQrDataUrl(b.ticket.code)} alt={`QR vé ${b.ticket.code}`} className="size-36 rounded-xl bg-white p-1" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Vé điện tử</p>
                <p className="mt-1 font-mono text-3xl font-extrabold tracking-wider">{b.ticket.code}</p>
                <p className="mt-1 text-sm text-ink/60">Xuất trình mã QR cho hướng dẫn viên khi khởi hành.</p>
                {b.ticket.checkedInAt && <p className="mt-2 text-sm font-semibold text-emerald-700">✓ Đã check-in lúc {formatDateTime(b.ticket.checkedInAt)}</p>}
              </div>
            </Card>
          )}

          {b.status === "COMPLETED" && (
            <Card id="danh-gia">
              <h2 className="mb-3 font-bold">Đánh giá chuyến đi</h2>
              {b.review ? (
                <div className="text-sm">
                  <p className="text-xl text-amber-500">{"★".repeat(b.review.rating)}<span className="text-black/15">{"★".repeat(5 - b.review.rating)}</span></p>
                  {b.review.comment && <p className="mt-2 whitespace-pre-line text-ink/70">{b.review.comment}</p>}
                  <p className="mt-2 text-xs text-ink/40">Cảm ơn bạn đã đánh giá{b.review.isHidden ? " · Đánh giá đang bị ẩn do vi phạm quy định" : ""}.</p>
                </div>
              ) : (
                <ReviewForm action={createReviewAction.bind(null, b.code)} />
              )}
            </Card>
          )}

          <Card>
            <h2 className="mb-3 font-bold">Lịch sử thanh toán</h2>
            {b.payments.length ? (
              <ul className="divide-y divide-black/5 text-sm">
                {b.payments.map((p) => (
                  <li key={p.id} className="flex justify-between py-2">
                    <span>{p.provider.toUpperCase()} · {formatDateTime(p.createdAt)}{p.mode !== "production" && <span className="ml-1 text-xs text-amber-700">({p.mode})</span>}</span>
                    <span className="font-medium">{formatVnd(p.amount)} · {PAYMENT_STATUS[p.status] ?? p.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink/50">Chưa có giao dịch.</p>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt>{formatVnd(b.unitPrice)} × {b.travelers}</dt><dd>{formatVnd(b.subtotal)}</dd></div>
              {b.groupDiscount > 0 && <div className="flex justify-between text-emerald-700"><dt>Ưu đãi nhóm</dt><dd>−{formatVnd(b.groupDiscount)}</dd></div>}
              {b.voucherDiscount > 0 && <div className="flex justify-between text-emerald-700"><dt>Mã giảm giá</dt><dd>−{formatVnd(b.voucherDiscount)}</dd></div>}
              <div className="flex justify-between border-t border-black/5 pt-2 text-lg font-extrabold"><dt>Tổng</dt><dd className="text-coral">{formatVnd(b.total)}</dd></div>
            </dl>
          </Card>

          {payable && (
            <Card>
              <p className="mb-4 text-sm">Giữ chỗ còn <Countdown expiresAt={b.expiresAt.toISOString()} /></p>
              <PayForm code={b.code} providers={providers} />
              <div className="mt-3"><CancelForm code={b.code} label="Huỷ đơn" /></div>
            </Card>
          )}

          {b.status === "PAID" && dep.startDate > todayVN() && refundPercent(daysLeft) > 0 && (
            <Card>
              <p className="mb-3 text-sm text-ink/70">Huỷ bây giờ được hoàn <b>{refundPercent(daysLeft)}%</b> (còn {daysLeft} ngày trước khởi hành).</p>
              <CancelForm code={b.code} label="Huỷ tour & yêu cầu hoàn tiền" />
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
