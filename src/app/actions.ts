"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn } from "@/auth";
import { env } from "@/lib/env";
import { isAppError } from "@/lib/errors";
import { MockGateway } from "@/lib/payments/mock";
import { currentUser, requireAdmin, requireUser } from "@/lib/session";
import { cancelBooking, completeRefund, createBooking } from "@/server/bookings";
import { processNotification, startPayment } from "@/server/payments";
import { registerUser } from "@/server/users";
import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export type FormState = { error?: string; fieldErrors?: Record<string, string[] | undefined> } | undefined;

function toFormState(e: unknown): FormState {
  if (e instanceof z.ZodError) return { error: "Vui lòng kiểm tra lại thông tin", fieldErrors: z.flattenError(e).fieldErrors };
  if (isAppError(e)) return { error: e.message };
  console.error(e);
  return { error: "Có lỗi xảy ra, vui lòng thử lại" };
}

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1";
}

// ───────────── Auth ─────────────

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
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
    if (e instanceof AuthError) return { error: "Email hoặc mật khẩu không đúng" };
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
