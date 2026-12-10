import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, db } from "@/db";
import { auditLogs, tourDepartures, tours, users, vouchers } from "@/db/schema";
import { createBooking } from "@/server/bookings";
import {
  addTourImage,
  createDeparture,
  createTour,
  deleteDeparture,
  deleteDestination,
  saveDestination,
  saveHotel,
  saveItinerary,
  saveVoucher,
  setCoverFromImage,
  setUserBlocked,
  slugify,
  softDeleteTour,
  updateDeparture,
  updateTour,
} from "@/server/admin";
import { listTours } from "@/server/queries";

const contact = { contactName: "Nguyễn Văn A", contactPhone: "0905123456", contactEmail: "a@example.com" };
const inDays = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86_400_000).toISOString().slice(0, 10);

let admin: { id: string };
let customer: { id: string };

async function setupTour(published = true) {
  const dest = await saveDestination(admin.id, null, { name: "Đà Lạt", description: "" });
  const hotel = await saveHotel(admin.id, null, { destinationId: dest.id, name: "Đồi Thông", stars: "4" });
  const tour = await createTour(admin.id, {
    title: "Đà Lạt mộng mơ 3 ngày",
    summary: "Săn mây, đồi chè, hồ Tuyền Lâm",
    description: "Lịch trình trọn gói 3 ngày 2 đêm tại Đà Lạt.",
    category: "mountain",
    destinationId: dest.id,
    hotelId: hotel.id,
    durationDays: "3",
    coverImage: "https://images.unsplash.com/photo-x",
    isPublished: "on",
  });
  await saveItinerary(admin.id, tour.id, [
    { title: "Đón khách", description: "Nhận phòng" },
    { title: "Săn mây", description: "Cầu Đất" },
  ]);
  if (published) {
    await updateTour(admin.id, tour.id, {
      title: tour.title,
      summary: tour.summary,
      description: tour.description,
      category: tour.category,
      destinationId: dest.id,
      hotelId: hotel.id,
      durationDays: "3",
      coverImage: tour.coverImage,
      isPublished: "on",
    });
  }
  return { dest, hotel, tour };
}

beforeEach(async () => {
  await db.execute(sql`TRUNCATE rate_limits, email_logs, password_reset_tokens, audit_logs, refunds, tickets, payments, voucher_redemptions, booking_travelers,
    bookings, reviews, wishlists, tour_departures, tour_itinerary_days, tour_images, tours, hotels, destinations,
    vouchers, users RESTART IDENTITY CASCADE`);
  [admin] = await db.insert(users).values({ emailVerifiedAt: new Date(), email: "admin@t.vn", name: "Admin", role: "admin" }).returning();
  [customer] = await db.insert(users).values({ emailVerifiedAt: new Date(), email: "c@t.vn", name: "Khách" }).returning();
});

afterAll(closeDb);

describe("slugify", () => {
  it("bỏ dấu tiếng Việt", () => expect(slugify("Đà Lạt – Mộng mơ 3N2Đ!")).toBe("da-lat-mong-mo-3n2d"));
});

