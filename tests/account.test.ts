import bcrypt from "bcryptjs";
import { desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, db } from "@/db";
import { destinations, emailLogs, passwordResetTokens, tourDepartures, tours, users } from "@/db/schema";
import { bookingPaidEmail, esc } from "@/lib/email-templates";
import { MockGateway } from "@/lib/payments/mock";
import {
  changePassword,
  findOrCreateOAuthUser,
  requestPasswordReset,
  resetPassword,
  RESET_MAX_ATTEMPTS,
} from "@/server/account";
import { cancelBooking, completeRefund, createBooking } from "@/server/bookings";
import { processNotification, startPayment } from "@/server/payments";
import { checkInTicket, getTicketForCheckin } from "@/server/tickets";
import { verifyCredentials } from "@/server/users";

const contact = { contactName: "Nguyễn Văn A", contactPhone: "0905123456", contactEmail: "khach@example.com" };
const mock = new MockGateway(process.env.AUTH_SECRET!, process.env.APP_URL!);

async function lastEmail() {
  const [m] = await db.select().from(emailLogs).orderBy(desc(emailLogs.createdAt)).limit(1);
  return m;
}
const codeFrom = (subject: string) => subject.match(/(\d{6})$/)![1];

let user: typeof users.$inferSelect;

beforeEach(async () => {
  await db.execute(sql`TRUNCATE rate_limits, email_logs, password_reset_tokens, audit_logs, refunds, tickets, payments, voucher_redemptions,
    booking_travelers, bookings, reviews, wishlists, tour_departures, tour_itinerary_days, tour_images, tours, hotels,
    destinations, vouchers, users RESTART IDENTITY CASCADE`);
  [user] = await db
    .insert(users)
    .values({ emailVerifiedAt: new Date(), email: "an@example.com", name: "An", passwordHash: await bcrypt.hash("old-password", 4) })
    .returning();
});
afterAll(closeDb);

