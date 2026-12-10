"use client";

import { useState } from "react";
import { ActionForm, Checkbox, Field, Submit } from "@/components/admin/form";
import type { FormState } from "@/lib/form-state";

export type VoucherFormValues = {
  code: string;
  description: string | null;
  kind: "percent" | "amount";
  value: number;
  maxDiscount: number | null;
  minOrderAmount: number;
  startsAt: string;
  endsAt: string;
  usageLimit: number | null;
  isActive: boolean;
};

export function VoucherForm({
  action,
  initial,
  submitLabel,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  initial?: VoucherFormValues;
  submitLabel: string;
}) {
  const [kind, setKind] = useState(initial?.kind ?? "percent");
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const vnd = (n: number | null | undefined) => (n ? n.toLocaleString("vi-VN") : "");

  return (
    <ActionForm action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mã" name="code" defaultValue={initial?.code} placeholder="VD: HE2027" className="[&_input]:uppercase" required />
        <Field label="Mô tả" name="description" defaultValue={initial?.description ?? ""} placeholder="Giảm 10% mùa hè" />
        <Field
          as="select"
          label="Kiểu giảm"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as "percent" | "amount")}
          options={[
            { value: "percent", label: "Theo phần trăm (%)" },
            { value: "amount", label: "Số tiền cố định (₫)" },
          ]}
        />
        <Field
          label={kind === "percent" ? "Phần trăm giảm" : "Số tiền giảm (₫)"}
          name="value"
          defaultValue={initial ? (initial.kind === "percent" ? initial.value : vnd(initial.value)) : ""}
          placeholder={kind === "percent" ? "10" : "200.000"}
          required
        />
        {kind === "percent" && (
          <Field label="Giảm tối đa (₫)" name="maxDiscount" defaultValue={vnd(initial?.maxDiscount)} placeholder="Để trống = không giới hạn" />
        )}
        <Field label="Đơn tối thiểu (₫)" name="minOrderAmount" defaultValue={vnd(initial?.minOrderAmount)} placeholder="0" />
        <Field label="Bắt đầu" name="startsAt" type="date" defaultValue={initial?.startsAt ?? today} required />
        <Field label="Kết thúc" name="endsAt" type="date" defaultValue={initial?.endsAt} required />
        <Field label="Số lượt tối đa" name="usageLimit" type="number" min={1} defaultValue={initial?.usageLimit ?? ""} placeholder="Để trống = không giới hạn" />
      </div>
      <div className="flex items-center justify-between border-t border-black/5 pt-4">
        <Checkbox label="Đang hoạt động" name="isActive" defaultChecked={initial?.isActive ?? true} />
        <Submit>{submitLabel}</Submit>
      </div>
    </ActionForm>
  );
}