describe("tour", () => {
  it("tour mới luôn là nháp, slug tự sinh và không trùng", async () => {
    const { tour, dest } = await setupTour(false);
    expect(tour.isPublished).toBe(false);
    expect(tour.slug).toBe("da-lat-mong-mo-3-ngay");
    const t2 = await createTour(admin.id, {
      title: "Đà Lạt mộng mơ 3 ngày",
      summary: "Một tour khác cùng tên",
      description: "Mô tả đủ dài cho tour thứ hai.",
      category: "mountain",
      destinationId: dest.id,
      hotelId: "",
      durationDays: "3",
      coverImage: "/api/uploads/2026/12/0b6f1a52-6d7e-4c1c-9b44-1d2f3e4a5b6c.jpg",
    });
    expect(t2.slug).toBe("da-lat-mong-mo-3-ngay-2");
  });

  it("không cho đăng tour chưa có lịch trình", async () => {
    const dest = await saveDestination(admin.id, null, { name: "Huế" });
    const t = await createTour(admin.id, {
      title: "Huế cổ kính",
      summary: "Đại Nội, lăng tẩm",
      description: "Tham quan cố đô Huế trong 2 ngày.",
      category: "culture",
      destinationId: dest.id,
      hotelId: "",
      durationDays: "2",
      coverImage: "https://x.vn/a.jpg",
    });
    await expect(
      updateTour(admin.id, t.id, { ...t, hotelId: "", durationDays: "2", isPublished: "on" }),
    ).rejects.toThrow(/lịch trình/);
  });

  it("khách sạn phải thuộc điểm đến của tour", async () => {
    const { tour } = await setupTour();
    const other = await saveDestination(admin.id, null, { name: "Nha Trang" });
    const h2 = await saveHotel(admin.id, null, { destinationId: other.id, name: "Biển Xanh" });
    await expect(
      updateTour(admin.id, tour.id, { ...tour, hotelId: h2.id, durationDays: "3", isPublished: "on" }),
    ).rejects.toThrow(/không thuộc/);
  });

  it("lịch trình không dài hơn số ngày tour", async () => {
    const { tour } = await setupTour();
    const days = Array.from({ length: 4 }, (_, i) => ({ title: `Ngày ${i}`, description: "..." }));
    await expect(saveItinerary(admin.id, tour.id, days)).rejects.toThrow(/3 ngày/);
  });

  it("tour vừa tạo hiện ra cho khách và đặt được", async () => {
    const { tour } = await setupTour();
    const dep = await createDeparture(admin.id, tour.id, { startDate: inDays(20), pricePerPerson: "2.990.000", capacity: "15" });
    expect(dep.pricePerPerson).toBe(2_990_000);
    expect(dep.endDate).toBe(inDays(22)); // tự tính theo số ngày tour
    expect((await listTours()).map((t) => t.slug)).toContain(tour.slug);
    const b = await createBooking(customer.id, { departureId: dep.id, travelers: 2, ...contact });
    expect(b.total).toBe(5_980_000);
  });

  it("xoá mềm: ẩn khỏi trang khách và chặn đặt mới", async () => {
    const { tour } = await setupTour();
    const dep = await createDeparture(admin.id, tour.id, { startDate: inDays(20), pricePerPerson: "1000000", capacity: "5" });
    await softDeleteTour(admin.id, tour.id);
    expect(await listTours()).toHaveLength(0);
    await expect(createBooking(customer.id, { departureId: dep.id, travelers: 1, ...contact })).rejects.toThrow();
  });

  it("đổi ảnh bìa với ảnh gallery", async () => {
    const { tour } = await setupTour();
    const img = await addTourImage(admin.id, tour.id, "https://x.vn/new.jpg");
    await setCoverFromImage(admin.id, img.id);
    const [t] = await db.select().from(tours).where(eq(tours.id, tour.id));
    expect(t.coverImage).toBe("https://x.vn/new.jpg");
  });

  it("từ chối link ảnh không an toàn", async () => {
    const { tour } = await setupTour();
    await expect(addTourImage(admin.id, tour.id, "javascript:alert(1)")).rejects.toThrow();
    await expect(addTourImage(admin.id, tour.id, "http://x.vn/a.jpg")).rejects.toThrow();
  });
});

