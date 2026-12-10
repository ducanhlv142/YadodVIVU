import Link from "next/link";
import { formatVnd } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { CATEGORY_LABELS } from "@/server/queries";
import { HeartButton } from "./heart-button";
import { Stars } from "./ui";

export type TourCardData = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: keyof typeof CATEGORY_LABELS;
  durationDays: number;
  coverImage: string;
  destination: string;
  minPrice: number | null;
  nextDate: string | null;
  rating: number | null;
  reviewCount?: number;
};

export function TourCard({ t, wished = false }: { t: TourCardData; wished?: boolean }) {
  return (
    <div className="group relative">
      <Link
        href={`/tours/${t.slug}`}
        className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-brand-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={t.coverImage} alt={t.title} className="size-full object-cover text-transparent transition duration-500 group-hover:scale-105" />
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold backdrop-blur">
            {CATEGORY_LABELS[t.category]}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-center justify-between text-xs text-ink/60">
            <span>📍 {t.destination} · {t.durationDays} ngày</span>
            <span className="flex items-center gap-1">
              <Stars value={t.rating} />
              {t.reviewCount ? <span className="text-ink/40">({t.reviewCount})</span> : null}
            </span>
          </div>
          <h3 className="font-bold leading-snug group-hover:text-brand-700">{t.title}</h3>
          <p className="line-clamp-2 text-sm text-ink/60">{t.summary}</p>
          <div className="mt-auto flex items-end justify-between pt-3">
            <div className="text-xs text-ink/60">
              {t.nextDate ? <>Khởi hành gần nhất<br />{formatDate(t.nextDate)}</> : <span className="text-coral">Chưa có lịch mới</span>}
            </div>
            {t.minPrice && (
              <div className="text-right">
                <div className="text-xs text-ink/50">từ</div>
                <div className="text-lg font-extrabold text-coral">{formatVnd(t.minPrice)}</div>
              </div>
            )}
          </div>
        </div>
      </Link>
      <HeartButton tourId={t.id} initial={wished} className="absolute right-3 top-3" />
    </div>
  );
}
