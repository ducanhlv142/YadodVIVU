import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, db } from "@/db";
import { bookings, destinations, emailLogs, refunds, tourDepartures, tours, users, vouchers } from "@/db/schema";
import { MockGateway } from "@/lib/payments/mock";
import { REFUND_TIERS, refundPercent } from "@/lib/policy";
import { findOrCreateOAuthUser } from "@/server/account";
import { cancelDeparture, completeRefund, createBooking } from "@/server/bookings";
import { processNotification, startPayment } from "@/server/payments";
import { check, hit, POLICIES } from "@/server/rate-limit";
import { authenticate, registerUser } from "@/server/users";
import { createVerifyToken, sendVerificationEmail, verifyEmailToken } from "@/server/verification";

const contact = { contactName: "Phạm Văn Cường", contactPhone: "0905123456", contactEmail: "cuong@example.com" };
const mock = new MockGateway(process.env.AUTH_SECRET!, process.env.APP_URL!);
const later = (min: number) => new Date(Date.now() + min * 60_000);

beforeEach(async () => {
  await db.execute(sql`TRUNCATE rate_limits, email_logs, password_reset_tokens, audit_logs, refunds, tickets, payments,
    voucher_redemptions, booking_travelers, bookings, reviews, wishlists, tour_departures, tour_itinerary_days, tour_images,
    tours, hotels, destinations, vouchers, users RESTART IDENTITY CASCADE`);
});
afterAll(closeDb);

describe("giới hạn tần suất", () => {
  it("đếm trong cửa sổ, hết cửa sổ thì đếm lại", async () => {
    const p = { max: 2, windowSec: 60 };
    expect((await hit("k", p)).allowed).toBe(true);
    expect((await hit("k", p)).allowed).toBe(true);
    const third = await hit("k", p);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThan(0);
    expect((await hit("k", p, later(2))).allowed).toBe(true);
  });

  it("nhiều request cùng lúc vẫn đếm đúng (UPSERT atomic)", async () => {
    const p = { max: 100, windowSec: 60 };
    await Promise.all(Array.from({ length: 20 }, () => hit("race", p)));
    expect((await check("race", p)).count).toBe(20);
  });
});

describe("chống dò mật khẩu", () => {
  beforeEach(async () => {
    await db.insert(users).values({ email: "an@example.com", name: "An", passwordHash: await bcrypt.hash("dung-mat-khau", 4), emailVerifiedAt: new Date() });
  });

  it(`sai ${POLICIES.loginEmail.max} lần → khoá 15 phút, kể cả mật khẩu đúng`, async () => {
    for (let i = 0; i < POLICIES.loginEmail.max - 1; i++) {
      expect(await authenticate("an@example.com", "sai", "1.1.1.1")).toMatchObject({ ok: false, reason: "invalid" });
    }
    expect(await authenticate("AN@example.com", "sai", "1.1.1.1")).toMatchObject({ ok: false, reason: "rate_limited" });
    // mật khẩu đúng cũng bị từ chối khi đang khoá — kẻ dò không biết mình đã đoán trúng
    expect(await authenticate("an@example.com", "dung-mat-khau", "2.2.2.2")).toMatchObject({ ok: false, reason: "rate_limited" });
    // hết 15 phút thì đăng nhập lại được
    expect((await authenticate("an@example.com", "dung-mat-khau", "2.2.2.2", later(16))).ok).toBe(true);
  });

  it("đăng nhập đúng thì xoá bộ đếm sai", async () => {
    for (let i = 0; i < 3; i++) await authenticate("an@example.com", "sai", null);
    expect((await authenticate("an@example.com", "dung-mat-khau", null)).ok).toBe(true);
    for (let i = 0; i < 3; i++) await authenticate("an@example.com", "sai", null);
    expect((await authenticate("an@example.com", "dung-mat-khau", null)).ok).toBe(true);
  });

  it(`1 IP thử nhiều tài khoản → khoá IP sau ${POLICIES.loginIp.max} lần`, async () => {
    for (let i = 0; i < POLICIES.loginIp.max; i++) await authenticate(`nguoi${i}@example.com`, "x", "9.9.9.9");
    expect(await authenticate("an@example.com", "dung-mat-khau", "9.9.9.9")).toMatchObject({ reason: "rate_limited" });
    expect((await authenticate("an@example.com", "dung-mat-khau", "8.8.8.8")).ok).toBe(true);
  }, 30_000); // mỗi lần thử chạy bcrypt (cố ý chậm) → 30 lần cần hơn 5s
});

