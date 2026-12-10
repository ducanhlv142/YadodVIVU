import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Tiền lưu dạng số nguyên VND (không dùng float/double). */
const money = (name: string) => bigint(name, { mode: "number" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// ───────────────────────── Enums ─────────────────────────

export const userRole = pgEnum("user_role", ["customer", "admin"]);

export const tourCategory = pgEnum("tour_category", [
  "beach",
  "mountain",
  "culture",
  "adventure",
  "city",
  "food",
]);

export const departureStatus = pgEnum("departure_status", ["open", "closed", "cancelled"]);

/**
 * Vòng đời đơn:
 * PENDING_PAYMENT → PAID → COMPLETED
 * PENDING_PAYMENT → EXPIRED (quá hạn giữ chỗ) | CANCELLED (khách huỷ trước khi trả)
 * PAID → REFUND_REQUESTED → REFUNDED
 */
export const bookingStatus = pgEnum("booking_status", [
  "PENDING_PAYMENT",
  "PAID",
  "COMPLETED",
  "EXPIRED",
  "CANCELLED",
  "REFUND_REQUESTED",
  "REFUNDED",
]);

export const paymentProvider = pgEnum("payment_provider", ["mock", "vnpay", "sepay"]);
export const paymentMode = pgEnum("payment_mode", ["mock", "sandbox", "production"]);
export const paymentStatus = pgEnum("payment_status", [
  "pending",
  "succeeded",
  "failed",
  "expired",
  "refunded",
]);
export const refundStatus = pgEnum("refund_status", ["requested", "approved", "rejected", "completed"]);

// ───────────────────────── Users ─────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  phone: text("phone"),
  passwordHash: text("password_hash"),
  role: userRole("role").notNull().default("customer"),
  isBlocked: boolean("is_blocked").notNull().default(false),
  /** Null = chưa xác minh email (chưa được đặt tour). Tài khoản Google được coi là đã xác minh. */
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  /** Tăng lên khi đổi/khôi phục mật khẩu → mọi phiên đăng nhập cũ hết hiệu lực. */
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: createdAt(),
});

// ───────────────────────── Catalog ─────────────────────────

export const destinations = pgTable("destinations", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  coverImage: text("cover_image"),
});

export const hotels = pgTable("hotels", {
  id: uuid("id").primaryKey().defaultRandom(),
  destinationId: uuid("destination_id")
    .notNull()
    .references(() => destinations.id),
  name: text("name").notNull(),
  stars: integer("stars"),
  address: text("address"),
  description: text("description"),
});

export const tours = pgTable(
  "tours",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    category: tourCategory("category").notNull(),
    destinationId: uuid("destination_id")
      .notNull()
      .references(() => destinations.id),
    hotelId: uuid("hotel_id").references(() => hotels.id),
    durationDays: integer("duration_days").notNull(),
    coverImage: text("cover_image").notNull(),
    isPublished: boolean("is_published").notNull().default(false),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tours_destination_idx").on(t.destinationId)],
);

export const tourImages = pgTable("tour_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  tourId: uuid("tour_id")
    .notNull()
    .references(() => tours.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const tourItineraryDays = pgTable(
  "tour_itinerary_days",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tourId: uuid("tour_id")
      .notNull()
      .references(() => tours.id, { onDelete: "cascade" }),
    dayNumber: integer("day_number").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
  },
  (t) => [uniqueIndex("itinerary_tour_day_uq").on(t.tourId, t.dayNumber)],
);

/** Mỗi tour có nhiều ngày khởi hành, mỗi ngày có giá và số chỗ riêng. */
export const tourDepartures = pgTable(
  "tour_departures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tourId: uuid("tour_id")
      .notNull()
      .references(() => tours.id, { onDelete: "cascade" }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    pricePerPerson: money("price_per_person").notNull(),
    capacity: integer("capacity").notNull(),
    /** Số chỗ đang bị giữ (đơn chờ thanh toán + đơn đã trả). */
    seatsHeld: integer("seats_held").notNull().default(0),
    status: departureStatus("status").notNull().default("open"),
  },
  (t) => [
    index("departures_tour_idx").on(t.tourId, t.startDate),
    check("departures_seats_ck", sql`${t.seatsHeld} >= 0 AND ${t.seatsHeld} <= ${t.capacity}`),
    check("departures_dates_ck", sql`${t.endDate} >= ${t.startDate}`),
    check("departures_price_ck", sql`${t.pricePerPerson} > 0`),
  ],
);

// ───────────────────────── Vouchers ─────────────────────────

export const vouchers = pgTable(
  "vouchers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    description: text("description"),
    /** Giảm theo %, ví dụ 10 = 10%. Dùng một trong hai: percentOff hoặc amountOff. */
    percentOff: integer("percent_off"),
    amountOff: money("amount_off"),
    /** Trần giảm tối đa khi giảm theo %. */
    maxDiscount: money("max_discount"),
    minOrderAmount: money("min_order_amount").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      "vouchers_kind_ck",
      sql`(${t.percentOff} IS NOT NULL AND ${t.amountOff} IS NULL AND ${t.percentOff} BETWEEN 1 AND 100)
       OR (${t.percentOff} IS NULL AND ${t.amountOff} IS NOT NULL AND ${t.amountOff} > 0)`,
    ),
    check("vouchers_usage_ck", sql`${t.usageLimit} IS NULL OR ${t.usedCount} <= ${t.usageLimit}`),
  ],
);

