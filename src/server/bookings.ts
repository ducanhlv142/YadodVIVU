import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db";
import {
  auditLogs,
  bookings,
  bookingTravelers,
  payments,
  refunds,
  tickets,
  tourDepartures,
  tours,
  users,
  voucherRedemptions,
  vouchers,
  type Booking,
} from "@/db/schema";
import { newBookingCode, newTicketCode } from "@/lib/codes";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { REFUND_TIERS, refundPercent } from "@/lib/policy";
import { computePrice } from "@/lib/pricing";
import { notifyDepartureCancelled, notifyRefundCompleted, notifyRefundRequested } from "./notifications";

export const MAX_TRAVELERS_PER_BOOKING = 20;

export const createBookingSchema = z.object({
  departureId: z.string().uuid(),
  travelers: z.coerce.number().int().min(1).max(MAX_TRAVELERS_PER_BOOKING),
  contactName: z.string().trim().min(2, "Nhập họ tên").max(100),
  contactPhone: z
    .string()
    .trim()
    .regex(/^(\+84|0)\d{9,10}$/, "Số điện thoại không hợp lệ"),
  contactEmail: z.string().trim().email("Email không hợp lệ"),
  pickupAddress: z.string().trim().max(200).optional().or(z.literal("")),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  voucherCode: z.string().trim().max(32).optional().or(z.literal("")),
});
export type CreateBookingInput = z.input<typeof createBookingSchema>;

/** Lấy & kiểm tra voucher, đồng thời giữ 1 lượt dùng (atomic, chống vượt usageLimit). */
async function reserveVoucher(tx: Tx, code: string, now: Date) {
  const [v] = await tx.select().from(vouchers).where(eq(vouchers.code, code.toUpperCase()));
  if (!v || !v.isActive || v.startsAt > now || v.endsAt < now) {
    throw new AppError("VOUCHER_INVALID", "Mã giảm giá không hợp lệ hoặc đã hết hạn");
  }
  const [reserved] = await tx
    .update(vouchers)
    .set({ usedCount: sql`${vouchers.usedCount} + 1` })
    .where(
      and(
        eq(vouchers.id, v.id),
        sql`(${vouchers.usageLimit} IS NULL OR ${vouchers.usedCount} < ${vouchers.usageLimit})`,
      ),
    )
    .returning();
  if (!reserved) throw new AppError("VOUCHER_INVALID", "Mã giảm giá đã hết lượt sử dụng");
  return reserved;
}

/**
 * Tạo đơn + giữ chỗ trong 1 transaction.
 * Giữ chỗ bằng một câu UPDATE có điều kiện → 2 người tranh chỗ cuối thì chỉ 1 người thắng.
 */
