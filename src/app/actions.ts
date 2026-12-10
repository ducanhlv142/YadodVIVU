"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { env } from "@/lib/env";
import { toFormState, type FormState } from "@/lib/form-state";
import { MockGateway } from "@/lib/payments/mock";
import { currentUser, requireAdmin, requireUser } from "@/lib/session";
import { cancelBooking, completeRefund, createBooking } from "@/server/bookings";
import { processNotification, startPayment } from "@/server/payments";
import { changePassword, requestPasswordReset, resetPassword, updateProfile } from "@/server/account";
import { createReview } from "@/server/reviews";
import { check, clientIp as ipFrom, hit, keys as rlKeys, minutesText, POLICIES } from "@/server/rate-limit";
import { registerUser } from "@/server/users";
import { sendVerificationEmail } from "@/server/verification";
import { toggleWishlist } from "@/server/wishlist";
import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export type { FormState } from "@/lib/form-state";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1";
}

// ───────────── Auth ─────────────

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const ip = ipFrom(await headers());
  if (ip) {
    const r = await hit(rlKeys.registerIp(ip), POLICIES.registerIp);
    if (!r.allowed) return { error: `Tạo quá nhiều tài khoản. Thử lại sau ${minutesText(r.retryAfterSec)}.` };
  }
  try {
    await registerUser(Object.fromEntries(form) as Record<string, string> as never);
  } catch (e) {
    return toFormState(e);
  }
  await signIn("credentials", { email: form.get("email"), password: form.get("password"), redirectTo: "/" });
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const callbackUrl = String(form.get("callbackUrl") || "/");
  try {
    await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      // Chỉ cho redirect nội bộ, chống open-redirect
      redirectTo: callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/",
    });
  } catch (e) {
    if (e instanceof AuthError) {
      // Báo rõ khi đã bị tạm khoá vì sai quá nhiều lần
      const locked = await check(rlKeys.loginEmail(String(form.get("email") ?? "")), POLICIES.loginEmail);
      if (!locked.allowed) return { error: `Sai mật khẩu quá nhiều lần. Thử lại sau ${minutesText(locked.retryAfterSec)} hoặc dùng "Quên mật khẩu".` };
      return { error: "Email hoặc mật khẩu không đúng" };
    }
    throw e; // redirect của Next.js cũng là một exception — phải ném lại
  }
}

// ───────────── Booking ─────────────

export async function createBookingAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect(`/login?callbackUrl=/book/${form.get("departureId")}`);
  let code: string;
  try {
    const b = await createBooking(user.id, Object.fromEntries(form) as never);
    code = b.code;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/bookings/${code}`);
}

export async function startPaymentAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const code = String(form.get("code"));
  let target: string;
  try {
    const { result } = await startPayment({
      userId: user.id,
      bookingCode: code,
      provider: String(form.get("provider")),
      clientIp: await clientIp(),
    });
    target = result.kind === "redirect" ? result.url : `/bookings/${code}/transfer`;
  } catch (e) {
    return toFormState(e);
  }
  redirect(target);
}

export async function cancelBookingAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const code = String(form.get("code"));
  try {
    await cancelBooking(user.id, code);
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/bookings/${code}`);
  return undefined;
}

// ───────────── Cổng mock (chỉ chạy khi PAYMENT_MODE=mock) ─────────────

export async function mockPayAction(form: FormData) {
  const e = env();
  if (e.PAYMENT_MODE !== "mock") throw new Error("Cổng mock chỉ dùng trong chế độ mock");
  const user = await requireUser();
  const ref = String(form.get("ref"));
  const outcome = form.get("outcome") === "success" ? "success" : "failed";
  const [p] = await db
    .select({ amount: payments.amount, userId: bookings.userId })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .where(eq(payments.ref, ref));
  if (!p || p.userId !== user.id) throw new Error("Không tìm thấy giao dịch");

  // Đi đúng đường của cổng thật: tạo callback có chữ ký → processNotification xác thực
  const gw = new MockGateway(e.AUTH_SECRET, e.APP_URL);
  const body = gw.sign({ ref, outcome, amount: p.amount, txnId: `MOCK-${ref}-${outcome}` });
  const res = await processNotification("mock", { query: new URLSearchParams(), headers: new Headers(), body });
  redirect(`/bookings/${res.bookingCode}?payment=${res.outcome}`);
}

// ───────────── Admin ─────────────

export async function completeRefundAction(form: FormData) {
  const admin = await requireAdmin();
  await completeRefund(admin.id, String(form.get("refundId")));
  revalidatePath("/admin");
}

// ───────────── Tài khoản: quên mật khẩu, hồ sơ, Google ─────────────

export async function requestResetAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const ip = ipFrom(await headers());
  if (ip) {
    const r = await hit(rlKeys.resetIp(ip), POLICIES.resetIp);
    if (!r.allowed) return { error: `Yêu cầu quá nhiều lần. Thử lại sau ${minutesText(r.retryAfterSec)}.` };
  }
  try {
    await requestPasswordReset(email);
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/reset-password?email=${encodeURIComponent(email.trim().toLowerCase())}&sent=1`);
}

export async function resetPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  try {
    await resetPassword(Object.fromEntries(form));
  } catch (e) {
    return toFormState(e);
  }
  redirect("/login?reset=1");
}

export async function updateProfileAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/account");
  try {
    await updateProfile(user.id, Object.fromEntries(form));
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/account");
  return { ok: "Đã lưu thông tin" };
}

export async function changePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/account");
  try {
    await changePassword(user.id, Object.fromEntries(form));
  } catch (e) {
    return toFormState(e);
  }
  // Mọi phiên (kể cả phiên này) đã hết hiệu lực → đăng nhập lại bằng mật khẩu mới
  await signOut({ redirect: false });
  redirect("/login?changed=1");
}

export async function googleSignInAction(form: FormData) {
  const cb = String(form.get("callbackUrl") || "/");
  await signIn("google", { redirectTo: cb.startsWith("/") && !cb.startsWith("//") ? cb : "/" });
}

// ───────────── Đánh giá & yêu thích ─────────────

export async function createReviewAction(code: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(`/bookings/${code}`);
  try {
    await createReview(user.id, code, Object.fromEntries(form));
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/bookings/${code}`);
  revalidatePath("/tours", "layout");
  return { ok: "Cảm ơn bạn đã đánh giá!" };
}

/** Trả về trạng thái mới; chưa đăng nhập thì báo để client chuyển sang trang đăng nhập. */
export async function toggleWishlistAction(tourId: string): Promise<{ wished?: boolean; login?: boolean; error?: string }> {
  const user = await currentUser();
  if (!user) return { login: true };
  try {
    const wished = await toggleWishlist(user.id, tourId);
    revalidatePath("/wishlist");
    return { wished };
  } catch (e) {
    return { error: toFormState(e)?.error };
  }
}

// ───────────── Xác minh email ─────────────

export async function resendVerificationAction(_: FormState): Promise<FormState> {
  const user = await requireUser();
  try {
    const r = await sendVerificationEmail(user.id);
    if (r.alreadyVerified) return { ok: "Email đã được xác minh." };
  } catch (e) {
    return toFormState(e);
  }
  return { ok: `Đã gửi lại email xác minh tới ${user.email}` };
}