// ───────────────────────── Bookings ─────────────────────────

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Mã đơn hiển thị cho khách, đồng thời là nội dung chuyển khoản. */
    code: text("code").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    departureId: uuid("departure_id")
      .notNull()
      .references(() => tourDepartures.id),
    travelers: integer("travelers").notNull(),
    unitPrice: money("unit_price").notNull(),
    subtotal: money("subtotal").notNull(),
    groupDiscount: money("group_discount").notNull().default(0),
    voucherDiscount: money("voucher_discount").notNull().default(0),
    total: money("total").notNull(),
    voucherId: uuid("voucher_id").references(() => vouchers.id),
    status: bookingStatus("status").notNull().default("PENDING_PAYMENT"),
    contactName: text("contact_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    contactEmail: text("contact_email").notNull(),
    pickupAddress: text("pickup_address"),
    note: text("note"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("bookings_user_idx").on(t.userId, t.createdAt),
    index("bookings_status_expires_idx").on(t.status, t.expiresAt),
    check("bookings_travelers_ck", sql`${t.travelers} > 0`),
    check("bookings_total_ck", sql`${t.total} >= 0`),
  ],
);

export const bookingTravelers = pgTable("booking_travelers", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  dateOfBirth: date("date_of_birth"),
});

export const voucherRedemptions = pgTable("voucher_redemptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  voucherId: uuid("voucher_id")
    .notNull()
    .references(() => vouchers.id),
  bookingId: uuid("booking_id")
    .notNull()
    .unique()
    .references(() => bookings.id),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  createdAt: createdAt(),
});

// ───────────────────────── Payments ─────────────────────────

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Mã tham chiếu gửi sang cổng (vnp_TxnRef...). Chỉ chữ và số. */
    ref: text("ref").notNull().unique(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id),
    provider: paymentProvider("provider").notNull(),
    mode: paymentMode("mode").notNull(),
    amount: money("amount").notNull(),
    status: paymentStatus("status").notNull().default("pending"),
    /** Mã giao dịch phía cổng — unique theo cổng để chống xử lý callback trùng. */
    providerTxnId: text("provider_txn_id"),
    rawPayload: jsonb("raw_payload"),
    createdAt: createdAt(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("payments_provider_txn_uq").on(t.provider, t.providerTxnId),
    index("payments_booking_idx").on(t.bookingId),
  ],
);

export const refunds = pgTable("refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id),
  paymentId: uuid("payment_id")
    .notNull()
    .references(() => payments.id),
  amount: money("amount").notNull(),
  reason: text("reason").notNull(),
  status: refundStatus("status").notNull().default("requested"),
  processedBy: uuid("processed_by").references(() => users.id),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: createdAt(),
});

// ───────────────────────── After booking ─────────────────────────

export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id")
    .notNull()
    .unique()
    .references(() => bookings.id),
  code: text("code").notNull().unique(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  /** Thời điểm hướng dẫn viên quét QR xác nhận khách đã có mặt. */
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  checkedInBy: uuid("checked_in_by").references(() => users.id),
});

