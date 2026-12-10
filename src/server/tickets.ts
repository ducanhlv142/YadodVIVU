import { and, eq, isNull } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "@/db";
import { auditLogs, bookings, tickets, tourDepartures, tours, users } from "@/db/schema";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";

/** Nội dung QR trên vé: link check-in cho hướng dẫn viên (mở bằng camera điện thoại). */
export function checkinUrl(ticketCode: string) {
  return `${env().APP_URL}/admin/checkin/${encodeURIComponent(ticketCode)}`;
}

export async function ticketQrPng(ticketCode: string) {
  return QRCode.toBuffer(checkinUrl(ticketCode), { type: "png", width: 360, margin: 1, errorCorrectionLevel: "M" });
}

export async function ticketQrDataUrl(ticketCode: string) {
  return QRCode.toDataURL(checkinUrl(ticketCode), { width: 360, margin: 1, errorCorrectionLevel: "M" });
}

export const TICKET_CODE_RE = /^TK-[A-Z0-9]{10}$/;

export async function getTicketForCheckin(code: string) {
  if (!TICKET_CODE_RE.test(code)) return null;
  const [row] = await db
    .select({
      code: tickets.code,
      checkedInAt: tickets.checkedInAt,
      checkedInBy: users.name,
      bookingCode: bookings.code,
      status: bookings.status,
      contactName: bookings.contactName,
      contactPhone: bookings.contactPhone,
      travelers: bookings.travelers,
      startDate: tourDepartures.startDate,
      endDate: tourDepartures.endDate,
      tourTitle: tours.title,
    })
    .from(tickets)
    .innerJoin(bookings, eq(bookings.id, tickets.bookingId))
    .innerJoin(tourDepartures, eq(tourDepartures.id, bookings.departureId))
    .innerJoin(tours, eq(tours.id, tourDepartures.tourId))
    .leftJoin(users, eq(users.id, tickets.checkedInBy))
    .where(eq(tickets.code, code));
  return row ?? null;
}

/** Check-in: chỉ vé của đơn còn hiệu lực, mỗi vé một lần (câu UPDATE có điều kiện → không check-in trùng). */
export async function checkInTicket(adminId: string, code: string, now = new Date()) {
  const t = await getTicketForCheckin(code);
  if (!t) throw new AppError("NOT_FOUND", "Không tìm thấy vé");
  if (t.status !== "PAID" && t.status !== "COMPLETED") {
    throw new AppError("VALIDATION", "Vé không còn hiệu lực (đơn đã huỷ hoặc đang hoàn tiền)");
  }
  const [row] = await db
    .update(tickets)
    .set({ checkedInAt: now, checkedInBy: adminId })
    .where(and(eq(tickets.code, code), isNull(tickets.checkedInAt)))
    .returning({ id: tickets.id });
  if (!row) throw new AppError("VALIDATION", "Vé này đã được check-in trước đó");
  await db.insert(auditLogs).values({ actorId: adminId, action: "ticket.checkin", entity: "ticket", entityId: row.id, data: { code } });
}
