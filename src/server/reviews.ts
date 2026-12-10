import { and, count, desc, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, bookings, reviews, tourDepartures, tours, users } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { reviewInviteEmail } from "@/lib/email-templates";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { todayVN } from "./queries";

/** Đánh giá: chỉ khách đã đi tour (đơn COMPLETED) mới được đánh giá, mỗi đơn một lần. */

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Chọn số sao").max(5),
  comment: z
    .string()
    .trim()
    .max(2000, "Tối đa 2000 ký tự")
    .optional()
    .transform((v) => v || null),
});

export async function createReview(userId: string, bookingCode: string, raw: unknown) {
  const input = reviewSchema.parse(raw);
  const [b] = await db
    .select({ id: bookings.id, status: bookings.status, tourId: tourDepartures.tourId })
    .from(bookings)
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .where(and(eq(bookings.code, bookingCode), eq(bookings.userId, userId)));
  if (!b) throw new AppError("NOT_FOUND", "Không tìm thấy đơn");
  if (b.status !== "COMPLETED") throw new AppError("VALIDATION", "Chỉ đánh giá được sau khi đã đi tour");
  const [row] = await db
    .insert(reviews)
    .values({ bookingId: b.id, tourId: b.tourId, userId, ...input })
    .onConflictDoNothing({ target: reviews.bookingId })
    .returning();
  if (!row) throw new AppError("VALIDATION", "Bạn đã đánh giá chuyến đi này rồi");
  return row;
}

/** Tên hiển thị công khai: chỉ tên gọi (chữ cuối) + chữ cái đầu của họ, ví dụ "Nguyễn Văn An" → "An N." */
export function publicName(full: string) {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[parts.length - 1]} ${parts[0][0]}.`;
}

export async function listTourReviews(tourId: string, limit = 20) {
  const rows = await db
    .select({ id: reviews.id, rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt, name: users.name })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .where(and(eq(reviews.tourId, tourId), eq(reviews.isHidden, false)))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
  return rows.map(({ name, ...r }) => ({ ...r, author: publicName(name) }));
}

export async function ratingBreakdown(tourId: string) {
  const rows = await db
    .select({ rating: reviews.rating, n: count() })
    .from(reviews)
    .where(and(eq(reviews.tourId, tourId), eq(reviews.isHidden, false)))
    .groupBy(reviews.rating);
  return Object.fromEntries([5, 4, 3, 2, 1].map((s) => [s, rows.find((r) => r.rating === s)?.n ?? 0])) as Record<number, number>;
}

export async function setReviewHidden(adminId: string, reviewId: string, hidden: boolean) {
  const [row] = await db.update(reviews).set({ isHidden: hidden }).where(eq(reviews.id, reviewId)).returning({ id: reviews.id });
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy đánh giá");
  await db.insert(auditLogs).values({ actorId: adminId, action: hidden ? "review.hide" : "review.show", entity: "review", entityId: reviewId });
}

export async function adminListReviews() {
  return db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      isHidden: reviews.isHidden,
      createdAt: reviews.createdAt,
      author: users.name,
      email: users.email,
      tour: tours.title,
      tourSlug: tours.slug,
    })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .innerJoin(tours, eq(tours.id, reviews.tourId))
    .orderBy(desc(reviews.createdAt))
    .limit(200);
}

/**
 * Cron: đơn đã thanh toán mà tour đã kết thúc → COMPLETED, gửi email mời đánh giá.
 * Trả về số đơn đã chuyển.
 */
export async function autoCompleteBookings(today = todayVN()) {
  const done = await db
    .update(bookings)
    .set({ status: "COMPLETED" })
    .where(
      and(
        eq(bookings.status, "PAID"),
        sql`${bookings.departureId} IN (SELECT ${tourDepartures.id} FROM ${tourDepartures} WHERE ${lt(tourDepartures.endDate, today)})`,
      ),
    )
    .returning({ id: bookings.id, code: bookings.code, email: bookings.contactEmail, name: bookings.contactName, departureId: bookings.departureId });

  for (const b of done) {
    try {
      const [t] = await db
        .select({ title: tours.title })
        .from(tourDepartures)
        .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
        .where(eq(tourDepartures.id, b.departureId));
      await sendEmail({ to: b.email, ...reviewInviteEmail({ appUrl: env().APP_URL, contactName: b.name, code: b.code, tourTitle: t?.title ?? "" }) });
    } catch (e) {
      console.error("[review-invite]", e);
    }
  }
  return done.length;
}
