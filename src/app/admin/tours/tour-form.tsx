"use client";

import { useState } from "react";
import { ActionForm, Checkbox, Field, ImageField, Submit } from "@/components/admin/form";
import type { FormState } from "@/lib/form-state";
import { uploadImageAction } from "../actions";

type Option = { id: string; name: string; destinationId?: string };
const CATEGORIES = [
  ["beach", "Biển đảo"],
  ["mountain", "Núi rừng"],
  ["culture", "Văn hoá"],
  ["adventure", "Khám phá"],
  ["city", "Thành phố"],
  ["food", "Ẩm thực"],
] as const;

export type TourFormValues = {
  title: string;
  summary: string;
  description: string;
  category: string;
  destinationId: string;
  hotelId: string | null;
  durationDays: number;
  coverImage: string;
  isPublished: boolean;
};

/** Form thông tin tour — dùng cho cả tạo mới và chỉnh sửa. */
export function TourForm({
  action,
  destinations,
  hotels,
  initial,
  isNew,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  destinations: Option[];
  hotels: (Option & { destinationId: string })[];
  initial?: TourFormValues;
  isNew?: boolean;
}) {
  const [destId, setDestId] = useState(initial?.destinationId ?? "");
  const hotelOptions = hotels.filter((h) => h.destinationId === destId);

  return (
    <ActionForm action={action} className="space-y-5">
      <Field label="Tên tour" name="title" defaultValue={initial?.title} placeholder="VD: Đà Lạt mộng mơ 3 ngày 2 đêm" required />
      <Field label="Mô tả ngắn (hiện trên thẻ tour)" name="summary" defaultValue={initial?.summary} maxLength={300} required />
      <Field as="textarea" label="Mô tả chi tiết" name="description" defaultValue={initial?.description} rows={6} required />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          as="select"
          label="Loại tour"
          name="category"
          defaultValue={initial?.category ?? ""}
          options={[{ value: "", label: "— Chọn —" }, ...CATEGORIES.map(([v, l]) => ({ value: v, label: l }))]}
        />
        <Field label="Số ngày" name="durationDays" type="number" min={1} max={30} defaultValue={initial?.durationDays ?? 3} />
        <Field
          as="select"
          label="Điểm đến"
          name="destinationId"
          value={destId}
          onChange={(e) => setDestId(e.target.value)}
          options={[{ value: "", label: "— Chọn —" }, ...destinations.map((d) => ({ value: d.id, label: d.name }))]}
        />
        <Field
          as="select"
          label="Khách sạn"
          name="hotelId"
          key={destId}
          defaultValue={initial?.destinationId === destId ? (initial?.hotelId ?? "") : ""}
          options={[{ value: "", label: hotelOptions.length ? "— Không gắn —" : "— Điểm đến chưa có khách sạn —" }, ...hotelOptions.map((h) => ({ value: h.id, label: h.name }))]}
        />
      </div>

      <ImageField name="coverImage" label="Ảnh bìa" defaultValue={initial?.coverImage} upload={uploadImageAction} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-4">
        {isNew ? (
          <p className="text-sm text-ink/60">Tour được lưu dạng <b>nháp</b>. Thêm lịch trình và lịch khởi hành rồi bật đăng.</p>
        ) : (
          <Checkbox label="Đăng tour (hiện cho khách)" name="isPublished" defaultChecked={initial?.isPublished} />
        )}
        <Submit>{isNew ? "Tạo tour" : "Lưu thay đổi"}</Submit>
      </div>
    </ActionForm>
  );
}
