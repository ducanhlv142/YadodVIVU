import "dotenv/config";
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { closeDb, db } from "@/db";
import {
  destinations,
  hotels,
  tourDepartures,
  tourImages,
  tourItineraryDays,
  tours,
  users,
  vouchers,
} from "@/db/schema";

/**
 * Dữ liệu mẫu. Chạy lại được nhiều lần (xoá sạch catalog trước khi seed).
 * Tài khoản: admin@yadodvivu.local / Admin@123 — customer@yadodvivu.local / Customer@123
 */

function addDays(base: Date, days: number) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Ảnh thật từ Unsplash (giấy phép Unsplash: dùng miễn phí, không bắt buộc ghi nguồn).
 * Đã kiểm tra từng link load được. Ảnh Unsplash+ (trả phí) đã được loại ra.
 */
const IMG = {
  daNangGoldenBridge: "photo-1603852452378-a4e8d84324a2", // Cầu Vàng, Bà Nà
  daNangBridge: "photo-1559592413-7cec4d0cae2b",
  daNangDragonBridge: "photo-1781963577464-aae78aa7be67", // Cầu Rồng
  hoiAnLanterns: "photo-1563354860-799d15199ac3", // đèn lồng Hội An
  phuQuocBeach: "photo-1758737922322-b806a5c431a3",
  phuQuocSunsetTown: "photo-1779513694945-ca77ad0c3eaa", // tháp đồng hồ hoàng hôn
  phuQuocCanal: "photo-1746292448726-9e75b5f1067d",
  saPaTerraces: "photo-1570366583862-f91883984fde", // ruộng bậc thang
  saPaMountains: "photo-1531737212413-667205e1cda7",
  haLongBoats: "photo-1643029891412-92f9a81a8c16", // thuyền giữa núi đá vôi
  haLongSunset: "photo-1764645859246-8c6db98330a7",
  haLongKayakCave: "photo-1697850084120-4896a446a04d", // chèo kayak trong hang
} as const;

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Không seed trên production");

  await db.execute(sql`TRUNCATE
    rate_limits, email_logs, password_reset_tokens, audit_logs, refunds, tickets, payments, voucher_redemptions, booking_travelers, bookings,
    reviews, wishlists, tour_departures, tour_itinerary_days, tour_images, tours, hotels,
    destinations, vouchers, users RESTART IDENTITY CASCADE`);

  const [adminHash, customerHash] = await Promise.all([
    bcrypt.hash("Admin@123", 12),
    bcrypt.hash("Customer@123", 12),
  ]);
  await db.insert(users).values([
    { email: "admin@yadodvivu.local", name: "Quản trị viên", passwordHash: adminHash, role: "admin", emailVerifiedAt: new Date() },
    { email: "customer@yadodvivu.local", name: "Khách Hàng Mẫu", phone: "0905123456", passwordHash: customerHash, emailVerifiedAt: new Date() },
  ]);

  const img = (id: string) => `https://images.unsplash.com/${id}?w=1200&q=80&auto=format&fit=crop`;

  const dests = await db
    .insert(destinations)
    .values([
      { slug: "da-nang", name: "Đà Nẵng", description: "Biển Mỹ Khê, Bà Nà, bán đảo Sơn Trà.", coverImage: img(IMG.daNangDragonBridge) },
      { slug: "hoi-an", name: "Hội An", description: "Phố cổ, đèn lồng, ẩm thực miền Trung.", coverImage: img(IMG.hoiAnLanterns) },
      { slug: "phu-quoc", name: "Phú Quốc", description: "Đảo ngọc, lặn ngắm san hô, hoàng hôn Sunset Town.", coverImage: img(IMG.phuQuocBeach) },
      { slug: "sa-pa", name: "Sa Pa", description: "Ruộng bậc thang, Fansipan, bản làng vùng cao.", coverImage: img(IMG.saPaTerraces) },
      { slug: "ha-long", name: "Hạ Long", description: "Vịnh di sản, du thuyền, hang động.", coverImage: img(IMG.haLongBoats) },
    ])
    .returning();
  const D = Object.fromEntries(dests.map((d) => [d.slug, d.id]));

  const hs = await db
    .insert(hotels)
    .values([
      { destinationId: D["da-nang"], name: "Sơn Trà Ocean Resort", stars: 5 },
      { destinationId: D["hoi-an"], name: "Hoài Phố Boutique", stars: 4 },
      { destinationId: D["phu-quoc"], name: "Sunset Bay Phú Quốc", stars: 5 },
      { destinationId: D["sa-pa"], name: "Mây Núi Lodge", stars: 4 },
      { destinationId: D["ha-long"], name: "Du thuyền Ngọc Vịnh", stars: 5 },
    ])
    .returning();
  const H = Object.fromEntries(hs.map((h) => [h.destinationId, h.id]));

  const tourData = [
    {
      slug: "da-nang-hoi-an-3n2d",
      title: "Đà Nẵng – Hội An 3 ngày 2 đêm",
      summary: "Bà Nà Hills, Cầu Vàng, phố cổ Hội An về đêm.",
      category: "city" as const,
      dest: "da-nang",
      days: 3,
      price: 3_490_000,
      cover: img(IMG.daNangGoldenBridge),
      gallery: [IMG.daNangDragonBridge, IMG.hoiAnLanterns, IMG.daNangBridge],
    },
    {
      slug: "phu-quoc-4n3d",
      title: "Phú Quốc 4 ngày 3 đêm – Đảo ngọc",
      summary: "Tour 4 đảo, lặn ngắm san hô, cáp treo Hòn Thơm.",
      category: "beach" as const,
      dest: "phu-quoc",
      days: 4,
      price: 5_990_000,
      cover: img(IMG.phuQuocBeach),
      gallery: [IMG.phuQuocSunsetTown, IMG.phuQuocCanal],
    },
    {
      slug: "sa-pa-fansipan-3n2d",
      title: "Sa Pa – Chinh phục Fansipan",
      summary: "Trekking bản Cát Cát, cáp treo Fansipan, chợ phiên.",
      category: "mountain" as const,
      dest: "sa-pa",
      days: 3,
      price: 2_890_000,
      cover: img(IMG.saPaTerraces),
      gallery: [IMG.saPaMountains],
    },
    {
      slug: "ha-long-du-thuyen-2n1d",
      title: "Hạ Long – Ngủ đêm trên du thuyền",
      summary: "Du thuyền 5 sao, chèo kayak, hang Sửng Sốt.",
      category: "adventure" as const,
      dest: "ha-long",
      days: 2,
      price: 3_190_000,
      cover: img(IMG.haLongBoats),
      gallery: [IMG.haLongKayakCave, IMG.haLongSunset],
    },
  ];

  const today = new Date();
  for (const t of tourData) {
    const [tour] = await db
      .insert(tours)
      .values({
        slug: t.slug,
        title: t.title,
        summary: t.summary,
        description: `${t.summary} Lịch trình trọn gói, xe đưa đón, hướng dẫn viên suốt tuyến, bảo hiểm du lịch.`,
        category: t.category,
        destinationId: D[t.dest],
        hotelId: H[D[t.dest]],
        durationDays: t.days,
        coverImage: t.cover,
        isPublished: true,
      })
      .returning();

    await db.insert(tourImages).values(
      t.gallery.map((id, i) => ({ tourId: tour.id, url: img(id), sortOrder: i })),
    );

    await db.insert(tourItineraryDays).values(
      Array.from({ length: t.days }, (_, i) => ({
        tourId: tour.id,
        dayNumber: i + 1,
        title: i === 0 ? "Đón khách – nhận phòng" : i === t.days - 1 ? "Tự do – tiễn khách" : `Khám phá ngày ${i + 1}`,
        description: "Nội dung chi tiết lịch trình (admin cập nhật).",
      })),
    );

    await db.insert(tourDepartures).values(
      [7, 14, 21, 35].map((offset, i) => ({
        tourId: tour.id,
        startDate: addDays(today, offset),
        endDate: addDays(today, offset + t.days - 1),
        // Cuối tuần / ngày lễ có thể đặt giá khác nhau theo từng ngày khởi hành
        pricePerPerson: i === 2 ? t.price + 300_000 : t.price,
        capacity: i === 0 ? 4 : 20,
      })),
    );
  }

  const now = new Date();
  await db.insert(vouchers).values([
    {
      code: "CHAOMUNG10",
      description: "Giảm 10% tối đa 500.000đ cho đơn từ 2 triệu",
      percentOff: 10,
      maxDiscount: 500_000,
      minOrderAmount: 2_000_000,
      startsAt: now,
      endsAt: new Date(now.getTime() + 90 * 86_400_000),
      usageLimit: 100,
    },
    {
      code: "GIAM200K",
      description: "Giảm thẳng 200.000đ",
      amountOff: 200_000,
      startsAt: now,
      endsAt: new Date(now.getTime() + 30 * 86_400_000),
      usageLimit: 5,
    },
  ]);

  console.log("✓ Seed xong: 2 user, 5 điểm đến, 4 tour, 16 lịch khởi hành, 2 voucher");
  await closeDb();
}

main().catch(async (e) => {
  console.error(e);
  await closeDb();
  process.exit(1);
});
