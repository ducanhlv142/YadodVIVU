import { and, asc, count, desc, eq, ilike, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db";
import {
  auditLogs,
  bookings,
  destinations,
  hotels,
  tourDepartures,
  tourImages,
  tourItineraryDays,
  tours,
  users,
  vouchers,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { todayVN } from "./queries";

/**
 * Nghiệp vụ trang quản trị. Mọi hàm nhận actorId để ghi audit log.
 * Kiểm tra quyền admin nằm ở tầng action (requireAdmin) — hàm ở đây giả định đã qua bước đó.
 */

type Exec = Tx | typeof db;

async function audit(x: Exec, actorId: string, action: string, entity: string, entityId: string | null, data?: unknown) {
  await x.insert(auditLogs).values({ actorId, action, entity, entityId, data: (data ?? null) as object });
}

// ───────────────────────── Helpers ─────────────────────────

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** "3.490.000" / "3,490,000 ₫" → 3490000 */
const moneyInput = z.preprocess(
  (v) => (typeof v === "string" ? v.replace(/[^\d]/g, "") : v),
  z.coerce.number().int().min(1000, "Tối thiểu 1.000 ₫").max(1_000_000_000),
);
const optionalMoney = z.preprocess(
  (v) => (typeof v === "string" ? (v.replace(/[^\d]/g, "") || undefined) : v),
  z.coerce.number().int().min(1).optional(),
);
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || null);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ");
const imageUrl = z
  .string()
  .trim()
  .refine((v) => v.startsWith("/api/uploads/") || /^https:\/\/\S+$/.test(v), "Ảnh phải là link https hoặc ảnh đã upload");

async function uniqueSlug(x: Exec, table: typeof tours | typeof destinations, base: string, excludeId?: string) {
  const root = base || "muc";
  for (let i = 1; i < 100; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const [hit] = await x
      .select({ id: table.id })
      .from(table)
      .where(excludeId ? and(eq(table.slug, candidate), ne(table.id, excludeId)) : eq(table.slug, candidate));
    if (!hit) return candidate;
  }
  throw new AppError("VALIDATION", "Không tạo được slug, hãy đổi tên");
}

// ───────────────────────── Điểm đến & khách sạn ─────────────────────────

export const destinationSchema = z.object({
  name: z.string().trim().min(2, "Nhập tên điểm đến").max(80),
  description: optionalText,
  coverImage: imageUrl.optional().or(z.literal("")).transform((v) => v || null),
});

export async function saveDestination(actorId: string, id: string | null, raw: unknown) {
  const input = destinationSchema.parse(raw);
  return db.transaction(async (tx) => {
    if (id) {
      const [row] = await tx.update(destinations).set(input).where(eq(destinations.id, id)).returning();
      if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy điểm đến");
      await audit(tx, actorId, "destination.update", "destination", id, input);
      return row;
    }
    const slug = await uniqueSlug(tx, destinations, slugify(input.name));
    const [row] = await tx.insert(destinations).values({ ...input, slug }).returning();
    await audit(tx, actorId, "destination.create", "destination", row.id, input);
    return row;
  });
}

export async function deleteDestination(actorId: string, id: string) {
  const [[t], [h]] = await Promise.all([
    db.select({ n: count() }).from(tours).where(eq(tours.destinationId, id)),
    db.select({ n: count() }).from(hotels).where(eq(hotels.destinationId, id)),
  ]);
  if (t.n || h.n) throw new AppError("VALIDATION", `Điểm đến còn ${t.n} tour và ${h.n} khách sạn — không xoá được`);
  await db.delete(destinations).where(eq(destinations.id, id));
  await audit(db, actorId, "destination.delete", "destination", id);
}

export const hotelSchema = z.object({
  destinationId: z.string().uuid("Chọn điểm đến"),
  name: z.string().trim().min(2, "Nhập tên khách sạn").max(120),
  stars: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(1).max(5).optional()),
  address: optionalText,
  description: optionalText,
});

