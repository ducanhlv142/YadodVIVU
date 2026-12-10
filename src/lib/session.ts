import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";

/**
 * User hiện tại, đối chiếu lại với DB (mỗi request 1 lần nhờ cache):
 * tài khoản bị khoá / bị xoá / vừa đổi mật khẩu thì coi như chưa đăng nhập, quyền admin bị thu hồi có hiệu lực ngay.
 */
export const currentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      isBlocked: users.isBlocked,
      sessionVersion: users.sessionVersion,
      emailVerified: sql<boolean>`${users.emailVerifiedAt} IS NOT NULL`,
      hasPassword: sql<boolean>`${users.passwordHash} IS NOT NULL`,
    })
    .from(users)
    .where(eq(users.id, session.user.id));
  // Đổi/khôi phục mật khẩu làm tăng sessionVersion → phiên cũ (JWT cũ) bị coi là đăng xuất
  if (!row || row.isBlocked || row.sessionVersion !== (session.user.sv ?? 0)) return null;
  return row;
});

/** Bắt buộc đăng nhập — dùng trong Server Component / Server Action. */
export async function requireUser(callbackUrl = "/") {
  const user = await currentUser();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return user;
}

/** Bắt buộc là admin (role lấy từ DB, không chỉ tin JWT). */
export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/");
  return user;
}
