"use client";

import { useActionState, useState } from "react";
import { createBookingAction, type FormState } from "@/app/actions";
import { Button, FormError } from "@/components/ui";
import { computePrice, formatVnd } from "@/lib/pricing";

type Props = {
  departureId: string;
  unitPrice: number;
  seatsLeft: number;
  defaults: { name: string; email: string; phone: string };
};

export function BookingForm({ departureId, unitPrice, seatsLeft, defaults }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBookingAction, undefined);
  const [travelers, setTravelers] = useState(1);
  const max = Math.min(seatsLeft, 20);
  // Chỉ là xem trước — giá chính thức do server tính lại khi tạo đơn
  const preview = computePrice({ unitPrice, travelers });
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <input type="hidden" name="departureId" value={departureId} />
      <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
        <h2 className="text-lg font-bold">Thông tin liên hệ</h2>
        <Field label="Họ tên" name="contactName" defaultValue={defaults.name} error={fe.contactName} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Số điện thoại" name="contactPhone" defaultValue={defaults.phone} error={fe.contactPhone} inputMode="tel" />
          <Field label="Email" name="contactEmail" type="email" defaultValue={defaults.email} error={fe.contactEmail} />
        </div>
        <Field label="Điểm đón (không bắt buộc)" name="pickupAddress" error={fe.pickupAddress} />
        <div>
          <label className="label" htmlFor="note">Ghi chú</label>
          <textarea id="note" name="note" rows={3} className="input" placeholder="Ăn chay, cần ghế trẻ em..." />
        </div>
      </div>

      <aside className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 lg:self-start">
        <div>
          <span className="label">Số khách</span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setTravelers((n) => Math.max(1, n - 1))} className="size-10 rounded-xl ring-1 ring-black/10 hover:bg-black/5" aria-label="Bớt khách">−</button>
            <input name="travelers" value={travelers} readOnly className="input w-16 text-center font-bold" />
            <button type="button" onClick={() => setTravelers((n) => Math.min(max, n + 1))} className="size-10 rounded-xl ring-1 ring-black/10 hover:bg-black/5" aria-label="Thêm khách">+</button>
            <span className="text-xs text-ink/50">còn {seatsLeft} chỗ</span>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="voucherCode">Mã giảm giá</label>
          <input id="voucherCode" name="voucherCode" className="input uppercase" placeholder="VD: CHAOMUNG10" />
        </div>
        <dl className="space-y-1.5 border-t border-black/5 pt-4 text-sm">
          <Row label={`${formatVnd(unitPrice)} × ${travelers}`} value={formatVnd(preview.subtotal)} />
          {preview.groupDiscount > 0 && <Row label={`Ưu đãi nhóm −${preview.groupDiscountPercent}%`} value={`−${formatVnd(preview.groupDiscount)}`} green />}
          <Row label="Tạm tính" value={formatVnd(preview.total)} bold />
          <p className="text-xs text-ink/50">Mã giảm giá (nếu có) được áp ở bước tiếp theo.</p>
        </dl>
        <FormError message={state?.error} />
        <Button disabled={pending} className="w-full py-3">{pending ? "Đang giữ chỗ..." : "Giữ chỗ & tiếp tục"}</Button>
        <p className="text-center text-xs text-ink/50">
          Chỗ được giữ trong 15 phút để bạn thanh toán. Đặt tour nghĩa là bạn đồng ý với{" "}
          <a href="/chinh-sach-huy" target="_blank" className="underline">chính sách huỷ & hoàn tiền</a>.
        </p>
      </aside>
    </form>
  );
}

function Field({ label, name, error, ...props }: { label: string; name: string; error?: string[] } & React.ComponentProps<"input">) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} className="input" {...props} />
      {error?.[0] && <p className="mt-1 text-xs text-red-600">{error[0]}</p>}
    </div>
  );
}

function Row({ label, value, bold, green }: { label: string; value: string; bold?: boolean; green?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "text-base font-extrabold" : ""} ${green ? "text-emerald-700" : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