export async function saveHotel(actorId: string, id: string | null, raw: unknown) {
  const input = hotelSchema.parse(raw);
  const values = { ...input, stars: input.stars ?? null };
  if (id) {
    const [row] = await db.update(hotels).set(values).where(eq(hotels.id, id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy khách sạn");
    await audit(db, actorId, "hotel.update", "hotel", id, values);
    return row;
  }
  const [row] = await db.insert(hotels).values(values).returning();
  await audit(db, actorId, "hotel.create", "hotel", row.id, values);
  return row;
}

export async function deleteHotel(actorId: string, id: string) {
  const [t] = await db.select({ n: count() }).from(tours).where(eq(tours.hotelId, id));
  if (t.n) throw new AppError("VALIDATION", `Khách sạn đang gắn với ${t.n} tour — đổi khách sạn cho tour trước`);
  await db.delete(hotels).where(eq(hotels.id, id));
  await audit(db, actorId, "hotel.delete", "hotel", id);
}

// ───────────────────────── Tour ─────────────────────────

export const tourSchema = z.object({
  title: z.string().trim().min(5, "Tên tour tối thiểu 5 ký tự").max(150),
  summary: z.string().trim().min(10, "Mô tả ngắn tối thiểu 10 ký tự").max(300),
  description: z.string().trim().min(20, "Mô tả chi tiết tối thiểu 20 ký tự").max(10_000),
  category: z.enum(tours.category.enumValues, { message: "Chọn loại tour" }),
  destinationId: z.string().uuid("Chọn điểm đến"),
  hotelId: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable()),
  durationDays: z.coerce.number().int().min(1, "Tối thiểu 1 ngày").max(30),
  coverImage: imageUrl,
  isPublished: checkbox,
});

async function assertHotelInDestination(x: Exec, hotelId: string | null, destinationId: string) {
  if (!hotelId) return;
  const [h] = await x.select().from(hotels).where(eq(hotels.id, hotelId));
  if (!h || h.destinationId !== destinationId) {
    throw new AppError("VALIDATION", "Khách sạn không thuộc điểm đến đã chọn");
  }
}

export async function createTour(actorId: string, raw: unknown) {
  const input = tourSchema.parse(raw);
  return db.transaction(async (tx) => {
    await assertHotelInDestination(tx, input.hotelId, input.destinationId);
    const slug = await uniqueSlug(tx, tours, slugify(input.title));
    // Tour mới luôn là bản nháp: cần lịch trình + lịch khởi hành rồi mới đăng
    const [row] = await tx.insert(tours).values({ ...input, slug, isPublished: false }).returning();
    await audit(tx, actorId, "tour.create", "tour", row.id, { title: row.title });
    return row;
  });
}

export async function updateTour(actorId: string, id: string, raw: unknown) {
  const input = tourSchema.parse(raw);
  return db.transaction(async (tx) => {
    await assertHotelInDestination(tx, input.hotelId, input.destinationId);
    if (input.isPublished) {
      // Không cho đăng tour chưa có lịch trình — khách sẽ thấy trang trống
      const [it] = await tx.select({ n: count() }).from(tourItineraryDays).where(eq(tourItineraryDays.tourId, id));
      if (!it.n) throw new AppError("VALIDATION", "Thêm lịch trình trước khi đăng tour");
    }
    const [row] = await tx
      .update(tours)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(tours.id, id), isNull(tours.deletedAt)))
      .returning();
    if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy tour");
    await audit(tx, actorId, "tour.update", "tour", id, { title: row.title, isPublished: row.isPublished });
    return row;
  });
}

/** Xoá mềm: ẩn khỏi trang khách, chặn đặt mới; đơn cũ vẫn giữ nguyên. */
export async function softDeleteTour(actorId: string, id: string) {
  const [row] = await db
    .update(tours)
    .set({ deletedAt: new Date(), isPublished: false })
    .where(and(eq(tours.id, id), isNull(tours.deletedAt)))
    .returning({ id: tours.id });
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy tour");
  await audit(db, actorId, "tour.delete", "tour", id);
}

export const itinerarySchema = z
  .array(
    z.object({
      title: z.string().trim().min(2, "Nhập tiêu đề ngày").max(150),
      description: z.string().trim().min(2, "Nhập nội dung ngày").max(3000),
    }),
  )
  .min(1, "Lịch trình cần ít nhất 1 ngày");

