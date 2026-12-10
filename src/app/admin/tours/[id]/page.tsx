import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Field, ImageField, Submit } from "@/components/form";
import { Badge, Card } from "@/components/ui";
import { formatVnd } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { adminFormOptions, adminGetTour } from "@/server/admin";
import { todayVN } from "@/server/queries";
import {
  addTourImageAction,
  cancelDepartureAction,
  createDepartureAction,
  deleteDepartureAction,
  deleteTourAction,
  removeTourImageAction,
  saveItineraryAction,
  setCoverAction,
  updateDepartureAction,
  updateTourAction,
  uploadImageAction,
} from "../../actions";
import { TourForm } from "../tour-form";
import { ItineraryEditor } from "./itinerary-editor";

export const metadata = { title: "Sửa tour" };

const DEP_STATUS = [
  { value: "open", label: "Đang bán" },
  { value: "closed", label: "Ngừng bán" },
  { value: "cancelled", label: "Huỷ lịch" },
];

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <Card className="mt-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {desc && <p className="mb-4 text-sm text-ink/60">{desc}</p>}
      <div className={desc ? "" : "mt-4"}>{children}</div>
    </Card>
  );
}

export default async function EditTourPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [tour, opts] = await Promise.all([adminGetTour(id), adminFormOptions()]);
  if (!tour) notFound();

  const today = todayVN();
  const upcoming = tour.departures.filter((d) => d.startDate > today);
  const past = tour.departures.length - upcoming.length;
  const checklist = [
    { ok: tour.itinerary.length > 0, label: "Có lịch trình" },
    { ok: upcoming.some((d) => d.status === "open"), label: "Có lịch khởi hành đang bán" },
    { ok: tour.isPublished, label: "Đã bật đăng tour" },
  ];

  return (
    <div>
      <Link href="/admin/tours" className="text-sm text-ink/60 hover:text-ink">← Danh sách tour</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">{tour.title}</h1>
        {tour.isPublished ? <Badge tone="green">Đang bán</Badge> : <Badge>Nháp</Badge>}
        {tour.isPublished && (
          <Link href={`/tours/${tour.slug}`} target="_blank" className="text-sm font-semibold text-brand-700">Xem trang khách ↗</Link>
        )}
      </div>

      {created && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Đã tạo tour nháp. Làm tiếp các bước bên dưới để đăng bán.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {checklist.map((c) => (
          <span key={c.label} className={`rounded-full px-3 py-1 text-xs font-semibold ${c.ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
            {c.ok ? "✓" : "○"} {c.label}
          </span>
        ))}
      </div>

      <Section title="Thông tin tour">
        <TourForm
          action={updateTourAction.bind(null, tour.id)}
          destinations={opts.destinations}
          hotels={opts.hotels}
          initial={{ ...tour, hotelId: tour.hotelId }}
        />
      </Section>

      <Section title="Lịch trình" desc={`Tour ${tour.durationDays} ngày — mỗi ngày một mục.`}>
        <ItineraryEditor
          action={saveItineraryAction.bind(null, tour.id)}
          initial={tour.itinerary.map((d) => ({ title: d.title, description: d.description }))}
          maxDays={tour.durationDays}
        />
      </Section>

      <Section title="Lịch khởi hành" desc="Giá mới chỉ áp cho đơn đặt sau khi sửa. Lịch đã có đơn thì chỉ ngừng bán được, không xoá.">
        <div className="space-y-2">
          {upcoming.map((d) => (
            <div key={d.id} className="rounded-xl border border-black/5 p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                <b>{formatDate(d.startDate)}</b>
                <span className="text-ink/50">→ {formatDate(d.endDate)}</span>
                {d.status === "cancelled" && <Badge tone="red">Đã huỷ lịch</Badge>}
                {d.status === "closed" && <Badge tone="amber">Ngừng bán</Badge>}
                <span className="ml-auto text-xs text-ink/60">
                  Đã giữ <b>{d.seatsHeld}</b>/{d.capacity} chỗ
                </span>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                {/* key đổi theo dữ liệu → form vẽ lại với giá trị mới sau khi lưu / huỷ lịch */}
                <ActionForm
                  key={`${d.status}-${d.capacity}-${d.pricePerPerson}`}
                  action={updateDepartureAction.bind(null, tour.id, d.id)}
                  className="flex flex-1 flex-wrap items-end gap-2"
                >
                  <Field label="Giá / khách (₫)" name="pricePerPerson" defaultValue={d.pricePerPerson.toLocaleString("vi-VN")} className="w-40" />
                  <Field label="Sức chứa" name="capacity" type="number" min={d.seatsHeld || 1} defaultValue={d.capacity} className="w-24" />
                  <Field as="select" label="Trạng thái" name="status" defaultValue={d.status} options={DEP_STATUS} className="w-36" />
                  <Submit variant="secondary">Lưu</Submit>
                </ActionForm>
                {d.seatsHeld === 0 && (
                  <ActionForm action={deleteDepartureAction.bind(null, tour.id, d.id)} confirm={`Xoá lịch ngày ${formatDate(d.startDate)}?`}>
                    <Submit variant="danger">Xoá</Submit>
                  </ActionForm>
                )}
              </div>
              {d.seatsHeld > 0 && d.status !== "cancelled" && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-semibold text-red-600">Huỷ lịch này & hoàn tiền cho khách…</summary>
                  <ActionForm
                    action={cancelDepartureAction.bind(null, tour.id, d.id)}
                    confirm={`Huỷ lịch ${formatDate(d.startDate)}? Đơn chưa trả sẽ bị huỷ, đơn đã trả được hoàn 100%, khách nhận email. Không hoàn tác được.`}
                    className="mt-2 flex flex-wrap items-end gap-2 rounded-xl bg-red-50 p-3"
                  >
                    <Field label="Lý do (khách sẽ thấy)" name="reason" placeholder="VD: Bão số 5, tàu không được ra khơi" className="min-w-64 flex-1" required minLength={5} />
                    <Submit variant="danger">Huỷ lịch & hoàn 100%</Submit>
                  </ActionForm>
                </details>
              )}
            </div>
          ))}
          {!upcoming.length && <p className="text-sm text-ink/50">Chưa có lịch khởi hành sắp tới.</p>}
          {past > 0 && <p className="text-xs text-ink/40">+ {past} lịch đã khởi hành (ẩn)</p>}
        </div>

        <h3 className="mt-6 mb-2 font-semibold">Thêm ngày khởi hành</h3>
        <ActionForm action={createDepartureAction.bind(null, tour.id)} className="flex flex-wrap items-end gap-2" resetOnSuccess>
          <Field label="Ngày đi" name="startDate" type="date" min={today} className="w-44" required />
          <Field label="Giá / khách (₫)" name="pricePerPerson" placeholder="3.490.000" className="w-40" required />
          <Field label="Sức chứa" name="capacity" type="number" min={1} defaultValue={20} className="w-24" />
          <Submit>+ Thêm</Submit>
        </ActionForm>
        <p className="mt-2 text-xs text-ink/50">Ngày về tự tính theo số ngày của tour.</p>
      </Section>

      <Section title="Ảnh gallery" desc="Ảnh hiển thị dưới ảnh bìa ở trang chi tiết tour.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tour.images.map((im) => (
            <div key={im.id} className="group relative overflow-hidden rounded-xl ring-1 ring-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.url} alt="" className="aspect-[4/3] w-full bg-brand-50 object-cover text-transparent" />
              <div className="flex gap-1 p-1.5">
                <ActionForm action={setCoverAction.bind(null, tour.id, im.id)} className="flex-1">
                  <Submit variant="secondary" className="w-full px-2 py-1 text-xs">Làm bìa</Submit>
                </ActionForm>
                <ActionForm action={removeTourImageAction.bind(null, tour.id, im.id)} confirm="Xoá ảnh này?">
                  <Submit variant="danger" className="px-2 py-1 text-xs">✕</Submit>
                </ActionForm>
              </div>
            </div>
          ))}
        </div>
        {!tour.images.length && <p className="text-sm text-ink/50">Chưa có ảnh gallery.</p>}
        <ActionForm key={tour.images.length} action={addTourImageAction.bind(null, tour.id)} className="mt-4 space-y-3 border-t border-black/5 pt-4">
          <ImageField name="url" label="Thêm ảnh" upload={uploadImageAction} />
          <Submit>Thêm vào gallery</Submit>
        </ActionForm>
      </Section>

      <Card className="mt-6 ring-red-100">
        <h2 className="font-bold text-red-700">Xoá tour</h2>
        <p className="mb-3 text-sm text-ink/60">Tour bị ẩn khỏi trang khách và không nhận đặt mới. Các đơn đã có vẫn giữ nguyên.</p>
        <ActionForm action={deleteTourAction.bind(null, tour.id)} confirm={`Xoá tour "${tour.title}"?`}>
          <Submit variant="danger">Xoá tour</Submit>
        </ActionForm>
      </Card>
      <p className="mt-4 text-right text-xs text-ink/40">Giá thấp nhất hiện tại: {upcoming.length ? formatVnd(Math.min(...upcoming.map((d) => d.pricePerPerson))) : "—"}</p>
    </div>
  );
}
