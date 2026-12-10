import { and, asc, avg, count, desc, eq, gt, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  bookings,
  destinations,
  refunds,
  reviews,
  tickets,
  tourDepartures,
  tours,
  users,
} from "@/db/schema";

export const CATEGORY_LABELS = {
  beach: "Biển đảo",
  mountain: "Núi rừng",
  culture: "Văn hoá",
  adventure: "Khám phá",
  city: "Thành phố",
  food: "Ẩm thực",
} as const;

export type TourFilters = {
  destination?: string;
  category?: string;
  from?: string;
  maxPrice?: number;
  /** Lấy cả tour không còn lịch khởi hành (dùng cho danh sách yêu thích). */
  includeSoldOut?: boolean;
};

/** "Hôm nay" theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function todayVN() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

export async function listDestinations() {
  return db.select().from(destinations).orderBy(asc(destinations.name));
}

/** Danh sách tour kèm giá thấp nhất & ngày khởi hành gần nhất còn chỗ. */
export async function listTours(f: TourFilters = {}) {
  const from = f.from && f.from > todayVN() ? f.from : todayVN();
  const depConds = and(
    eq(tourDepartures.tourId, tours.id),
    eq(tourDepartures.status, "open"),
    gt(tourDepartures.startDate, from),
    sql`${tourDepartures.seatsHeld} < ${tourDepartures.capacity}`,
    f.maxPrice ? lte(tourDepartures.pricePerPerson, f.maxPrice) : undefined,
  );

  const minPrice = db
    .select({ v: sql<number>`min(${tourDepartures.pricePerPerson})` })
    .from(tourDepartures)
    .where(depConds);
  const nextDate = db
    .select({ v: sql<string>`min(${tourDepartures.startDate})` })
    .from(tourDepartures)
    .where(depConds);

  const rows = await db
    .select({
      id: tours.id,
      slug: tours.slug,
      title: tours.title,
      summary: tours.summary,
      category: tours.category,
      durationDays: tours.durationDays,
      coverImage: tours.coverImage,
      destination: destinations.name,
      destinationSlug: destinations.slug,
      minPrice: sql<number | null>`(${minPrice})`.mapWith(Number),
      nextDate: sql<string | null>`(${nextDate})`,
      rating: sql<number | null>`(SELECT round(avg(${reviews.rating})::numeric, 1) FROM ${reviews} WHERE ${reviews.tourId} = ${tours.id} AND NOT ${reviews.isHidden})`.mapWith(Number),
      reviewCount: sql<number>`(SELECT count(*) FROM ${reviews} WHERE ${reviews.tourId} = ${tours.id} AND NOT ${reviews.isHidden})`.mapWith(Number),
    })
    .from(tours)
    .innerJoin(destinations, eq(destinations.id, tours.destinationId))
    .where(
      and(
        eq(tours.isPublished, true),
        isNull(tours.deletedAt),
        f.destination ? eq(destinations.slug, f.destination) : undefined,
        f.category ? eq(tours.category, f.category as (typeof tours.category.enumValues)[number]) : undefined,
        f.includeSoldOut ? undefined : sql`EXISTS (SELECT 1 FROM ${tourDepartures} WHERE ${depConds})`,
      ),
    )
    .orderBy(desc(tours.createdAt));

  return rows.map((r) => ({ ...r, minPrice: r.minPrice || null, rating: r.rating || null }));
}

export async function getTourBySlug(slug: string) {
  const tour = await db.query.tours.findFirst({
    where: and(eq(tours.slug, slug), eq(tours.isPublished, true), isNull(tours.deletedAt)),
    with: {
      destination: true,
      hotel: true,
      images: { orderBy: (i, { asc }) => [asc(i.sortOrder)] },
      itinerary: { orderBy: (d, { asc }) => [asc(d.dayNumber)] },
      departures: {
        where: (d, { and, eq, gt }) => and(eq(d.status, "open"), gt(d.startDate, todayVN())),
        orderBy: (d, { asc }) => [asc(d.startDate)],
      },
    },
  });
  if (!tour) return null;
  const [stats] = await db
    .select({ avg: avg(reviews.rating), n: count() })
    .from(reviews)
    .where(and(eq(reviews.tourId, tour.id), eq(reviews.isHidden, false)));
  return { ...tour, rating: stats.avg ? Number(stats.avg) : null, reviewCount: stats.n };
}

export async function getDepartureForBooking(id: string) {
  return db.query.tourDepartures.findFirst({
    where: eq(tourDepartures.id, id),
    with: { tour: { with: { destination: true } } },
  });
}

export async function listMyBookings(userId: string) {
  return db
    .select({
      code: bookings.code,
      status: bookings.status,
      total: bookings.total,
      travelers: bookings.travelers,
      expiresAt: bookings.expiresAt,
      createdAt: bookings.createdAt,
      startDate: tourDepartures.startDate,
      tourTitle: tours.title,
      tourSlug: tours.slug,
      coverImage: tours.coverImage,
    })
    .from(bookings)
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
    .where(eq(bookings.userId, userId))
    .orderBy(desc(bookings.createdAt));
}

export async function getMyBooking(userId: string, code: string) {
  const b = await db.query.bookings.findFirst({
    where: and(eq(bookings.code, code), eq(bookings.userId, userId)),
    with: {
      departure: { with: { tour: { with: { destination: true } } } },
      ticket: true,
      review: true,
      payments: { orderBy: (p, { desc }) => [desc(p.createdAt)] },
    },
  });
  return b ?? null;
}

export async function adminOverview() {
  const [[pending], [paid], [refundReq], [customers]] = await Promise.all([
    db.select({ v: count() }).from(bookings).where(eq(bookings.status, "PENDING_PAYMENT")),
    db.select({ v: count() }).from(bookings).where(eq(bookings.status, "PAID")),
    db.select({ v: count() }).from(refunds).where(eq(refunds.status, "requested")),
    db.select({ v: count() }).from(users).where(eq(users.role, "customer")),
  ]);

  const latest = await db
    .select({
      code: bookings.code,
      status: bookings.status,
      total: bookings.total,
      createdAt: bookings.createdAt,
      customer: users.name,
      tour: tours.title,
      startDate: tourDepartures.startDate,
      hasTicket: sql<boolean>`${tickets.id} IS NOT NULL`,
    })
    .from(bookings)
    .innerJoin(users, eq(users.id, bookings.userId))
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
    .leftJoin(tickets, eq(tickets.bookingId, bookings.id))
    .orderBy(desc(bookings.createdAt))
    .limit(20);

  const pendingRefunds = await db
    .select({
      id: refunds.id,
      amount: refunds.amount,
      reason: refunds.reason,
      createdAt: refunds.createdAt,
      code: bookings.code,
      customer: users.name,
    })
    .from(refunds)
    .innerJoin(bookings, eq(bookings.id, refunds.bookingId))
    .innerJoin(users, eq(users.id, bookings.userId))
    .where(eq(refunds.status, "requested"))
    .orderBy(asc(refunds.createdAt));

  return {
    pendingBookings: pending.v,
    paidBookings: paid.v,
    refundRequests: refundReq.v,
    customers: customers.v,
    latest,
    pendingRefunds,
  };
}