/** Mỗi đơn đã hoàn thành được review đúng một lần. */
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .unique()
      .references(() => bookings.id),
    tourId: uuid("tour_id")
      .notNull()
      .references(() => tours.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    /** Admin ẩn review vi phạm (spam, xúc phạm...). Review ẩn không tính vào điểm trung bình. */
    isHidden: boolean("is_hidden").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [check("reviews_rating_ck", sql`${t.rating} BETWEEN 1 AND 5`), index("reviews_tour_idx").on(t.tourId)],
);

export const wishlists = pgTable(
  "wishlists",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tourId: uuid("tour_id")
      .notNull()
      .references(() => tours.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.tourId] })],
);

// ───────────────────────── Email & khôi phục mật khẩu ─────────────────────────

export const emailStatus = pgEnum("email_status", ["sent", "failed", "logged"]);

/** Nhật ký mọi email đã gửi. Khi dev (EMAIL_DRIVER=console) dùng làm hộp thư xem tại /dev/mailbox. */
export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    to: text("to").notNull(),
    subject: text("subject").notNull(),
    template: text("template").notNull(),
    html: text("html").notNull(),
    status: emailStatus("status").notNull(),
    provider: text("provider").notNull(),
    providerId: text("provider_id"),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [index("email_logs_created_idx").on(t.createdAt)],
);

/** Mã OTP khôi phục mật khẩu. Chỉ lưu hash, giới hạn số lần nhập sai. */
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("password_reset_user_idx").on(t.userId, t.createdAt)],
);

/**
 * Bộ đếm giới hạn tần suất (cửa sổ cố định), lưu trong DB để đúng cả khi chạy nhiều instance/serverless.
 * key ví dụ: "login:email:a@b.vn", "login:ip:1.2.3.4"
 */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  data: jsonb("data"),
  createdAt: createdAt(),
});

// ───────────────────────── Relations ─────────────────────────

export const destinationsRelations = relations(destinations, ({ many }) => ({
  tours: many(tours),
  hotels: many(hotels),
}));

export const hotelsRelations = relations(hotels, ({ one }) => ({
  destination: one(destinations, { fields: [hotels.destinationId], references: [destinations.id] }),
}));

export const toursRelations = relations(tours, ({ one, many }) => ({
  destination: one(destinations, { fields: [tours.destinationId], references: [destinations.id] }),
  hotel: one(hotels, { fields: [tours.hotelId], references: [hotels.id] }),
  images: many(tourImages),
  itinerary: many(tourItineraryDays),
  departures: many(tourDepartures),
  reviews: many(reviews),
}));

export const tourImagesRelations = relations(tourImages, ({ one }) => ({
  tour: one(tours, { fields: [tourImages.tourId], references: [tours.id] }),
}));

export const tourItineraryRelations = relations(tourItineraryDays, ({ one }) => ({
  tour: one(tours, { fields: [tourItineraryDays.tourId], references: [tours.id] }),
}));

export const tourDeparturesRelations = relations(tourDepartures, ({ one, many }) => ({
  tour: one(tours, { fields: [tourDepartures.tourId], references: [tours.id] }),
  bookings: many(bookings),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  user: one(users, { fields: [bookings.userId], references: [users.id] }),
  departure: one(tourDepartures, { fields: [bookings.departureId], references: [tourDepartures.id] }),
  voucher: one(vouchers, { fields: [bookings.voucherId], references: [vouchers.id] }),
  travelersList: many(bookingTravelers),
  payments: many(payments),
  ticket: one(tickets),
  review: one(reviews),
}));

export const bookingTravelersRelations = relations(bookingTravelers, ({ one }) => ({
  booking: one(bookings, { fields: [bookingTravelers.bookingId], references: [bookings.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  booking: one(bookings, { fields: [payments.bookingId], references: [bookings.id] }),
}));

export const ticketsRelations = relations(tickets, ({ one }) => ({
  booking: one(bookings, { fields: [tickets.bookingId], references: [bookings.id] }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  tour: one(tours, { fields: [reviews.tourId], references: [tours.id] }),
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
  booking: one(bookings, { fields: [reviews.bookingId], references: [bookings.id] }),
}));

export type User = typeof users.$inferSelect;
export type Tour = typeof tours.$inferSelect;
export type TourDeparture = typeof tourDepartures.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Voucher = typeof vouchers.$inferSelect;
