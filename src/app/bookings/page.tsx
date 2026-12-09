import Link from "next/link";
import { BookingStatusBadge, ButtonLink } from "@/components/ui";
import { formatVnd } from "@/lib/pricing";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/utils";
import { listMyBookings } from "@/server/queries";

export const metadata = { title: "Đơn của tôi" };

export default async function MyBookingsPage() {
  const user = await requireUser("/bookings");
  const list = await listMyBookings(user.id);

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-extrabold">Đơn của tôi</h1>
      <div className="mt-6 space-y-3">
        {list.map((b) => (
          <Link key={b.code} href={`/bookings/${b.code}`} className="flex gap-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 hover:ring-brand-500">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.coverImage} alt="" className="h-20 w-28 shrink-0 rounded-xl bg-brand-100 object-cover text-transparent" />
            <div className="flex flex-1 flex-col justify-center gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-ink/50">{b.code}</span>
                <BookingStatusBadge status={b.status} />
              </div>
              <div className="font-semibold">{b.tourTitle}</div>
              <div className="text-sm text-ink/60">{formatDate(b.startDate)} · {b.travelers} khách</div>
            </div>
            <div className="self-center text-right font-bold">{formatVnd(b.total)}</div>
          </Link>
        ))}
        {!list.length && (
          <div className="rounded-2xl bg-white p-10 text-center">
            <p className="text-ink/60">Bạn chưa có đơn nào.</p>
            <ButtonLink href="/tours" className="mt-4">Khám phá tour</ButtonLink>
          </div>
        )}
      </div>
    </div>
  );
}
