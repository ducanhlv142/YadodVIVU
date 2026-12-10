import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, db } from "@/db";
import { bookings, destinations, payments, refunds, tickets, tourDepartures, tours, users, vouchers } from "@/db/schema";
import { MockGateway } from "@/lib/payments/mock";
import { cancelBooking, completeRefund, createBooking, expireStaleBookings } from "@/server/bookings";
import { processNotification, startPayment } from "@/server/payments";

/** Test tích hợp với Postgres thật: giữ chỗ, voucher, callback thanh toán, hết hạn, hoàn tiền. */

const mock = new MockGateway(process.env.AUTH_SECRET!, process.env.APP_URL!);
const contact = { contactName: "Nguyễn Văn A", contactPhone: "0905123456", contactEmail: "a@example.com" };

function isoDate(daysFromNow: number) {
  return new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);
}

async function fixture(opts: { capacity?: number; price?: number; startInDays?: number } = {}) {
  const [user] = await db.insert(users).values({ emailVerifiedAt: new Date(), email: `u${Math.random()}@t.vn`, name: "Test" }).returning();
  const [user2] = await db.insert(users).values({ emailVerifiedAt: new Date(), email: `v${Math.random()}@t.vn`, name: "Test 2" }).returning();
  const [dest] = await db.insert(destinations).values({ slug: `d${Math.random()}`, name: "Đà Nẵng" }).returning();
  const [tour] = await db
    .insert(tours)
    .values({
      slug: `t${Math.random()}`,
      title: "Tour test",
      summary: "s",
      description: "d",
      category: "beach",
      destinationId: dest.id,
      durationDays: 3,
      coverImage: "x",
      isPublished: true,
    })
    .returning();
  const start = opts.startInDays ?? 30;
  const [dep] = await db
    .insert(tourDepartures)
    .values({
      tourId: tour.id,
      startDate: isoDate(start),
      endDate: isoDate(start + 2),
      pricePerPerson: opts.price ?? 1_000_000,
      capacity: opts.capacity ?? 10,
    })
    .returning();
  return { user, user2, tour, dep };
}

async function seats(depId: string) {
  const [d] = await db.select().from(tourDepartures).where(eq(tourDepartures.id, depId));
  return d.seatsHeld;
}

/** Giả lập: khách bấm thanh toán → cổng mock gọi callback. */
async function payWithMock(userId: string, code: string, opts: { outcome?: "success" | "failed"; amount?: number; txnId?: string } = {}) {
  const { payment } = await startPayment({ userId, bookingCode: code, provider: "mock", clientIp: "127.0.0.1" });
  const body = mock.sign({
    ref: payment.ref,
    outcome: opts.outcome ?? "success",
    amount: opts.amount ?? payment.amount,
    txnId: opts.txnId ?? `T-${payment.ref}`,
  });
  const res = await processNotification("mock", { query: new URLSearchParams(), headers: new Headers(), body });
  return { payment, body, res };
}

beforeEach(async () => {
  await db.execute(sql`TRUNCATE rate_limits, email_logs, password_reset_tokens, audit_logs, refunds, tickets, payments, voucher_redemptions, booking_travelers,
    bookings, reviews, wishlists, tour_departures, tour_itinerary_days, tour_images, tours, hotels, destinations,
    vouchers, users RESTART IDENTITY CASCADE`);
});

afterAll(closeDb);

describe("đặt chỗ", () => {
  it("giữ chỗ và tính giá ở server", async () => {
    const { user, dep } = await fixture();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 3, ...contact });
    expect(b.status).toBe("PENDING_PAYMENT");
    expect(b.total).toBe(2_850_000); // 3tr - 5% nhóm
    expect(await seats(dep.id)).toBe(3);
  });

  it("không cho đặt quá số chỗ", async () => {
    const { user, dep } = await fixture({ capacity: 2 });
    await expect(createBooking(user.id, { departureId: dep.id, travelers: 3, ...contact })).rejects.toThrow(/Chỉ còn 2 chỗ/);
    expect(await seats(dep.id)).toBe(0);
  });

  it("2 người tranh chỗ cuối cùng lúc → chỉ 1 người được", async () => {
    const { user, user2, dep } = await fixture({ capacity: 1 });
    const results = await Promise.allSettled([
      createBooking(user.id, { departureId: dep.id, travelers: 1, ...contact }),
      createBooking(user2.id, { departureId: dep.id, travelers: 1, ...contact }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await seats(dep.id)).toBe(1);
  });

  it("không cho đặt ngày khởi hành đã qua", async () => {
    const { user, dep } = await fixture({ startInDays: -1 });
    await expect(createBooking(user.id, { departureId: dep.id, travelers: 1, ...contact })).rejects.toThrow(/không còn nhận/);
  });

  it("voucher hết lượt thì không dùng được nữa", async () => {
    const { user, dep } = await fixture();
    const now = new Date();
    await db.insert(vouchers).values({
      code: "ONCE",
      amountOff: 100_000,
      startsAt: new Date(now.getTime() - 1000),
      endsAt: new Date(now.getTime() + 86_400_000),
      usageLimit: 1,
    });
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 1, voucherCode: "once", ...contact });
    expect(b.voucherDiscount).toBe(100_000);
    await expect(createBooking(user.id, { departureId: dep.id, travelers: 1, voucherCode: "ONCE", ...contact })).rejects.toThrow(/hết lượt/);
    // đơn lỗi không được giữ chỗ
    expect(await seats(dep.id)).toBe(1);
  });
});