describe("xác minh email", () => {
  const reg = { name: "Mới", email: "moi@example.com", phone: "", password: "Mat-khau-1", confirmPassword: "Mat-khau-1", agree: "on" as const };

  it("đăng ký phải đồng ý điều khoản", async () => {
    await expect(registerUser({ ...reg, agree: undefined as unknown as "on" })).rejects.toThrow();
  });

  it("đăng ký → gửi email xác minh; chưa xác minh thì không đặt tour được", async () => {
    const { id } = await registerUser(reg);
    const [mail] = await db.select().from(emailLogs);
    expect(mail.template).toBe("verify_email");
    const token = mail.html.match(/token=([0-9a-f.-]+)/)![1];

    const [d] = await db.insert(destinations).values({ slug: "x", name: "X" }).returning();
    const [t] = await db.insert(tours).values({ slug: "t", title: "T", summary: "s", description: "d", category: "beach", destinationId: d.id, durationDays: 1, coverImage: "x", isPublished: true }).returning();
    const start = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const [dep] = await db.insert(tourDepartures).values({ tourId: t.id, startDate: start, endDate: start, pricePerPerson: 1_000_000, capacity: 5 }).returning();

    await expect(createBooking(id, { departureId: dep.id, travelers: 1, ...contact })).rejects.toThrow(/xác minh email/);
    expect(await verifyEmailToken(token)).toBe("verified");
    expect(await verifyEmailToken(token)).toBe("already");
    await createBooking(id, { departureId: dep.id, travelers: 1, ...contact });
  });

  it("link sai chữ ký / hết hạn / email đã đổi đều bị từ chối", async () => {
    const [u] = await db.insert(users).values({ email: "x@example.com", name: "X" }).returning();
    const good = createVerifyToken(u.id, u.email);
    expect(await verifyEmailToken(good.slice(0, -1) + (good.endsWith("0") ? "1" : "0"))).toBe("invalid");
    expect(await verifyEmailToken("rác")).toBe("invalid");
    expect(await verifyEmailToken(createVerifyToken(u.id, u.email, new Date(Date.now() - 25 * 3600e3)))).toBe("expired");
    await db.update(users).set({ email: "doi@example.com" }).where(eq(users.id, u.id));
    expect(await verifyEmailToken(good)).toBe("invalid");
  });

  it("gửi lại email xác minh tối đa 3 lần / 15 phút", async () => {
    const [u] = await db.insert(users).values({ email: "y@example.com", name: "Y" }).returning();
    for (let i = 0; i < 3; i++) await sendVerificationEmail(u.id);
    await expect(sendVerificationEmail(u.id)).rejects.toThrow(/nhiều lần/);
  });

  it("đăng nhập Google = đã xác minh", async () => {
    await db.insert(users).values({ email: "g@gmail.com", name: "G" });
    const u = await findOrCreateOAuthUser("g@gmail.com", "G");
    expect(u?.emailVerifiedAt).toBeInstanceOf(Date);
  });
});