describe("lịch khởi hành", () => {
  it("không tạo ngày đã qua hoặc trùng ngày", async () => {
    const { tour } = await setupTour();
    await expect(createDeparture(admin.id, tour.id, { startDate: inDays(0), pricePerPerson: "1000000", capacity: "5" })).rejects.toThrow(/sau hôm nay/);
    await createDeparture(admin.id, tour.id, { startDate: inDays(10), pricePerPerson: "1000000", capacity: "5" });
    await expect(createDeparture(admin.id, tour.id, { startDate: inDays(10), pricePerPerson: "1000000", capacity: "5" })).rejects.toThrow(/Đã có/);
  });

  it("không giảm sức chứa dưới số chỗ đang giữ", async () => {
    const { tour } = await setupTour();
    const dep = await createDeparture(admin.id, tour.id, { startDate: inDays(10), pricePerPerson: "1000000", capacity: "10" });
    await createBooking(customer.id, { departureId: dep.id, travelers: 4, ...contact });
    await expect(updateDeparture(admin.id, dep.id, { pricePerPerson: "1000000", capacity: "3", status: "open" })).rejects.toThrow(/4 chỗ/);
    await updateDeparture(admin.id, dep.id, { pricePerPerson: "1200000", capacity: "4", status: "open" });
  });

  it("không huỷ / xoá lịch còn đơn — chỉ ngừng bán", async () => {
    const { tour } = await setupTour();
    const dep = await createDeparture(admin.id, tour.id, { startDate: inDays(10), pricePerPerson: "1000000", capacity: "10" });
    await createBooking(customer.id, { departureId: dep.id, travelers: 1, ...contact });
    await expect(updateDeparture(admin.id, dep.id, { pricePerPerson: "1000000", capacity: "10", status: "cancelled" })).rejects.toThrow(/đang hiệu lực/);
    await expect(deleteDeparture(admin.id, dep.id)).rejects.toThrow(/không xoá/);
    await updateDeparture(admin.id, dep.id, { pricePerPerson: "1000000", capacity: "10", status: "closed" });
    await expect(createBooking(customer.id, { departureId: dep.id, travelers: 1, ...contact })).rejects.toThrow(/không còn nhận/);
  });

  it("đổi giá không ảnh hưởng đơn đã đặt", async () => {
    const { tour } = await setupTour();
    const dep = await createDeparture(admin.id, tour.id, { startDate: inDays(10), pricePerPerson: "1000000", capacity: "10" });
    const b = await createBooking(customer.id, { departureId: dep.id, travelers: 1, ...contact });
    await updateDeparture(admin.id, dep.id, { pricePerPerson: "2000000", capacity: "10", status: "open" });
    const [d] = await db.select().from(tourDepartures).where(eq(tourDepartures.id, dep.id));
    expect(d.pricePerPerson).toBe(2_000_000);
    expect(b.total).toBe(1_000_000);
  });
});

describe("voucher", () => {
  const base = { description: "", maxDiscount: "", minOrderAmount: "0", startsAt: inDays(0), endsAt: inDays(30), usageLimit: "", isActive: "on" };

  it("tạo voucher %, mã tự viết hoa, dùng được khi đặt", async () => {
    const { tour } = await setupTour();
    const dep = await createDeparture(admin.id, tour.id, { startDate: inDays(10), pricePerPerson: "1000000", capacity: "10" });
    const v = await saveVoucher(admin.id, null, { ...base, code: "tet2027", kind: "percent", value: "20", maxDiscount: "150.000" });
    expect(v.code).toBe("TET2027");
    const b = await createBooking(customer.id, { departureId: dep.id, travelers: 1, voucherCode: "TET2027", ...contact });
    expect(b.voucherDiscount).toBe(150_000);
  });

  it("chặn mã trùng, % > 100, giới hạn nhỏ hơn số đã dùng", async () => {
    const v = await saveVoucher(admin.id, null, { ...base, code: "ABC", kind: "amount", value: "50000" });
    await expect(saveVoucher(admin.id, null, { ...base, code: "abc", kind: "amount", value: "1000" })).rejects.toThrow(/tồn tại/);
    await expect(saveVoucher(admin.id, null, { ...base, code: "P", kind: "percent", value: "150" })).rejects.toThrow();
    await db.update(vouchers).set({ usedCount: 3 }).where(eq(vouchers.id, v.id));
    await expect(saveVoucher(admin.id, v.id, { ...base, code: "ABC", kind: "amount", value: "50000", usageLimit: "2" })).rejects.toThrow(/3 lượt/);
  });
});

describe("điểm đến, người dùng, audit", () => {
  it("không xoá điểm đến còn tour", async () => {
    const { dest } = await setupTour();
    await expect(deleteDestination(admin.id, dest.id)).rejects.toThrow(/không xoá được/);
  });

  it("không tự khoá chính mình; khoá user khác được", async () => {
    await expect(setUserBlocked(admin.id, admin.id, true)).rejects.toThrow(/tự khoá/);
    await setUserBlocked(admin.id, customer.id, true);
    const [u] = await db.select().from(users).where(eq(users.id, customer.id));
    expect(u.isBlocked).toBe(true);
  });

  it("mọi thao tác admin đều ghi audit log", async () => {
    await setupTour();
    const logs = await db.select().from(auditLogs);
    expect(logs.map((l) => l.action)).toEqual(
      expect.arrayContaining(["destination.create", "hotel.create", "tour.create", "tour.itinerary", "tour.update"]),
    );
    expect(logs.every((l) => l.actorId === admin.id)).toBe(true);
  });
});
