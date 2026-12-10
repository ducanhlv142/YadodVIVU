import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, db } from "@/db";
import { bookings, destinations, emailLogs, tourDepartures, tours, users } from "@/db/schema";
import { MockGateway } from "@/lib/payments/mock";
import { csvCell, monthlyRevenue, toCsv, topTours } from "@/server/analytics";
import { cancelBooking, completeRefund, createBooking } from "@/server/bookings";
import { processNotification, startPayment } from "@/server/payments";
import { getTourBySlug, listTours } from "@/server/queries";
import { autoCompleteBookings, createReview, listTourReviews, publicName, setReviewHidden } from "@/server/reviews";
import { listWishlistTours, toggleWishlist, wishlistIds } from "@/server/wishlist";

const contact = { contactName: "Trần Thị Bình", contactPhone: "0905123456", contactEmail: "binh@example.com" };
const mock = new MockGateway(process.env.AUTH_SECRET!, process.env.APP_URL!);
const day = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86_400_000).toISOString().slice(0, 10);

let u: typeof users.$inferSelect;
let tour: typeof tours.$inferSelect;

async function departure(startInDays: number, capacity = 10) {
  const [d] = await db
    .insert(tourDepartures)
    .values({ tourId: tour.id, startDate: day(startInDays), endDate: day(startInDays + 1), pricePerPerson: 1_000_000, capacity })
    .returning();
  return d;
}

async function pay(code: string) {
  const { payment } = await startPayment({ userId: u.id, bookingCode: code, provider: "mock", clientIp: "1" });
  await processNotification("mock", {
    query: new URLSearchParams(),
    headers: new Headers(),
    body: mock.sign({ ref: payment.ref, outcome: "success", amount: payment.amount, txnId: `T-${payment.ref}` }),
  });
}

/** Tạo đơn đã đi xong: đặt + trả khi tour còn ở tương lai, rồi lùi ngày tour về quá khứ. */
async function completedBooking() {
  const dep = await departure(10);
  const b = await createBooking(u.id, { departureId: dep.id, travelers: 2, ...contact });
  await pay(b.code);
  await db.update(tourDepartures).set({ startDate: day(-3), endDate: day(-2) }).where(eq(tourDepartures.id, dep.id));
  await autoCompleteBookings();
  return b;
}

beforeEach(async () => {
  await db.execute(sql`TRUNCATE rate_limits, email_logs, password_reset_tokens, audit_logs, refunds, tickets, payments, voucher_redemptions,
    booking_travelers, bookings, reviews, wishlists, tour_departures, tour_itinerary_days, tour_images, tours, hotels,
    destinations, vouchers, users RESTART IDENTITY CASCADE`);
  [u] = await db.insert(users).values({ emailVerifiedAt: new Date(), email: "binh@example.com", name: "Trần Thị Bình" }).returning();
  const [d] = await db.insert(destinations).values({ slug: "hl", name: "Hạ Long" }).returning();
  [tour] = await db
    .insert(tours)
    .values({ slug: "ha-long", title: "Hạ Long 2N1Đ", summary: "s", description: "d", category: "beach", destinationId: d.id, durationDays: 2, coverImage: "x", isPublished: true })
    .returning();
});
afterAll(closeDb);

