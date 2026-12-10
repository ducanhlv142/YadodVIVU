import { ActionForm, Field, ImageField, Submit } from "@/components/admin/form";
import { Card } from "@/components/ui";
import { adminListDestinations } from "@/server/admin";
import {
  deleteDestinationAction,
  deleteHotelAction,
  saveDestinationAction,
  saveHotelAction,
  uploadImageAction,
} from "../actions";

export const metadata = { title: "Điểm đến & khách sạn" };

const STARS = [{ value: "", label: "—" }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} sao` }))];

export default async function AdminDestinationsPage() {
  const list = await adminListDestinations();

  return (
    <div>
      <h1 className="text-2xl font-extrabold">Điểm đến & khách sạn</h1>

      <Card className="mt-6">
        <h2 className="mb-4 font-bold">Thêm điểm đến</h2>
        <ActionForm key={list.length} action={saveDestinationAction.bind(null, null)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên" name="name" placeholder="VD: Đà Lạt" required />
            <Field label="Mô tả" name="description" placeholder="Thành phố ngàn hoa..." />
          </div>
          <ImageField name="coverImage" label="Ảnh đại diện (không bắt buộc)" upload={uploadImageAction} />
          <Submit>+ Thêm điểm đến</Submit>
        </ActionForm>
      </Card>

      <div className="mt-6 space-y-4">
        {list.map((d) => (
          <Card key={d.id}>
            <details>
              <summary className="flex cursor-pointer list-none items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {d.coverImage ? <img src={d.coverImage} alt="" className="h-12 w-16 rounded-lg bg-brand-50 object-cover text-transparent" /> : <span className="grid h-12 w-16 place-items-center rounded-lg bg-brand-50">📍</span>}
                <span className="flex-1">
                  <span className="block font-bold">{d.name}</span>
                  <span className="text-xs text-ink/50">{d.tourCount} tour · {d.hotels.length} khách sạn · /{d.slug}</span>
                </span>
                <span className="text-sm font-semibold text-brand-700">Sửa ▾</span>
              </summary>

              <div className="mt-4 space-y-4 border-t border-black/5 pt-4">
                <ActionForm action={saveDestinationAction.bind(null, d.id)} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Tên" name="name" defaultValue={d.name} required />
                    <Field label="Mô tả" name="description" defaultValue={d.description ?? ""} />
                  </div>
                  <ImageField name="coverImage" label="Ảnh đại diện" defaultValue={d.coverImage} upload={uploadImageAction} />
                  <Submit variant="secondary">Lưu điểm đến</Submit>
                </ActionForm>
                {d.tourCount === 0 && d.hotels.length === 0 && (
                  <ActionForm action={deleteDestinationAction.bind(null, d.id)} confirm={`Xoá điểm đến ${d.name}?`}>
                    <Submit variant="danger">Xoá điểm đến</Submit>
                  </ActionForm>
                )}
              </div>
            </details>

            <div className="mt-4 border-t border-black/5 pt-4">
              <h3 className="mb-2 text-sm font-semibold text-ink/70">Khách sạn</h3>
              <div className="space-y-2">
                {d.hotels.map((h) => (
                  <div key={h.id} className="flex flex-wrap items-end gap-2 rounded-xl bg-black/[.02] p-2">
                    <ActionForm action={saveHotelAction.bind(null, h.id)} className="flex flex-1 flex-wrap items-end gap-2">
                      <input type="hidden" name="destinationId" value={d.id} />
                      <Field label="Tên" name="name" defaultValue={h.name} className="min-w-48 flex-1" />
                      <Field as="select" label="Hạng" name="stars" defaultValue={h.stars ? String(h.stars) : ""} options={STARS} className="w-28" />
                      <Field label="Địa chỉ" name="address" defaultValue={h.address ?? ""} className="min-w-48 flex-1" />
                      <Submit variant="secondary">Lưu</Submit>
                    </ActionForm>
                    <ActionForm action={deleteHotelAction.bind(null, h.id)} confirm={`Xoá khách sạn ${h.name}?`}>
                      <Submit variant="danger">✕</Submit>
                    </ActionForm>
                  </div>
                ))}
              </div>
              <ActionForm key={d.hotels.length} action={saveHotelAction.bind(null, null)} className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="destinationId" value={d.id} />
                <Field label="Khách sạn mới" name="name" placeholder="Tên khách sạn" className="min-w-48 flex-1" />
                <Field as="select" label="Hạng" name="stars" options={STARS} className="w-28" />
                <Field label="Địa chỉ" name="address" className="min-w-48 flex-1" />
                <Submit>+ Thêm</Submit>
              </ActionForm>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
