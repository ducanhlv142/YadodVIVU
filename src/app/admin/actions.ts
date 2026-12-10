"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toFormState, type FormState } from "@/lib/form-state";
import { requireAdmin } from "@/lib/session";
import { saveImage } from "@/lib/storage";
import * as admin from "@/server/admin";
import { setReviewHidden } from "@/server/reviews";
import { checkInTicket } from "@/server/tickets";
import { cancelDeparture } from "@/server/bookings";

/**
 * Server Actions của trang quản trị.
 * Mỗi action tự gọi requireAdmin() — không dựa vào việc trang đã kiểm tra quyền.
 */

const data = (form: FormData) => Object.fromEntries(form);

/** Bọc action: kiểm tra quyền, bắt lỗi thành FormState, revalidate các trang liên quan. */
async function run(paths: string[], fn: (adminId: string) => Promise<unknown>, ok = "Đã lưu"): Promise<FormState> {
  const me = await requireAdmin();
  try {
    await fn(me.id);
  } catch (e) {
    return toFormState(e);
  }
  for (const p of paths) revalidatePath(p);
  return { ok };
}

// ───────────── Ảnh ─────────────

export async function uploadImageAction(form: FormData): Promise<{ url?: string; error?: string }> {
  await requireAdmin();
  try {
    return { url: await saveImage(form.get("file") as File) };
  } catch (e) {
    return { error: toFormState(e)?.error };
  }
}

// ───────────── Tour ─────────────

export async function createTourAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  let id: string;
  try {
    id = (await admin.createTour(me.id, data(form))).id;
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/admin/tours");
  redirect(`/admin/tours/${id}?created=1`);
}

export async function updateTourAction(id: string, _: FormState, form: FormData) {
  return run(["/admin/tours", `/admin/tours/${id}`, "/", "/tours"], (a) => admin.updateTour(a, id, data(form)));
}

export async function deleteTourAction(id: string, _: FormState) {
  const me = await requireAdmin();
  try {
    await admin.softDeleteTour(me.id, id);
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/admin/tours");
  revalidatePath("/tours");
  redirect("/admin/tours");
}

export async function saveItineraryAction(tourId: string, _: FormState, form: FormData) {
  return run([`/admin/tours/${tourId}`], (a) => {
    let days: unknown;
    try {
      days = JSON.parse(String(form.get("days") ?? "[]"));
    } catch {
      days = [];
    }
    return admin.saveItinerary(a, tourId, days);
  }, "Đã lưu lịch trình");
}

export async function addTourImageAction(tourId: string, _: FormState, form: FormData) {
  return run([`/admin/tours/${tourId}`], (a) => admin.addTourImage(a, tourId, String(form.get("url") ?? "")), "Đã thêm ảnh");
}

export async function removeTourImageAction(tourId: string, imageId: string, _: FormState) {
  return run([`/admin/tours/${tourId}`], (a) => admin.removeTourImage(a, imageId), "Đã xoá ảnh");
}

export async function setCoverAction(tourId: string, imageId: string, _: FormState) {
  return run([`/admin/tours/${tourId}`, "/", "/tours"], (a) => admin.setCoverFromImage(a, imageId), "Đã đổi ảnh bìa");
}

// ───────────── Lịch khởi hành ─────────────

export async function createDepartureAction(tourId: string, _: FormState, form: FormData) {
  return run([`/admin/tours/${tourId}`, "/tours"], (a) => admin.createDeparture(a, tourId, data(form)), "Đã thêm lịch khởi hành");
}

export async function updateDepartureAction(tourId: string, id: string, _: FormState, form: FormData) {
  return run([`/admin/tours/${tourId}`, "/tours"], (a) => admin.updateDeparture(a, id, data(form)));
}

export async function deleteDepartureAction(tourId: string, id: string, _: FormState) {
  return run([`/admin/tours/${tourId}`], (a) => admin.deleteDeparture(a, id), "Đã xoá");
}

// ───────────── Điểm đến & khách sạn ─────────────

export async function saveDestinationAction(id: string | null, _: FormState, form: FormData) {
  return run(["/admin/destinations", "/"], (a) => admin.saveDestination(a, id, data(form)));
}

export async function deleteDestinationAction(id: string, _: FormState) {
  return run(["/admin/destinations"], (a) => admin.deleteDestination(a, id), "Đã xoá");
}

export async function saveHotelAction(id: string | null, _: FormState, form: FormData) {
  return run(["/admin/destinations"], (a) => admin.saveHotel(a, id, data(form)));
}

export async function deleteHotelAction(id: string, _: FormState) {
  return run(["/admin/destinations"], (a) => admin.deleteHotel(a, id), "Đã xoá");
}

// ───────────── Voucher ─────────────

export async function saveVoucherAction(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const res = await run(["/admin/vouchers"], (a) => admin.saveVoucher(a, id, data(form)));
  if (!id && res?.ok) redirect("/admin/vouchers?created=1");
  return res;
}

export async function toggleVoucherAction(id: string, _: FormState) {
  return run(["/admin/vouchers"], (a) => admin.toggleVoucher(a, id), "Đã cập nhật");
}

// ───────────── Người dùng & đơn ─────────────

export async function setUserBlockedAction(userId: string, blocked: boolean, _: FormState) {
  return run(["/admin/users"], (a) => admin.setUserBlocked(a, userId, blocked), blocked ? "Đã khoá" : "Đã mở khoá");
}

export async function setUserRoleAction(userId: string, role: "customer" | "admin", _: FormState) {
  return run(["/admin/users"], (a) => admin.setUserRole(a, userId, role), "Đã đổi quyền");
}

export async function markCompletedAction(code: string, _: FormState) {
  return run(["/admin/bookings"], (a) => admin.markBookingCompleted(a, code), "Đã đánh dấu hoàn thành");
}

// ───────────── Check-in vé ─────────────

export async function checkInAction(code: string, _: FormState) {
  return run([`/admin/checkin/${code}`], (a) => checkInTicket(a, code), "✓ Đã check-in");
}

// ───────────── Kiểm duyệt đánh giá ─────────────

export async function setReviewHiddenAction(id: string, hidden: boolean, _: FormState) {
  return run(["/admin/reviews", "/tours"], (a) => setReviewHidden(a, id, hidden), hidden ? "Đã ẩn" : "Đã hiện");
}

export async function cancelDepartureAction(tourId: string, departureId: string, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  let r: { cancelled: number; refundRequested: number };
  try {
    r = await cancelDeparture(me.id, departureId, String(form.get("reason") ?? ""));
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/admin/tours/${tourId}`);
  revalidatePath("/admin");
  return { ok: `Đã huỷ lịch: ${r.cancelled} đơn chưa trả đã huỷ, ${r.refundRequested} đơn cần hoàn tiền (xem ở Tổng quan).` };
}
