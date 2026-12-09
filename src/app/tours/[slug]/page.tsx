import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, ButtonLink, Card, Stars } from "@/components/ui";
import { GROUP_DISCOUNT_TIERS, formatVnd } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { CATEGORY_LABELS, getTourBySlug } from "@/server/queries";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tour = await getTourBySlug((await params).slug);
  return tour ? { title: tour.title, description: tour.summary } : {};
}

export default async function TourDetailPage({ params }: Props) {
  const tour = await getTourBySlug((await params).slug);
  if (!tour) notFound();

  return (
    <div className="container-page py-10">
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="aspect-[16/9] overflow-hidden rounded-3xl bg-brand-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tour.coverImage} alt={tour.title} className="size-full object-cover text-transparent" />
          </div>
          {tour.images.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-3">
              {tour.images.map((im) => (
                <a key={im.id} href={im.url} target="_blank" rel="noreferrer" className="aspect-[4/3] overflow-hidden rounded-2xl bg-brand-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.url.replace("w=1200", "w=600")} alt="" loading="lazy" className="size-full object-cover text-transparent transition hover:scale-105" />
                </a>
              ))}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Badge tone="blue">{CATEGORY_LABELS[tour.category]}</Badge>
            <Badge>📍 {tour.destination.name}</Badge>
            <Badge>{tour.durationDays} ngày {tour.durationDays - 1} đêm</Badge>
            <Stars value={tour.rating} />
            {tour.reviewCount > 0 && <span className="text-xs text-ink/50">({tour.reviewCount} đánh giá)</span>}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold">{tour.title}</h1>
          <p className="mt-3 text-ink/70">{tour.description}</p>
          {tour.hotel && <p className="mt-2 text-sm text-ink/60">🏨 Lưu trú: {tour.hotel.name}{tour.hotel.stars ? ` (${tour.hotel.stars}★)` : ""}</p>}

          <h2 className="mt-10 text-xl font-bold">Lịch trình</h2>
          <ol className="mt-4 space-y-4 border-l-2 border-brand-100 pl-6">
            {tour.itinerary.map((d) => (
              <li key={d.id} className="relative">
                <span className="absolute -left-[33px] grid size-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{d.dayNumber}</span>
                <h3 className="font-semibold">Ngày {d.dayNumber}: {d.title}</h3>
                <p className="text-sm text-ink/60">{d.description}</p>
              </li>
            ))}
          </ol>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <h2 className="text-lg font-bold">Chọn ngày khởi hành</h2>
            <ul className="mt-4 space-y-2">
              {tour.departures.map((d) => {
                const left = d.capacity - d.seatsHeld;
                return (
                  <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-black/5 p-3">
                    <div>
                      <div className="font-semibold">{formatDate(d.startDate)}</div>
                      <div className="text-xs text-ink/60">
                        {left > 0 ? (left <= 5 ? <span className="text-coral">Chỉ còn {left} chỗ</span> : `Còn ${left} chỗ`) : "Hết chỗ"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-coral">{formatVnd(d.pricePerPerson)}</div>
                      {left > 0 ? (
                        <ButtonLink href={`/book/${d.id}`} className="mt-1 px-3 py-1.5 text-xs">Đặt ngay</ButtonLink>
                      ) : (
                        <span className="text-xs text-ink/40">Đã kín</span>
                      )}
                    </div>
                  </li>
                );
              })}
              {!tour.departures.length && <li className="text-sm text-ink/60">Chưa có lịch khởi hành sắp tới.</li>}
            </ul>
            <div className="mt-5 rounded-xl bg-brand-50 p-3 text-xs text-brand-700">
              <b>Ưu đãi nhóm:</b>{" "}
              {GROUP_DISCOUNT_TIERS.slice().reverse().map((t) => `từ ${t.minTravelers} khách −${t.percent}%`).join(" · ")}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
