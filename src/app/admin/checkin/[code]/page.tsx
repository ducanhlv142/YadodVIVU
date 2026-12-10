import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { BookingStatusBadge, Card } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/utils";
import { todayVN } from "@/server/queries";
import { getTicketForCheckin } from "@/server/tickets";
import { checkInAction } from "../../actions";

export const metadata = { title: "Check-in vé" };

export default async function CheckinTicketPage({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code).toUpperCase();
  const t = await getTicketForCheckin(code);
  const today = todayVN();

  return (
    <div className="max-w-xl">
      <Link href="/admin/checkin" className="text-sm text-ink/60 hover:text-ink">← Check-in</Link>
      {!t ? (
        <Card className="mt-4 border-2 border-red-200 bg-red-50 text-center">
          <p className="text-4xl">✕</p>
          <p className="mt-2 font-bold text-red-700">Không tìm thấy vé {code}</p>
        </Card>
      ) : (
        <>
          <Card
            className={`mt-4 border-2 text-center ${
              t.checkedInAt ? "border-amber-300 bg-amber-50" : t.status === "PAID" || t.status === "COMPLETED" ? "border-emerald-300 bg-emerald-50" : "border-red-200 bg-red-50"
            }`}
          >
            <p className="font-mono text-2xl font-extrabold tracking-wider">{t.code}</p>
            <p className="mt-1 text-sm">
              {t.checkedInAt
                ? `⚠️ Đã check-in lúc ${formatDateTime(t.checkedInAt)}${t.checkedInBy ? ` bởi ${t.checkedInBy}` : ""}`
                : t.status === "PAID" || t.status === "COMPLETED"
                  ? "✓ Vé hợp lệ"
                  : "✕ Vé không còn hiệu lực"}
            </p>
          </Card>
          <Card className="mt-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2"><dt className="text-ink/50">Tour</dt><dd className="font-semibold">{t.tourTitle}</dd></div>
              <div><dt className="text-ink/50">Khởi hành</dt><dd className="font-semibold">{formatDate(t.startDate)}</dd></div>
              <div><dt className="text-ink/50">Số khách</dt><dd className="text-2xl font-extrabold">{t.travelers}</dd></div>
              <div><dt className="text-ink/50">Liên hệ</dt><dd className="font-semibold">{t.contactName}<br />{t.contactPhone}</dd></div>
              <div><dt className="text-ink/50">Đơn</dt><dd><span className="font-mono text-xs">{t.bookingCode}</span> <BookingStatusBadge status={t.status} /></dd></div>
            </dl>
            {t.startDate !== today && !t.checkedInAt && (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Lưu ý: vé này cho ngày khởi hành {formatDate(t.startDate)}, không phải hôm nay.</p>
            )}
            {!t.checkedInAt && (t.status === "PAID" || t.status === "COMPLETED") && (
              <ActionForm action={checkInAction.bind(null, t.code)} className="mt-4">
                <Submit className="w-full py-3 text-base">Xác nhận khách đã có mặt</Submit>
              </ActionForm>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