export async function createBooking(userId: string, raw: CreateBookingInput, now = new Date()): Promise<Booking> {
  const input = createBookingSchema.parse(raw);
  const holdMinutes = env().BOOKING_HOLD_MINUTES;
  const [owner] = await db.select({ verified: users.emailVerifiedAt }).from(users).where(eq(users.id, userId));
  if (!owner?.verified) throw new AppError("EMAIL_UNVERIFIED", "Vui lòng xác minh email trước khi đặt tour");
  // Nhả các chỗ đang bị giữ quá hạn trước, không phải chờ cron (Vercel Hobby chỉ cho cron 1 lần/ngày)
  await expireStaleBookings(now);

  return db.transaction(async (tx) => {
    const [held] = await tx
      .update(tourDepartures)
      .set({ seatsHeld: sql`${tourDepartures.seatsHeld} + ${input.travelers}` })
      .where(
        and(
          eq(tourDepartures.id, input.departureId),
          eq(tourDepartures.status, "open"),
          sql`${tourDepartures.startDate} > (${now.toISOString()}::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`,
          sql`${tourDepartures.seatsHeld} + ${input.travelers} <= ${tourDepartures.capacity}`,
          sql`EXISTS (SELECT 1 FROM ${tours} WHERE ${tours.id} = ${tourDepartures.tourId}
                      AND ${tours.isPublished} AND ${tours.deletedAt} IS NULL)`,
        ),
      )
      .returning();

    if (!held) {
      const [dep] = await tx.select().from(tourDepartures).where(eq(tourDepartures.id, input.departureId));
      if (dep && dep.status === "open" && dep.capacity - dep.seatsHeld < input.travelers) {
        const left = Math.max(0, dep.capacity - dep.seatsHeld);
        throw new AppError("SOLD_OUT", left ? `Chỉ còn ${left} chỗ cho ngày khởi hành này` : "Ngày khởi hành này đã hết chỗ");
      }
      throw new AppError("DEPARTURE_UNAVAILABLE", "Ngày khởi hành không còn nhận đặt");
    }

    const voucher = input.voucherCode ? await reserveVoucher(tx, input.voucherCode, now) : null;
    const price = computePrice({ unitPrice: held.pricePerPerson, travelers: input.travelers, voucher });

    const [booking] = await tx
      .insert(bookings)
      .values({
        code: newBookingCode(env().SEPAY_PAYMENT_PREFIX),
        userId,
        departureId: held.id,
        travelers: input.travelers,
        unitPrice: price.unitPrice,
        subtotal: price.subtotal,
        groupDiscount: price.groupDiscount,
        voucherDiscount: price.voucherDiscount,
        total: price.total,
        voucherId: voucher?.id,
        contactName: input.contactName,
        contactPhone: input.contactPhone,
        contactEmail: input.contactEmail,
        pickupAddress: input.pickupAddress || null,
        note: input.note || null,
        expiresAt: new Date(now.getTime() + holdMinutes * 60_000),
      })
      .returning();

    await tx.insert(bookingTravelers).values(
      Array.from({ length: input.travelers }, (_, i) => ({
        bookingId: booking.id,
        fullName: i === 0 ? input.contactName : `Khách ${i + 1}`,
      })),
    );
    if (voucher) {
      await tx.insert(voucherRedemptions).values({ voucherId: voucher.id, bookingId: booking.id, userId });
    }
    return booking;
  });
}

/** Trả chỗ và lượt voucher về kho. Gọi khi đơn hết hạn / huỷ / hoàn tiền xong. */
async function releaseHold(tx: Tx, b: Booking) {
  await tx
    .update(tourDepartures)
    .set({ seatsHeld: sql`${tourDepartures.seatsHeld} - ${b.travelers}` })
    .where(eq(tourDepartures.id, b.departureId));
  if (b.voucherId) {
    const deleted = await tx.delete(voucherRedemptions).where(eq(voucherRedemptions.bookingId, b.id)).returning();
    if (deleted.length) {
      await tx
        .update(vouchers)
        .set({ usedCount: sql`GREATEST(${vouchers.usedCount} - 1, 0)` })
        .where(eq(vouchers.id, b.voucherId));
    }
  }
}

/** Giữ lại chỗ cho một đơn đã bị nhả (dùng khi tiền về muộn). */
async function reholdSeats(tx: Tx, b: Booking): Promise<boolean> {
  const [ok] = await tx
    .update(tourDepartures)
    .set({ seatsHeld: sql`${tourDepartures.seatsHeld} + ${b.travelers}` })
    .where(
      and(
        eq(tourDepartures.id, b.departureId),
        sql`${tourDepartures.seatsHeld} + ${b.travelers} <= ${tourDepartures.capacity}`,
      ),
    )
    .returning({ id: tourDepartures.id });
  return Boolean(ok);
}

export async function issueTicket(tx: Tx, bookingId: string) {
  await tx.insert(tickets).values({ bookingId, code: newTicketCode() }).onConflictDoNothing();
}

