import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, bookings, payments, refunds, type Booking, type Payment } from "@/db/schema";
import { newPaymentRef } from "@/lib/codes";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  getGateway,
  paymentMode,
  type CreatePaymentResult,
  type NotificationInput,
  type ProviderId,
  type VerifiedNotification,
} from "@/lib/payments";
import { issueTicket, reholdSeats } from "./bookings";
import { notifyBookingPaid, notifyRefundRequested } from "./notifications";

/** Khách bấm "Thanh toán" → tạo 1 bản ghi payment + link/QR từ cổng. */
export async function startPayment(opts: {
  userId: string;
  bookingCode: string;
  provider: string;
  clientIp: string;
  now?: Date;
}): Promise<{ payment: Payment; result: CreatePaymentResult }> {
  const now = opts.now ?? new Date();
  const gateway = getGateway(opts.provider);

  const [b] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.code, opts.bookingCode), eq(bookings.userId, opts.userId)));
  if (!b) throw new AppError("NOT_FOUND", "Không tìm thấy đơn");
  if (b.status !== "PENDING_PAYMENT" || b.expiresAt <= now) {
    throw new AppError("BOOKING_NOT_PAYABLE", "Đơn đã hết hạn giữ chỗ hoặc không còn chờ thanh toán");
  }

  const [payment] = await db
    .insert(payments)
    .values({
      ref: newPaymentRef(),
      bookingId: b.id,
      provider: gateway.id,
      mode: paymentMode(),
      amount: b.total,
    })
    .returning();

  const result = await gateway.createPayment({
    ref: payment.ref,
    amount: payment.amount,
    bookingCode: b.code,
    description: `Thanh toan don ${b.code}`,
    returnUrl: `${env().APP_URL}/api/payments/${gateway.id}/return`,
    clientIp: opts.clientIp,
    expiresAt: b.expiresAt,
  });
  return { payment, result };
}

export type NotificationOutcome =
  | "confirmed" // đơn chuyển sang PAID
  | "already_processed" // callback lặp lại — bỏ qua
  | "failed" // cổng báo giao dịch thất bại
  | "amount_mismatch"
  | "not_found"
  | "refund_required"; // tiền về nhưng không giao được chỗ (đơn hết hạn & hết chỗ / trả trùng)

/** Xác thực + áp dụng callback. Dùng chung cho mọi cổng. */
export async function processNotification(provider: ProviderId, input: NotificationInput) {
  const gateway = getGateway(provider);
  const n = await gateway.verifyNotification(input); // ném lỗi nếu sai chữ ký
  const result = await applyVerifiedNotification(provider, n);
  // Gửi email sau khi transaction đã commit — lỗi gửi mail không ảnh hưởng thanh toán
  if (result.outcome === "confirmed" && result.bookingId) await notifyBookingPaid(result.bookingId);
  if (result.outcome === "refund_required" && result.refundId) await notifyRefundRequested(result.refundId);
  return result;
}

/**
 * Trái tim của luồng thanh toán. Đảm bảo:
 * - Idempotent: cổng gọi lại bao nhiêu lần cũng chỉ xử lý 1 lần
 * - Số tiền phải khớp với số tiền server đã tính
 * - Tiền về muộn (đơn đã hết hạn) vẫn được xử lý đúng: giữ lại chỗ nếu còn, không thì tạo yêu cầu hoàn tiền
 */