describe("đánh giá", () => {
  it("tour kết thúc → cron chuyển đơn sang COMPLETED và gửi email mời đánh giá", async () => {
    const b = await completedBooking();
    const [row] = await db.select().from(bookings).where(eq(bookings.id, b.id));
    expect(row.status).toBe("COMPLETED");
    const mails = await db.select().from(emailLogs).where(eq(emailLogs.template, "review_invite"));
    expect(mails).toHaveLength(1);
  });

  it("đơn chưa đi xong thì không được đánh giá", async () => {
    const dep = await departure(10);
    const b = await createBooking(u.id, { departureId: dep.id, travelers: 1, ...contact });
    await pay(b.code);
    await expect(createReview(u.id, b.code, { rating: 5 })).rejects.toThrow(/sau khi đã đi tour/);
  });

  it("đánh giá 1 lần / đơn, cập nhật điểm tour, tên hiển thị được rút gọn", async () => {
    const b = await completedBooking();
    await createReview(u.id, b.code, { rating: "4", comment: "Vịnh đẹp, HDV nhiệt tình" });
    await expect(createReview(u.id, b.code, { rating: 5 })).rejects.toThrow(/đã đánh giá/);
    const t = await getTourBySlug("ha-long");
    expect(t?.rating).toBe(4);
    expect(t?.reviewCount).toBe(1);
    const [r] = await listTourReviews(tour.id);
    expect(r.author).toBe("Bình T.");
  });

  it("không đánh giá hộ đơn của người khác", async () => {
    const b = await completedBooking();
    const [other] = await db.insert(users).values({ emailVerifiedAt: new Date(), email: "x@x.vn", name: "X" }).returning();
    await expect(createReview(other.id, b.code, { rating: 1 })).rejects.toThrow(/Không tìm thấy/);
  });

  it("admin ẩn đánh giá → không hiện, không tính vào điểm", async () => {
    const b = await completedBooking();
    const r = await createReview(u.id, b.code, { rating: 1, comment: "spam" });
    await setReviewHidden(u.id, r.id, true);
    expect(await listTourReviews(tour.id)).toHaveLength(0);
    const t = await getTourBySlug("ha-long");
    expect(t?.rating).toBeNull();
  });

  it("rút gọn tên", () => {
    expect(publicName("Nguyễn Văn An")).toBe("An N.");
    expect(publicName("Kolf")).toBe("Kolf");
  });
});

describe("yêu thích", () => {
  it("bật / tắt, danh sách giữ cả tour đã hết lịch", async () => {
    expect(await toggleWishlist(u.id, tour.id)).toBe(true);
    expect((await wishlistIds(u.id)).has(tour.id)).toBe(true);
    expect(await listTours()).toHaveLength(0); // chưa có lịch khởi hành → không hiện ở trang tìm tour
    const saved = await listWishlistTours(u.id);
    expect(saved.map((t) => t.slug)).toEqual(["ha-long"]);
    expect(await toggleWishlist(u.id, tour.id)).toBe(false);
    expect(await listWishlistTours(u.id)).toHaveLength(0);
  });

  it("không lưu được tour nháp / đã xoá", async () => {
    await db.update(tours).set({ isPublished: false }).where(eq(tours.id, tour.id));
    await expect(toggleWishlist(u.id, tour.id)).rejects.toThrow(/Không tìm thấy/);
  });
});

describe("báo cáo", () => {
  it("doanh thu thuần theo tháng = thu − hoàn; đủ 12 tháng kể cả tháng 0đ", async () => {
    const dep = await departure(30);
    const b1 = await createBooking(u.id, { departureId: dep.id, travelers: 1, ...contact });
    await pay(b1.code);
    const b2 = await createBooking(u.id, { departureId: dep.id, travelers: 2, ...contact });
    await pay(b2.code);
    const r = await cancelBooking(u.id, b2.code);
    await completeRefund(u.id, (r as { refundId: string }).refundId);

    const months = await monthlyRevenue(12);
    expect(months).toHaveLength(12);
    const now = months.at(-1)!;
    expect(now.revenue).toBe(3_000_000);
    expect(now.refunds).toBe(2_000_000);
    expect(now.net).toBe(1_000_000);
    expect(months.slice(0, -1).every((m) => m.revenue === 0)).toBe(true);

    const top = await topTours();
    expect(top[0]).toMatchObject({ slug: "ha-long", revenue: 1_000_000, orders: 1 });
  });

  it("CSV: escape dấu phẩy/ngoặc kép, chặn công thức Excel, có BOM", () => {
    expect(csvCell('Tour "Hạ Long", 2N')).toBe('"Tour ""Hạ Long"", 2N"');
    expect(csvCell("=HYPERLINK(\"http://evil\")")).toBe(`"'=HYPERLINK(""http://evil"")"`);
    expect(csvCell("+84905")).toBe("'+84905");
    const csv = toCsv(["a", "b"], [[1, null]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain("1,\r\n");
  });
});