/** Cron: huỷ các đơn quá hạn giữ chỗ. SKIP LOCKED để chạy song song an toàn. */
export async function expireStaleBookings(now = new Date()): Promise<number> {
  return db.transaction(async (tx) => {
    const stale = await tx
      .select()
      .from(bookings)
      .where(and(eq(bookings.status, "PENDING_PAYMENT"), lt(bookings.expiresAt, now)))
      .for("update", { skipLocked: true });

    for (const b of stale) {
      await tx.update(bookings).set({ status: "EXPIRED", cancelledAt: now }).where(eq(bookings.id, b.id));
      await tx
        .update(payments)
        .set({ status: "expired" })
        .where(and(eq(payments.bookingId, b.id), eq(payments.status, "pending")));
      await releaseHold(tx, b);
    }
    return stale.length;
  });
}

/** Phần trăm được hoàn theo số ngày trước khởi hành. */
export { refundPercent };

function daysUntil(startDate: string, now: Date) {
  const start = new Date(`${startDate}T00:00:00+07:00`).getTime();
  return Math.floor((start - now.getTime()) / 86_400_000);
}

/**
 * Khách huỷ đơn.
 * - Chưa trả tiền: huỷ ngay, nhả chỗ.
 * - Đã trả: tạo yêu cầu hoàn tiền theo chính sách, admin duyệt.
 */
export async function cancelBooking(userId: string, code: string, now = new Date()) {
  const result = await db.transaction(async (tx) => {
    const [b] = await tx
      .select()
      .from(bookings)
      .where(and(eq(bookings.code, code), eq(bookings.userId, userId)))
      .for("update");
    if (!b) throw new AppError("NOT_FOUND", "Không tìm thấy đơn");

    if (b.status === "PENDING_PAYMENT") {
      await tx.update(bookings).set({ status: "CANCELLED", cancelledAt: now }).where(eq(bookings.id, b.id));
      await tx
        .update(payments)
        .set({ status: "expired" })
        .where(and(eq(payments.bookingId, b.id), eq(payments.status, "pending")));
      await releaseHold(tx, b);
      return { status: "CANCELLED" as const };
    }

    if (b.status === "PAID") {
      const [dep] = await tx.select().from(tourDepartures).where(eq(tourDepartures.id, b.departureId));
      const percent = refundPercent(daysUntil(dep.startDate, now));
      if (percent === 0) {
        const last = REFUND_TIERS[REFUND_TIERS.length - 1].minDaysBefore;
        throw new AppError("BOOKING_NOT_PAYABLE", `Đã quá hạn huỷ tour (dưới ${last} ngày trước khởi hành)`);
      }
      const [paid] = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.bookingId, b.id), eq(payments.status, "succeeded")))
        .orderBy(desc(payments.paidAt))
        .limit(1);
      if (!paid) throw new AppError("NOT_FOUND", "Không tìm thấy giao dịch thanh toán");
      await tx.update(bookings).set({ status: "REFUND_REQUESTED" }).where(eq(bookings.id, b.id));
      const [refund] = await tx
        .insert(refunds)
        .values({
          bookingId: b.id,
          paymentId: paid.id,
          amount: Math.floor((paid.amount * percent) / 100),
          reason: `Khách huỷ, hoàn ${percent}% theo chính sách`,
        })
        .returning({ id: refunds.id });
      return { status: "REFUND_REQUESTED" as const, percent, refundId: refund.id };
    }

    throw new AppError("BOOKING_NOT_PAYABLE", "Đơn ở trạng thái này không thể huỷ");
  });
  if (result.status === "REFUND_REQUESTED") await notifyRefundRequested(result.refundId);
  return result;
}