/** Ghi đè toàn bộ lịch trình của tour. */
export async function saveItinerary(actorId: string, tourId: string, raw: unknown) {
  const days = itinerarySchema.parse(raw);
  await db.transaction(async (tx) => {
    const [tour] = await tx.select().from(tours).where(eq(tours.id, tourId));
    if (!tour) throw new AppError("NOT_FOUND", "Không tìm thấy tour");
    if (days.length > tour.durationDays) {
      throw new AppError("VALIDATION", `Tour ${tour.durationDays} ngày nhưng lịch trình có ${days.length} ngày`);
    }
    await tx.delete(tourItineraryDays).where(eq(tourItineraryDays.tourId, tourId));
    await tx.insert(tourItineraryDays).values(days.map((d, i) => ({ tourId, dayNumber: i + 1, ...d })));
    await audit(tx, actorId, "tour.itinerary", "tour", tourId, { days: days.length });
  });
}

export async function addTourImage(actorId: string, tourId: string, url: string) {
  const u = imageUrl.parse(url);
  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${tourImages.sortOrder}), -1)`.mapWith(Number) })
    .from(tourImages)
    .where(eq(tourImages.tourId, tourId));
  const [row] = await db.insert(tourImages).values({ tourId, url: u, sortOrder: max + 1 }).returning();
  await audit(db, actorId, "tour.image_add", "tour", tourId, { url: u });
  return row;
}

export async function removeTourImage(actorId: string, imageId: string) {
  const [row] = await db.delete(tourImages).where(eq(tourImages.id, imageId)).returning();
  if (row) await audit(db, actorId, "tour.image_remove", "tour", row.tourId, { url: row.url });
}

/** Đổi ảnh bìa: ảnh gallery được chọn lên làm bìa, ảnh bìa cũ xuống gallery. */
export async function setCoverFromImage(actorId: string, imageId: string) {
  await db.transaction(async (tx) => {
    const [img] = await tx.select().from(tourImages).where(eq(tourImages.id, imageId));
    if (!img) throw new AppError("NOT_FOUND", "Không tìm thấy ảnh");
    const [tour] = await tx.select().from(tours).where(eq(tours.id, img.tourId));
    await tx.update(tours).set({ coverImage: img.url, updatedAt: new Date() }).where(eq(tours.id, tour.id));
    await tx.update(tourImages).set({ url: tour.coverImage }).where(eq(tourImages.id, img.id));
    await audit(tx, actorId, "tour.cover", "tour", tour.id, { url: img.url });
  });
}

// ───────────────────────── Lịch khởi hành ─────────────────────────

export const departureSchema = z.object({
  startDate: isoDate,
  pricePerPerson: moneyInput,
  capacity: z.coerce.number().int().min(1, "Tối thiểu 1 chỗ").max(500),
});

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function createDeparture(actorId: string, tourId: string, raw: unknown) {
  const input = departureSchema.parse(raw);
  if (input.startDate <= todayVN()) throw new AppError("VALIDATION", "Ngày khởi hành phải sau hôm nay");
  return db.transaction(async (tx) => {
    const [tour] = await tx.select().from(tours).where(and(eq(tours.id, tourId), isNull(tours.deletedAt)));
    if (!tour) throw new AppError("NOT_FOUND", "Không tìm thấy tour");
    const [dup] = await tx
      .select({ id: tourDepartures.id })
      .from(tourDepartures)
      .where(and(eq(tourDepartures.tourId, tourId), eq(tourDepartures.startDate, input.startDate), ne(tourDepartures.status, "cancelled")));
    if (dup) throw new AppError("VALIDATION", "Đã có lịch khởi hành ngày này");
    const [row] = await tx
      .insert(tourDepartures)
      .values({ tourId, ...input, endDate: addDays(input.startDate, tour.durationDays - 1) })
      .returning();
    await audit(tx, actorId, "departure.create", "departure", row.id, input);
    return row;
  });
}

export const departureUpdateSchema = z.object({
  pricePerPerson: moneyInput,
  capacity: z.coerce.number().int().min(1).max(500),
  status: z.enum(["open", "closed", "cancelled"]),
});

const ACTIVE_STATUSES = ["PENDING_PAYMENT", "PAID", "REFUND_REQUESTED"] as const;

/**
 * Sửa giá / sức chứa / trạng thái.
 * - Giá mới chỉ áp cho đơn mới (đơn cũ đã chốt giá)
 * - Không giảm sức chứa dưới số chỗ đang giữ
 * - Không huỷ lịch còn đơn đang hiệu lực (dùng "closed" để ngừng bán)
 */
export async function updateDeparture(actorId: string, id: string, raw: unknown) {
  const input = departureUpdateSchema.parse(raw);
  return db.transaction(async (tx) => {
    const [dep] = await tx.select().from(tourDepartures).where(eq(tourDepartures.id, id)).for("update");
    if (!dep) throw new AppError("NOT_FOUND", "Không tìm thấy lịch khởi hành");
    if (input.capacity < dep.seatsHeld) {
      throw new AppError("VALIDATION", `Đang có ${dep.seatsHeld} chỗ được giữ — sức chứa không thể nhỏ hơn`);
    }
    if (input.status === "cancelled" && dep.status !== "cancelled") {
      const [active] = await tx
        .select({ n: count() })
        .from(bookings)
        .where(and(eq(bookings.departureId, id), inArray(bookings.status, [...ACTIVE_STATUSES])));
      if (active.n) {
        throw new AppError("VALIDATION", `Còn ${active.n} đơn đang hiệu lực — chọn "Ngừng bán" hoặc xử lý hoàn tiền trước`);
      }
    }
    const [row] = await tx.update(tourDepartures).set(input).where(eq(tourDepartures.id, id)).returning();
    await audit(tx, actorId, "departure.update", "departure", id, { before: dep, after: input });
    return row;
  });
}

export async function deleteDeparture(actorId: string, id: string) {
  const [b] = await db.select({ n: count() }).from(bookings).where(eq(bookings.departureId, id));
  if (b.n) throw new AppError("VALIDATION", "Lịch đã có đơn đặt — chỉ có thể ngừng bán, không xoá");
  await db.delete(tourDepartures).where(eq(tourDepartures.id, id));
  await audit(db, actorId, "departure.delete", "departure", id);
}

// ───────────────────────── Voucher ─────────────────────────

export const voucherSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,32}$/, "Mã 3–32 ký tự: chữ, số, - hoặc _"),
    description: optionalText,
    kind: z.enum(["percent", "amount"]),
    value: z.preprocess((v) => (typeof v === "string" ? v.replace(/[^\d]/g, "") : v), z.coerce.number().int().min(1, "Nhập giá trị giảm")),
    maxDiscount: optionalMoney,
    minOrderAmount: z.preprocess((v) => (typeof v === "string" ? v.replace(/[^\d]/g, "") || "0" : v), z.coerce.number().int().min(0)),
    startsAt: isoDate,
    endsAt: isoDate,
    usageLimit: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(1).optional()),
    isActive: checkbox,
  })
  .refine((v) => v.kind !== "percent" || v.value <= 100, { path: ["value"], message: "Phần trăm tối đa 100" })
  .refine((v) => v.endsAt >= v.startsAt, { path: ["endsAt"], message: "Ngày kết thúc phải sau ngày bắt đầu" });

function voucherValues(v: z.infer<typeof voucherSchema>) {
  return {
    code: v.code,
    description: v.description,
    percentOff: v.kind === "percent" ? v.value : null,
    amountOff: v.kind === "amount" ? v.value : null,
    maxDiscount: v.kind === "percent" ? (v.maxDiscount ?? null) : null,
    minOrderAmount: v.minOrderAmount,
    // Hiệu lực trọn ngày theo giờ Việt Nam
    startsAt: new Date(`${v.startsAt}T00:00:00+07:00`),
    endsAt: new Date(`${v.endsAt}T23:59:59+07:00`),
    usageLimit: v.usageLimit ?? null,
    isActive: v.isActive,
  };
}

export async function saveVoucher(actorId: string, id: string | null, raw: unknown) {
  const input = voucherSchema.parse(raw);
  const values = voucherValues(input);
  return db.transaction(async (tx) => {
    const [dup] = await tx
      .select({ id: vouchers.id })
      .from(vouchers)
      .where(id ? and(eq(vouchers.code, values.code), ne(vouchers.id, id)) : eq(vouchers.code, values.code));
    if (dup) throw new AppError("VALIDATION", "Mã giảm giá đã tồn tại");

    if (id) {
      const [cur] = await tx.select().from(vouchers).where(eq(vouchers.id, id)).for("update");
      if (!cur) throw new AppError("NOT_FOUND", "Không tìm thấy voucher");
      if (values.usageLimit != null && values.usageLimit < cur.usedCount) {
        throw new AppError("VALIDATION", `Đã dùng ${cur.usedCount} lượt — giới hạn không thể nhỏ hơn`);
      }
      const [row] = await tx.update(vouchers).set(values).where(eq(vouchers.id, id)).returning();
      await audit(tx, actorId, "voucher.update", "voucher", id, input);
      return row;
    }
    const [row] = await tx.insert(vouchers).values(values).returning();
    await audit(tx, actorId, "voucher.create", "voucher", row.id, input);
    return row;
  });
}

export async function toggleVoucher(actorId: string, id: string) {
  const [row] = await db
    .update(vouchers)
    .set({ isActive: sql`NOT ${vouchers.isActive}` })
    .where(eq(vouchers.id, id))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy voucher");
  await audit(db, actorId, "voucher.toggle", "voucher", id, { isActive: row.isActive });
}

// ───────────────────────── Người dùng ─────────────────────────

export async function setUserBlocked(actorId: string, userId: string, blocked: boolean) {
  if (actorId === userId) throw new AppError("FORBIDDEN", "Không thể tự khoá tài khoản của mình");
  const [row] = await db.update(users).set({ isBlocked: blocked }).where(eq(users.id, userId)).returning();
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy người dùng");
  await audit(db, actorId, blocked ? "user.block" : "user.unblock", "user", userId);
}

export async function setUserRole(actorId: string, userId: string, role: "customer" | "admin") {
  if (actorId === userId) throw new AppError("FORBIDDEN", "Không thể tự đổi quyền của mình");
  const [row] = await db.update(users).set({ role }).where(eq(users.id, userId)).returning();
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy người dùng");
  await audit(db, actorId, "user.role", "user", userId, { role });
}

// ───────────────────────── Đơn ─────────────────────────

/** Đánh dấu đã đi tour (chỉ đơn PAID có ngày kết thúc đã qua) — mở khoá review sau này. */
export async function markBookingCompleted(actorId: string, code: string) {
  const [row] = await db
    .update(bookings)
    .set({ status: "COMPLETED" })
    .where(
      and(
        eq(bookings.code, code),
        eq(bookings.status, "PAID"),
        sql`EXISTS (SELECT 1 FROM ${tourDepartures} WHERE ${tourDepartures.id} = ${bookings.departureId}
                    AND ${tourDepartures.endDate} < ${todayVN()})`,
      ),
    )
    .returning({ id: bookings.id });
  if (!row) throw new AppError("VALIDATION", "Chỉ đánh dấu hoàn thành được đơn đã thanh toán và tour đã kết thúc");
  await audit(db, actorId, "booking.complete", "booking", row.id, { code });
}

// ───────────────────────── Truy vấn cho trang admin ─────────────────────────

export async function adminListTours(q?: string) {
  const booked = sql<number>`(SELECT coalesce(sum(${bookings.travelers}), 0) FROM ${bookings}
      JOIN ${tourDepartures} d ON d.id = ${bookings.departureId}
      WHERE d.tour_id = ${tours.id} AND ${bookings.status} IN ('PAID','COMPLETED'))`.mapWith(Number);
  const upcoming = sql<number>`(SELECT count(*) FROM ${tourDepartures} d
      WHERE d.tour_id = ${tours.id} AND d.status = 'open' AND d.start_date > ${todayVN()})`.mapWith(Number);
  return db
    .select({
      id: tours.id,
      slug: tours.slug,
      title: tours.title,
      coverImage: tours.coverImage,
      isPublished: tours.isPublished,
      durationDays: tours.durationDays,
      destination: destinations.name,
      updatedAt: tours.updatedAt,
      upcoming,
      booked,
    })
    .from(tours)
    .innerJoin(destinations, eq(destinations.id, tours.destinationId))
    .where(and(isNull(tours.deletedAt), q ? ilike(tours.title, `%${q}%`) : undefined))
    .orderBy(desc(tours.updatedAt));
}

export async function adminGetTour(id: string) {
  const tour = await db.query.tours.findFirst({
    where: and(eq(tours.id, id), isNull(tours.deletedAt)),
    with: {
      destination: true,
      images: { orderBy: (i, { asc }) => [asc(i.sortOrder)] },
      itinerary: { orderBy: (d, { asc }) => [asc(d.dayNumber)] },
      departures: { orderBy: (d, { asc }) => [asc(d.startDate)] },
    },
  });
  return tour ?? null;
}

export async function adminFormOptions() {
  const [dests, hs] = await Promise.all([
    db.select().from(destinations).orderBy(asc(destinations.name)),
    db.select().from(hotels).orderBy(asc(hotels.name)),
  ]);
  return { destinations: dests, hotels: hs };
}

export async function adminListDestinations() {
  const dests = await db.query.destinations.findMany({
    orderBy: (d, { asc }) => [asc(d.name)],
    with: { hotels: { orderBy: (h, { asc }) => [asc(h.name)] } },
  });
  const counts = await db
    .select({ id: tours.destinationId, n: count() })
    .from(tours)
    .where(isNull(tours.deletedAt))
    .groupBy(tours.destinationId);
  const byId = Object.fromEntries(counts.map((c) => [c.id, c.n]));
  return dests.map((d) => ({ ...d, tourCount: byId[d.id] ?? 0 }));
}

export async function adminListVouchers() {
  return db.select().from(vouchers).orderBy(desc(vouchers.createdAt));
}

export async function adminGetVoucher(id: string) {
  const [v] = await db.select().from(vouchers).where(eq(vouchers.id, id));
  return v ?? null;
}

export async function adminListUsers(q?: string) {
  const spent = sql<number>`(SELECT coalesce(sum(${bookings.total}), 0) FROM ${bookings}
      WHERE ${bookings.userId} = ${users.id} AND ${bookings.status} IN ('PAID','COMPLETED'))`.mapWith(Number);
  const orders = sql<number>`(SELECT count(*) FROM ${bookings} WHERE ${bookings.userId} = ${users.id})`.mapWith(Number);
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      isBlocked: users.isBlocked,
      createdAt: users.createdAt,
      orders,
      spent,
    })
    .from(users)
    .where(q ? or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`), ilike(users.phone, `%${q}%`)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(200);
}

