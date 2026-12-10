import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { tours, wishlists } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { listTours } from "./queries";

/** Bật/tắt yêu thích. Trả về trạng thái mới. */
export async function toggleWishlist(userId: string, tourId: string): Promise<boolean> {
  const removed = await db
    .delete(wishlists)
    .where(and(eq(wishlists.userId, userId), eq(wishlists.tourId, tourId)))
    .returning();
  if (removed.length) return false;
  const [tour] = await db
    .select({ id: tours.id })
    .from(tours)
    .where(and(eq(tours.id, tourId), eq(tours.isPublished, true), isNull(tours.deletedAt)));
  if (!tour) throw new AppError("NOT_FOUND", "Không tìm thấy tour");
  await db.insert(wishlists).values({ userId, tourId }).onConflictDoNothing();
  return true;
}

export async function wishlistIds(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const rows = await db.select({ id: wishlists.tourId }).from(wishlists).where(eq(wishlists.userId, userId));
  return new Set(rows.map((r) => r.id));
}

/** Tour đã yêu thích, theo thứ tự lưu gần nhất. Tour hết lịch vẫn hiện (để khách biết). */
export async function listWishlistTours(userId: string) {
  const saved = await db
    .select({ id: wishlists.tourId })
    .from(wishlists)
    .innerJoin(tours, eq(tours.id, wishlists.tourId))
    .where(and(eq(wishlists.userId, userId), eq(tours.isPublished, true), isNull(tours.deletedAt)))
    .orderBy(desc(wishlists.createdAt));
  if (!saved.length) return [];
  const all = await listTours({ includeSoldOut: true });
  const byId = new Map(all.map((t) => [t.id, t]));
  return saved.map((s) => byId.get(s.id)).filter((t): t is NonNullable<typeof t> => Boolean(t));
}