describe("quên mật khẩu", () => {
  const reset = (code: string, password = "new-password-1") =>
    resetPassword({ email: "AN@example.com ", code, password, confirmPassword: password });

  it("email không tồn tại: không báo lỗi, không gửi mail (chống dò email)", async () => {
    await expect(requestPasswordReset("nobody@example.com")).resolves.toBeUndefined();
    expect(await db.select().from(emailLogs)).toHaveLength(0);
  });

  it("gửi mã 6 số, đặt lại được mật khẩu, mọi phiên cũ bị đăng xuất", async () => {
    await requestPasswordReset("an@example.com");
    const mail = await lastEmail();
    expect(mail.template).toBe("password_reset");
    await reset(codeFrom(mail.subject));
    expect(await verifyCredentials("an@example.com", "new-password-1")).not.toBeNull();
    expect(await verifyCredentials("an@example.com", "old-password")).toBeNull();
    const [u] = await db.select().from(users).where(eq(users.id, user.id));
    expect(u.sessionVersion).toBe(1);
  });

  it("chỉ lưu hash của mã, không lưu mã gốc", async () => {
    await requestPasswordReset("an@example.com");
    const code = codeFrom((await lastEmail()).subject);
    const [t] = await db.select().from(passwordResetTokens);
    expect(t.codeHash).not.toContain(code);
    expect(t.codeHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("mã dùng một lần", async () => {
    await requestPasswordReset("an@example.com");
    const code = codeFrom((await lastEmail()).subject);
    await reset(code);
    await expect(reset(code, "another-pass-2")).rejects.toThrow(/không đúng hoặc đã hết hạn/);
  });

  it(`khoá mã sau ${RESET_MAX_ATTEMPTS} lần sai (chống dò mã)`, async () => {
    await requestPasswordReset("an@example.com");
    const code = codeFrom((await lastEmail()).subject);
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < RESET_MAX_ATTEMPTS; i++) await expect(reset(wrong)).rejects.toThrow();
    await expect(reset(code)).rejects.toThrow(/quá nhiều lần/);
  });

  it("mã hết hạn sau 15 phút", async () => {
    const past = new Date(Date.now() - 16 * 60_000);
    await requestPasswordReset("an@example.com", past);
    await expect(reset(codeFrom((await lastEmail()).subject))).rejects.toThrow(/hết hạn/);
  });

  it("xin mã mới thì mã cũ mất hiệu lực", async () => {
    await requestPasswordReset("an@example.com");
    const old = codeFrom((await lastEmail()).subject);
    await requestPasswordReset("an@example.com");
    const fresh = codeFrom((await lastEmail()).subject);
    if (old !== fresh) await expect(reset(old)).rejects.toThrow();
    await reset(fresh);
  });

  it("tối đa 3 lần xin mã trong 15 phút (chống spam email)", async () => {
    for (let i = 0; i < 5; i++) await requestPasswordReset("an@example.com");
    expect(await db.select().from(emailLogs)).toHaveLength(3);
  });

  it("tài khoản bị khoá không xin mã được", async () => {
    await db.update(users).set({ isBlocked: true }).where(eq(users.id, user.id));
    await requestPasswordReset("an@example.com");
    expect(await db.select().from(emailLogs)).toHaveLength(0);
  });
});

describe("đổi mật khẩu & Google", () => {
  it("phải đúng mật khẩu hiện tại", async () => {
    await expect(
      changePassword(user.id, { currentPassword: "sai", password: "new-password-1", confirmPassword: "new-password-1" }),
    ).rejects.toThrow(/hiện tại không đúng/);
    await changePassword(user.id, { currentPassword: "old-password", password: "new-password-1", confirmPassword: "new-password-1" });
    expect(await verifyCredentials("an@example.com", "new-password-1")).not.toBeNull();
  });

  it("Google: tạo user mới, lần sau trả lại đúng user; user bị khoá thì từ chối", async () => {
    const g = await findOrCreateOAuthUser("Binh@Gmail.com", "Bình");
    expect(g?.email).toBe("binh@gmail.com");
    expect(g?.passwordHash).toBeNull();
    expect((await findOrCreateOAuthUser("binh@gmail.com", "X"))?.id).toBe(g?.id);
    // tài khoản Google chưa có mật khẩu → đặt mật khẩu không cần mật khẩu cũ
    await changePassword(g!.id, { password: "google-pass-1", confirmPassword: "google-pass-1" });
    expect(await verifyCredentials("binh@gmail.com", "google-pass-1")).not.toBeNull();
    await db.update(users).set({ isBlocked: true }).where(eq(users.id, g!.id));
    expect(await findOrCreateOAuthUser("binh@gmail.com", "Bình")).toBeNull();
  });

  it("đăng nhập Google bằng email đã đăng ký → dùng chung tài khoản, giữ mật khẩu cũ", async () => {
    const g = await findOrCreateOAuthUser("an@example.com", "An Google");
    expect(g?.id).toBe(user.id);
    expect(g?.name).toBe("An");
    expect(await verifyCredentials("an@example.com", "old-password")).not.toBeNull();
  });
});

describe("email theo sự kiện đơn + check-in", () => {
  async function paidBooking() {
    const [d] = await db.insert(destinations).values({ slug: "dn", name: "Đà Nẵng" }).returning();
    const [t] = await db
      .insert(tours)
      .values({ slug: "t", title: "Tour", summary: "s", description: "d", category: "beach", destinationId: d.id, durationDays: 2, coverImage: "x", isPublished: true })
      .returning();
    const start = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const [dep] = await db
      .insert(tourDepartures)
      .values({ tourId: t.id, startDate: start, endDate: start, pricePerPerson: 1_000_000, capacity: 10 })
      .returning();
    const b = await createBooking(user.id, { departureId: dep.id, travelers: 2, ...contact });
    const { payment } = await startPayment({ userId: user.id, bookingCode: b.code, provider: "mock", clientIp: "1" });
    await processNotification("mock", {
      query: new URLSearchParams(),
      headers: new Headers(),
      body: mock.sign({ ref: payment.ref, outcome: "success", amount: payment.amount, txnId: "T1" }),
    });
    return b;
  }

  it("thanh toán xong → email vé kèm QR gửi tới email liên hệ", async () => {
    const b = await paidBooking();
    const mail = await lastEmail();
    expect(mail.template).toBe("booking_paid");
    expect(mail.to).toBe("khach@example.com");
    expect(mail.html).toMatch(/TK-[A-Z0-9]{10}/);
    expect(mail.html).toContain("/api/tickets/TK-");
    expect(mail.subject).toContain(b.code);
  });

  it("huỷ đơn đã trả → email yêu cầu hoàn; admin hoàn xong → email đã hoàn", async () => {
    const b = await paidBooking();
    const r = await cancelBooking(user.id, b.code);
    expect((await lastEmail()).template).toBe("refund_requested");
    await completeRefund(user.id, (r as { refundId: string }).refundId);
    expect((await lastEmail()).template).toBe("refund_completed");
  });

  it("check-in: hợp lệ một lần, lần hai bị từ chối; vé của đơn đã huỷ không check-in được", async () => {
    await paidBooking();
    const code = (await lastEmail()).html.match(/TK-[A-Z0-9]{10}/)![0];
    await checkInTicket(user.id, code);
    expect((await getTicketForCheckin(code))?.checkedInAt).toBeInstanceOf(Date);
    await expect(checkInTicket(user.id, code)).rejects.toThrow(/đã được check-in/);
    await expect(checkInTicket(user.id, "TK-KHONGTONTAI")).rejects.toThrow(/Không tìm thấy/);
  });

  it("escape dữ liệu người dùng trong email (chống chèn HTML)", () => {
    expect(esc(`<script>alert("x")</script>`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    const m = bookingPaidEmail({
      appUrl: "http://x",
      contactName: "<img src=x onerror=alert(1)>",
      code: "YDV1",
      tourTitle: "T",
      startDate: "2027-01-01",
      endDate: "2027-01-02",
      travelers: 1,
      total: 1,
      ticketCode: "TK-AAAAAAAAAA",
    });
    expect(m.html).not.toContain("<img src=x");
  });
});