/** Admin xác nhận đã hoàn tiền (chuyển khoản tay / qua cổng) → nhả chỗ. */
export async function completeRefund(adminId: string, refundId: string, now = new Date()) {
  await db.transaction(async (tx) => {
    const [r] = await tx.select().from(refunds).where(eq(refunds.id, refundId)).for("update");
    if (!r || r.status === "completed" || r.status === "rejected") {
      throw new AppError("NOT_FOUND", "Yêu cầu hoàn tiền không hợp lệ");
    }
    await tx
      .update(refunds)
      .set({ status: "completed", processedBy: adminId, processedAt: now })
      .where(eq(refunds.id, r.id));
    await tx.update(payments).set({ status: "refunded" }).where(eq(payments.id, r.paymentId));
    const [b] = await tx.select().from(bookings).where(eq(bookings.id, r.bookingId)).for("update");
    // Chỉ nhả chỗ nếu đơn đang thực sự giữ chỗ (không phải đơn đã hết hạn rồi trả muộn)
    if (b.status === "REFUND_REQUESTED") {
      const holdsSeats = b.paidAt !== null && b.cancelledAt === null;
      await tx.update(bookings).set({ status: "REFUNDED", cancelledAt: now }).where(eq(bookings.id, b.id));
      if (holdsSeats) await releaseHold(tx, b);
    }
  });
  await notifyRefundCompleted(refundId);
}

export { reholdSeats };

/**
 * Admin huỷ cả một ngày khởi hành (bão, không đủ khách...).
 * - Đơn chờ thanh toán → huỷ, trả chỗ + lượt voucher
 * - Đơn đã thanh toán → yêu cầu hoàn 100% (admin chuyển tiền rồi bấm "Đã hoàn tiền xong" như bình thường)
 * - Mọi khách bị ảnh hưởng nhận email
 */
export async function cancelDeparture(adminId: string, departureId: string, rawReason: string, now = new Date()) {
  const reason = rawReason.trim();
  if (reason.length < 5) throw new AppError("VALIDATION", "Nhập lý do huỷ (tối thiểu 5 ký tự) — khách sẽ thấy lý do này");

  const affected = await db.transaction(async (tx) => {
    const [dep] = await tx.select().from(tourDepartures).where(eq(tourDepartures.id, departureId)).for("update");
    if (!dep) throw new AppError("NOT_FOUND", "Không tìm thấy lịch khởi hành");
    if (dep.status === "cancelled") throw new AppError("VALIDATION", "Lịch này đã bị huỷ trước đó");
    await tx.update(tourDepartures).set({ status: "cancelled" }).where(eq(tourDepartures.id, departureId));

    const list = await tx
      .select()
      .from(bookings)
      .where(and(eq(bookings.departureId, departureId), inArray(bookings.status, ["PENDING_PAYMENT", "PAID"])))
      .for("update");

    const out: { bookingId: string; paid: boolean; refundAmount: number }[] = [];
    for (const b of list) {
      if (b.status === "PENDING_PAYMENT") {
        await tx.update(bookings).set({ status: "CANCELLED", cancelledAt: now }).where(eq(bookings.id, b.id));
        await tx.update(payments).set({ status: "expired" }).where(and(eq(payments.bookingId, b.id), eq(payments.status, "pending")));
        await releaseHold(tx, b);
        out.push({ bookingId: b.id, paid: false, refundAmount: 0 });
      } else {
        const paid = await tx
          .select()
          .from(payments)
          .where(and(eq(payments.bookingId, b.id), eq(payments.status, "succeeded")));
        await tx.update(bookings).set({ status: "REFUND_REQUESTED" }).where(eq(bookings.id, b.id));
        let total = 0;
        for (const p of paid) {
          await tx.insert(refunds).values({ bookingId: b.id, paymentId: p.id, amount: p.amount, reason: `Huỷ lịch khởi hành: ${reason}` });
          total += p.amount;
        }
        out.push({ bookingId: b.id, paid: true, refundAmount: total });
      }
    }
    await tx.insert(auditLogs).values({
      actorId: adminId,
      action: "departure.cancel",
      entity: "departure",
      entityId: departureId,
      data: { reason, bookings: out.length, paid: out.filter((o) => o.paid).length },
    });
    return out;
  });

  for (const a of affected) await notifyDepartureCancelled(a.bookingId, reason, a.paid, a.refundAmount);
  return { cancelled: affected.filter((a) => !a.paid).length, refundRequested: affected.filter((a) => a.paid).length };
}
