import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { Badge } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { adminListReviews } from "@/server/reviews";
import { setReviewHiddenAction } from "../actions";

export const metadata = { title: "Đánh giá" };

export default async function AdminReviewsPage() {
  const list = await adminListReviews();
  const avg = list.length ? list.filter((r) => !r.isHidden).reduce((s, r) => s + r.rating, 0) / Math.max(1, list.filter((r) => !r.isHidden).length) : 0;

  return (
    <div>
      <h1 className="text-2xl font-extrabold">Đánh giá</h1>
      <p className="mt-1 text-sm text-ink/60">
        {list.length} đánh giá{list.length > 0 && <> · trung bình <b className="text-amber-600">{avg.toFixed(1)}★</b></>}. Ẩn đánh giá spam / xúc phạm — đánh giá ẩn không tính vào điểm tour.
      </p>
      <ul className="mt-6 space-y-3">
        {list.map((r) => (
          <li key={r.id} className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 ${r.isHidden ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <span className="text-amber-500">{"★".repeat(r.rating)}<span className="text-black/15">{"★".repeat(5 - r.rating)}</span></span>{" "}
                <b>{r.author}</b> <span className="text-xs text-ink/50">{r.email}</span> {r.isHidden && <Badge tone="red">Đang ẩn</Badge>}
              </div>
              <ActionForm action={setReviewHiddenAction.bind(null, r.id, !r.isHidden)}>
                <Submit variant={r.isHidden ? "secondary" : "danger"} className="px-3 py-1 text-xs">{r.isHidden ? "Hiện lại" : "Ẩn"}</Submit>
              </ActionForm>
            </div>
            {r.comment && <p className="mt-2 whitespace-pre-line text-sm text-ink/70">{r.comment}</p>}
            <p className="mt-2 text-xs text-ink/40">
              <Link href={`/tours/${r.tourSlug}`} className="hover:text-brand-700">{r.tour}</Link> · {formatDateTime(r.createdAt)}
            </p>
          </li>
        ))}
      </ul>
      {!list.length && <p className="mt-6 rounded-2xl bg-white p-10 text-center text-sm text-ink/50">Chưa có đánh giá nào.</p>}
    </div>
  );
}