describe("thanh toán", () => {
  it("callback thành công → đơn PAID + xuất vé", async () => {
    const { user, dep } = await fixture();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 2, ...contact });
    const { res } = await payWithMock(user.id, b.code);
    expect(res.outcome).toBe("confirmed");
    const [after] = await db.select().from(bookings).where(eq(bookings.id, b.id));
    expect(after.status).toBe("PAID");
    expect(await db.select().from(tickets).where(eq(tickets.bookingId, b.id))).toHaveLength(1);
  });

  it("callback gửi lại nhiều lần chỉ xử lý 1 lần (idempotent)", async () => {
    const { user, dep } = await fixture();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 1, ...contact });
    const { body } = await payWithMock(user.id, b.code);
    const again = await Promise.all(
      [1, 2, 3].map(() => processNotification("mock", { query: new URLSearchParams(), headers: new Headers(), body })),
    );
    expect(again.every((r) => r.outcome === "already_processed")).toBe(true);
    expect(await db.select().from(refunds)).toHaveLength(0);
    expect(await db.select().from(tickets)).toHaveLength(1);
  });

  it("sai số tiền → không xác nhận đơn", async () => {
    const { user, dep } = await fixture();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 1, ...contact });
    const { res } = await payWithMock(user.id, b.code, { amount: 1_000 });
    expect(res.outcome).toBe("amount_mismatch");
    const [after] = await db.select().from(bookings).where(eq(bookings.id, b.id));
    expect(after.status).toBe("PENDING_PAYMENT");
  });

  it("không thanh toán được đơn của người khác", async () => {
    const { user, user2, dep } = await fixture();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 1, ...contact });
    await expect(startPayment({ userId: user2.id, bookingCode: b.code, provider: "mock", clientIp: "1" })).rejects.toThrow(/Không tìm thấy/);
  });

  it("cổng không bật thì không dùng được", async () => {
    const { user, dep } = await fixture();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 1, ...contact });
    await expect(startPayment({ userId: user.id, bookingCode: b.code, provider: "vnpay", clientIp: "1" })).rejects.toThrow(/chưa được bật/);
  });
});

describe("hết hạn & hoàn tiền", () => {
  it("cron huỷ đơn quá hạn, nhả chỗ", async () => {
    const { user, dep } = await fixture();
    await createBooking(user.id, { departureId: dep.id, travelers: 4, ...contact });
    expect(await expireStaleBookings(new Date(Date.now() + 16 * 60_000))).toBe(1);
    expect(await seats(dep.id)).toBe(0);
  });

  it("tiền về sau khi hết hạn: còn chỗ → vẫn xác nhận", async () => {
    const { user, dep } = await fixture();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 2, ...contact });
    const { payment } = await startPayment({ userId: user.id, bookingCode: b.code, provider: "mock", clientIp: "1" });
    await expireStaleBookings(new Date(Date.now() + 16 * 60_000));
    const body = mock.sign({ ref: payment.ref, outcome: "success", amount: payment.amount, txnId: "LATE1" });
    const res = await processNotification("mock", { query: new URLSearchParams(), headers: new Headers(), body });
    expect(res.outcome).toBe("confirmed");
    expect(await seats(dep.id)).toBe(2);
  });

  it("tiền về sau khi hết hạn và đã hết chỗ → tạo yêu cầu hoàn tiền", async () => {
    const { user, user2, dep } = await fixture({ capacity: 2 });
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 2, ...contact });
    const { payment } = await startPayment({ userId: user.id, bookingCode: b.code, provider: "mock", clientIp: "1" });
    await expireStaleBookings(new Date(Date.now() + 16 * 60_000));
    await createBooking(user2.id, { departureId: dep.id, travelers: 2, ...contact }); // người khác lấy hết chỗ
    const body = mock.sign({ ref: payment.ref, outcome: "success", amount: payment.amount, txnId: "LATE2" });
    const res = await processNotification("mock", { query: new URLSearchParams(), headers: new Headers(), body });
    expect(res.outcome).toBe("refund_required");
    expect(await seats(dep.id)).toBe(2); // không bị bán vượt
    expect(await db.select().from(refunds)).toHaveLength(1);
  });

  it("khách huỷ đơn đã trả (>7 ngày) → hoàn 100%, admin duyệt xong mới nhả chỗ", async () => {
    const { user, dep } = await fixture({ startInDays: 30 });
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 2, ...contact });
    await payWithMock(user.id, b.code);
    const r = await cancelBooking(user.id, b.code);
    expect(r).toMatchObject({ status: "REFUND_REQUESTED", percent: 100 });
    expect(await seats(dep.id)).toBe(2);
    const [refund] = await db.select().from(refunds);
    expect(refund.amount).toBe(b.total);
    await completeRefund(user.id, refund.id);
    expect(await seats(dep.id)).toBe(0);
    const [p] = await db.select().from(payments).where(eq(payments.bookingId, b.id));
    expect(p.status).toBe("refunded");
  });

  it("huỷ đơn chưa trả → nhả chỗ và trả lượt voucher", async () => {
    const { user, dep } = await fixture();
    const now = new Date();
    const [v] = await db
      .insert(vouchers)
      .values({ code: "V1", percentOff: 10, startsAt: new Date(now.getTime() - 1000), endsAt: new Date(now.getTime() + 86_400_000), usageLimit: 1 })
      .returning();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 1, voucherCode: "V1", ...contact });
    await cancelBooking(user.id, b.code);
    expect(await seats(dep.id)).toBe(0);
    const [after] = await db.select().from(vouchers).where(eq(vouchers.id, v.id));
    expect(after.usedCount).toBe(0);
  });
});