describe("huỷ ngày khởi hành", () => {
  async function setup() {
    const [admin] = await db.insert(users).values({ email: "ad@x.vn", name: "Admin", role: "admin", emailVerifiedAt: new Date() }).returning();
    const [a] = await db.insert(users).values({ email: "a@x.vn", name: "A", emailVerifiedAt: new Date() }).returning();
    const [b] = await db.insert(users).values({ email: "b@x.vn", name: "B", emailVerifiedAt: new Date() }).returning();
    const [d] = await db.insert(destinations).values({ slug: "hl", name: "Hạ Long" }).returning();
    const [t] = await db.insert(tours).values({ slug: "hl", title: "Hạ Long", summary: "s", description: "d", category: "beach", destinationId: d.id, durationDays: 2, coverImage: "x", isPublished: true }).returning();
    const start = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10); // còn 2 ngày: khách tự huỷ sẽ không được hoàn
    const [dep] = await db.insert(tourDepartures).values({ tourId: t.id, startDate: start, endDate: start, pricePerPerson: 2_000_000, capacity: 10 }).returning();
    const now = new Date();
    await db.insert(vouchers).values({ code: "V", percentOff: 10, startsAt: new Date(now.getTime() - 1000), endsAt: later(60), usageLimit: 5 });

    const paid = await createBooking(a.id, { departureId: dep.id, travelers: 2, voucherCode: "V", ...contact, contactEmail: "a@x.vn" });
    const { payment } = await startPayment({ userId: a.id, bookingCode: paid.code, provider: "mock", clientIp: "1" });
    await processNotification("mock", { query: new URLSearchParams(), headers: new Headers(), body: mock.sign({ ref: payment.ref, outcome: "success", amount: payment.amount, txnId: "T1" }) });
    const pending = await createBooking(b.id, { departureId: dep.id, travelers: 3, ...contact, contactEmail: "b@x.vn" });
    return { admin, dep, paid, pending };
  }

  it("đơn chưa trả bị huỷ + trả chỗ; đơn đã trả được hoàn 100% dù sát ngày; mọi khách nhận email", async () => {
    const { admin, dep, paid, pending } = await setup();
    const r = await cancelDeparture(admin.id, dep.id, "Bão số 5, tàu không được ra khơi");
    expect(r).toEqual({ cancelled: 1, refundRequested: 1 });

    const [p] = await db.select().from(bookings).where(eq(bookings.id, paid.id));
    const [q] = await db.select().from(bookings).where(eq(bookings.id, pending.id));
    expect(p.status).toBe("REFUND_REQUESTED");
    expect(q.status).toBe("CANCELLED");
    const [refund] = await db.select().from(refunds);
    expect(refund.amount).toBe(paid.total); // 100%, không áp chính sách khách tự huỷ
    expect(refund.reason).toContain("Bão số 5");

    const mails = await db.select().from(emailLogs).where(eq(emailLogs.template, "departure_cancelled"));
    expect(mails.map((m) => m.to).sort()).toEqual(["a@x.vn", "b@x.vn"]);

    const [d] = await db.select().from(tourDepartures).where(eq(tourDepartures.id, dep.id));
    expect(d.status).toBe("cancelled");
    expect(d.seatsHeld).toBe(2); // chỉ còn chỗ của đơn đang chờ hoàn
    await completeRefund(admin.id, refund.id);
    const [d2] = await db.select().from(tourDepartures).where(eq(tourDepartures.id, dep.id));
    expect(d2.seatsHeld).toBe(0);
    const [v] = await db.select().from(vouchers);
    expect(v.usedCount).toBe(0); // lượt voucher được trả lại sau khi hoàn
  });

  it("bắt buộc lý do; không huỷ 2 lần; không đặt mới được", async () => {
    const { admin, dep } = await setup();
    await expect(cancelDeparture(admin.id, dep.id, "  ")).rejects.toThrow(/lý do/);
    await cancelDeparture(admin.id, dep.id, "Không đủ khách tối thiểu");
    await expect(cancelDeparture(admin.id, dep.id, "Lần hai nữa")).rejects.toThrow(/đã bị huỷ/);
    const [u] = await db.select().from(users).where(eq(users.email, "b@x.vn"));
    await expect(createBooking(u.id, { departureId: dep.id, travelers: 1, ...contact })).rejects.toThrow(/không còn nhận/);
  });
});

describe("chính sách hoàn tiền dùng chung", () => {
  it("bảng bậc và hàm tính khớp nhau", () => {
    for (const t of REFUND_TIERS) expect(refundPercent(t.minDaysBefore)).toBe(t.percent);
    expect(refundPercent(REFUND_TIERS[REFUND_TIERS.length - 1].minDaysBefore - 1)).toBe(0);
  });
});
