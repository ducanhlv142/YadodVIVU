import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";

export async function currentUser() {
  const session = await auth();
  return session?.user ?? null;
}

/** Bắt buộc đăng nhập — dùng trong Server Component / Server Action. */
export async function requireUser(callbackUrl = "/") {
  const user = await currentUser();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return user;
}

/**
 * Bắt buộc là admin. Kiểm tra lại role trong DB (không chỉ tin JWT)
 * để thu hồi quyền / khoá tài khoản có hiệu lực ngay.
 */
export async function requireAdmin() {
  const user = await requireUser("/admin");
  const [row] = await db
    .select({ role: users.role, isBlocked: users.isBlocked })
    .from(users)
    .where(eq(users.id, user.id));
  if (!row || row.role !== "admin" || row.isBlocked) redirect("/");
  return user;
}
