import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, refunds, tickets, tourDepartures, tours } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { bookingPaidEmail, departureCancelledEmail, refundCompletedEmail, refundRequestedEmail, type BookingEmailData } from "@/lib/email-templates";
import { env } from "@/lib/env";

/**
 * Gửi email thông báo theo sự kiện của đơn. Gọi SAU khi transaction đã commit.
 * Mọi lỗi đều được nuốt (đã ghi log trong sendEmail) để không ảnh hưởng luồng chính.
 */

async function bookingData(bookingId: string): Promise<(BookingEmailData & { email: string }) | null> {
  const [row] = await db
    .select({
      code: bookings.code,
      contactName: bookings.contactName,
      email: bookings.contactEmail,
      travelers: bookings.travelers,
      total: bookings.total,
      startDate: tourDepartures.startDate,
      endDate: tourDepartures.endDate,
      tourTitle: tours.title,
    })
    .from(bookings)
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
    .where(eq(bookings.id, bookingId));
  return row ? { ...row, appUrl: env().APP_URL } : null;
}

async function safe(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error("[notify]", e);
  }
}

export function notifyBookingPaid(bookingId: string) {
  return safe(async () => {
    const b = await bookingData(bookingId);
    const [t] = await db.select().from(tickets).where(eq(tickets.bookingId, bookingId));
    if (!b || !t) return;
    await sendEmail({ to: b.email, ...bookingPaidEmail({ ...b, ticketCode: t.code }) });
  });
}

export function notifyRefundRequested(refundId: string) {
  return safe(async () => {
    const [r] = await db.select().from(refunds).where(eq(refunds.id, refundId));
    const b = r && (await bookingData(r.bookingId));
    if (!r || !b) return;
    await sendEmail({ to: b.email, ...refundRequestedEmail({ ...b, refundAmount: r.amount, reason: r.reason }) });
  });
}

export function notifyRefundCompleted(refundId: string) {
  return safe(async () => {
    const [r] = await db.select().from(refunds).where(eq(refunds.id, refundId));
    const b = r && (await bookingData(r.bookingId));
    if (!r || !b) return;
    await sendEmail({ to: b.email, ...refundCompletedEmail({ ...b, refundAmount: r.amount }) });
  });
}

export function notifyDepartureCancelled(bookingId: string, reason: string, paid: boolean, refundAmount: number) {
  return safe(async () => {
    const b = await bookingData(bookingId);
    if (!b) return;
    await sendEmail({ to: b.email, ...departureCancelledEmail({ ...b, reason, paid, refundAmount }) });
  });
}
