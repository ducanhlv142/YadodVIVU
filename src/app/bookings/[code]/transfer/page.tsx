import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { getGateway } from "@/lib/payments";
import { formatVnd } from "@/lib/pricing";
import { requireUser } from "@/lib/session";
import { getMyBooking } from "@/server/queries";
import { Countdown } from "../booking-actions";
import { StatusPoller } from "./status-poller";

export const metadata = { title: "Chuyển khoản" };

/** Trang hiển thị QR chuyển khoản (SePay). Tự chuyển trang khi webhook xác nhận tiền vào. */
export default async function TransferPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await requireUser(`/bookings/${code}/transfer`);
  const b = await getMyBooking(user.id, code);
  if (!b) notFound();
  if (b.status !== "PENDING_PAYMENT") redirect(`/bookings/${code}`);

  const pending = b.payments.find((p) => p.provider === "sepay" && p.status === "pending");
  if (!pending) redirect(`/bookings/${code}`);

  const info = await getGateway("sepay").createPayment({
    ref: pending.ref,
    amount: pending.amount,
    bookingCode: b.code,
    description: b.code,
    returnUrl: "",
    clientIp: "",
    expiresAt: b.expiresAt,
  });
  if (info.kind !== "bank_transfer") redirect(`/bookings/${code}`);

  return (
    <div className="container-page max-w-xl py-10">
      <StatusPoller code={b.code} />
      <Card className="text-center">
        <h1 className="text-xl font-extrabold">Quét mã để thanh toán</h1>
        <p className="mt-1 text-sm text-ink/60">Mở app ngân hàng bất kỳ và quét VietQR. Số tiền & nội dung đã được điền sẵn.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={info.qrImageUrl} alt="VietQR" className="mx-auto mt-6 size-64 rounded-xl ring-1 ring-black/10" />
        <dl className="mx-auto mt-6 max-w-sm space-y-2 text-left text-sm">
          <div className="flex justify-between"><dt className="text-ink/60">Ngân hàng</dt><dd className="font-semibold">{info.bankCode}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Số tài khoản</dt><dd className="font-mono font-semibold">{info.accountNumber}</dd></div>
          {info.accountName && <div className="flex justify-between"><dt className="text-ink/60">Chủ tài khoản</dt><dd className="font-semibold">{info.accountName}</dd></div>}
          <div className="flex justify-between"><dt className="text-ink/60">Số tiền</dt><dd className="font-bold text-coral">{formatVnd(info.amount)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink/60">Nội dung</dt><dd className="font-mono font-bold">{info.transferContent}</dd></div>
        </dl>
        <p className="mt-6 text-sm">Giữ chỗ còn <Countdown expiresAt={b.expiresAt.toISOString()} /></p>
        <p className="mt-2 text-xs text-ink/50">Ghi đúng nội dung chuyển khoản để hệ thống tự xác nhận.</p>
      </Card>
    </div>
  );
}