export async function applyVerifiedNotification(
  provider: ProviderId,
  n: VerifiedNotification,
  now = new Date(),
): Promise<{ outcome: NotificationOutcome; bookingCode?: string; bookingId?: string; refundId?: string }> {
  return db.transaction(async (tx) => {
    // 1. Tìm payment + booking, khoá dòng → các callback cùng đơn được xử lý tuần tự
    let payment: Payment | undefined;
    let booking: Booking | undefined;

    if (n.match.by === "ref") {
      [payment] = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.ref, n.match.value), eq(payments.provider, provider)))
        .for("update");
      if (payment) [booking] = await tx.select().from(bookings).where(eq(bookings.id, payment.bookingId)).for("update");
    } else {
      [booking] = await tx.select().from(bookings).where(eq(bookings.code, n.match.value)).for("update");
      if (booking) {
        [payment] = await tx
          .select()
          .from(payments)
          .where(and(eq(payments.bookingId, booking.id), eq(payments.provider, provider), eq(payments.status, "pending")))
          .orderBy(desc(payments.createdAt))
          .limit(1)
          .for("update");
      }
    }

    // 2. Callback trùng: cùng mã giao dịch của cổng đã được ghi nhận rồi.
    //    Kiểm tra SAU khi khoá để 2 callback đến cùng lúc không lọt qua cả hai.
    const [dup] = await tx
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.provider, provider), eq(payments.providerTxnId, n.providerTxnId)));
    if (dup) return { outcome: "already_processed" as const, bookingCode: booking?.code };

    // Khách chuyển khoản mà không bấm "Thanh toán" trên web → vẫn ghi nhận
    if (!payment && booking && n.match.by === "bookingCode") {
      [payment] = await tx
        .insert(payments)
        .values({ ref: newPaymentRef(), bookingId: booking.id, provider, mode: paymentMode(), amount: booking.total })
        .returning();
    }

    if (!payment || !booking) {
      await tx.insert(auditLogs).values({ action: "payment.unmatched", entity: "payment", data: n.raw as object });
      return { outcome: "not_found" as const };
    }

    // 3. Cổng báo thất bại (không được ghi đè một payment đã thành công)
    if (!n.success) {
      if (payment.status === "succeeded" || payment.status === "refunded") {
        return { outcome: "already_processed" as const, bookingCode: booking.code };
      }
      await tx
        .update(payments)
        .set({ status: "failed", providerTxnId: n.providerTxnId, rawPayload: n.raw })
        .where(eq(payments.id, payment.id));
      return { outcome: "failed" as const, bookingCode: booking.code };
    }

    // 4. Số tiền phải khớp chính xác
    if (n.amount !== payment.amount) {
      await tx.insert(auditLogs).values({
        action: "payment.amount_mismatch",
        entity: "payment",
        entityId: payment.id,
        data: { expected: payment.amount, received: n.amount, raw: n.raw } as object,
      });
      return { outcome: "amount_mismatch" as const, bookingCode: booking.code };
    }

    if (payment.status === "succeeded" || payment.status === "refunded") {
      // Ref này đã được trả bằng giao dịch khác → ghi nhận thành payment riêng để hoàn
      [payment] = await tx
        .insert(payments)
        .values({
          ref: newPaymentRef(),
          bookingId: booking.id,
          provider,
          mode: paymentMode(),
          amount: n.amount,
          status: "succeeded",
          providerTxnId: n.providerTxnId,
          rawPayload: n.raw,
          paidAt: now,
        })
        .returning();
    } else {
      await tx
        .update(payments)
        .set({ status: "succeeded", providerTxnId: n.providerTxnId, rawPayload: n.raw, paidAt: now })
        .where(eq(payments.id, payment.id));
    }

    // 5. Chuyển trạng thái đơn
    if (booking.status === "PENDING_PAYMENT") {
      await tx.update(bookings).set({ status: "PAID", paidAt: now }).where(eq(bookings.id, booking.id));
      await issueTicket(tx, booking.id);
      return { outcome: "confirmed" as const, bookingCode: booking.code, bookingId: booking.id };
    }

    if ((booking.status === "EXPIRED" || booking.status === "CANCELLED") && (await reholdSeats(tx, booking))) {
      await tx
        .update(bookings)
        .set({ status: "PAID", paidAt: now, cancelledAt: null })
        .where(eq(bookings.id, booking.id));
      await issueTicket(tx, booking.id);
      return { outcome: "confirmed" as const, bookingCode: booking.code, bookingId: booking.id };
    }

    // Hết chỗ sau khi hết hạn, hoặc khách trả 2 lần → phải hoàn
    if (booking.status === "EXPIRED" || booking.status === "CANCELLED") {
      await tx.update(bookings).set({ status: "REFUND_REQUESTED" }).where(eq(bookings.id, booking.id));
    }
    const [refund] = await tx.insert(refunds).values({
      bookingId: booking.id,
      paymentId: payment.id,
      amount: payment.amount,
      reason:
        booking.status === "PAID"
          ? "Thanh toán trùng cho đơn đã thanh toán"
          : "Tiền về sau khi đơn hết hạn và tour đã hết chỗ",
    }).returning({ id: refunds.id });
    return { outcome: "refund_required" as const, bookingCode: booking.code, refundId: refund.id };
  });
}