export const BOOKING_PAGE_SIZE = 25;

export async function adminListBookings(f: { status?: string; q?: string; page?: number }) {
  const page = Math.max(1, f.page ?? 1);
  const statusOk = f.status && (bookings.status.enumValues as readonly string[]).includes(f.status);
  const where = and(
    statusOk ? eq(bookings.status, f.status as (typeof bookings.status.enumValues)[number]) : undefined,
    f.q
      ? or(ilike(bookings.code, `%${f.q}%`), ilike(bookings.contactEmail, `%${f.q}%`), ilike(bookings.contactPhone, `%${f.q}%`), ilike(users.name, `%${f.q}%`))
      : undefined,
  );
  const base = db
    .select({
      code: bookings.code,
      status: bookings.status,
      total: bookings.total,
      travelers: bookings.travelers,
      createdAt: bookings.createdAt,
      contactName: bookings.contactName,
      contactPhone: bookings.contactPhone,
      customer: users.name,
      tour: tours.title,
      startDate: tourDepartures.startDate,
      endDate: tourDepartures.endDate,
    })
    .from(bookings)
    .innerJoin(users, eq(users.id, bookings.userId))
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
    .where(where);

  const [rows, [{ n }]] = await Promise.all([
    base.orderBy(desc(bookings.createdAt)).limit(BOOKING_PAGE_SIZE).offset((page - 1) * BOOKING_PAGE_SIZE),
    db
      .select({ n: count() })
      .from(bookings)
      .innerJoin(users, eq(users.id, bookings.userId))
      .where(where),
  ]);
  return { rows, total: n, page, pages: Math.max(1, Math.ceil(n / BOOKING_PAGE_SIZE)) };
}

export async function adminRecentAudit(limit = 30) {
  return db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entity: auditLogs.entity,
      createdAt: auditLogs.createdAt,
      actor: users.name,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
