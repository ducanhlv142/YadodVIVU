import { db } from "@/db";
import { emailLogs } from "@/db/schema";
import { env } from "@/lib/env";

/**
 * Gửi email.
 * - console : không gửi đi, chỉ lưu vào email_logs (xem tại /dev/mailbox) — dùng khi dev
 * - resend  : gửi thật qua Resend REST API
 * Không bao giờ ném lỗi: lỗi gửi mail không được làm hỏng thanh toán hay đặt tour.
 */

export type EmailMessage = { to: string; subject: string; html: string; template: string };

export async function sendEmail(msg: EmailMessage): Promise<{ ok: boolean; error?: string }> {
  const e = env();
  let status: "sent" | "failed" | "logged" = "logged";
  let providerId: string | null = null;
  let error: string | null = null;

  if (e.EMAIL_DRIVER === "resend") {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: e.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html }),
      });
      const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (res.ok) {
        status = "sent";
        providerId = json.id ?? null;
      } else {
        status = "failed";
        error = json.message ?? `HTTP ${res.status}`;
      }
    } catch (err) {
      status = "failed";
      error = err instanceof Error ? err.message : String(err);
    }
  } else if (e.NODE_ENV === "development") {
    console.info(`[email] → ${msg.to}: ${msg.subject} (xem tại /dev/mailbox)`);
  }

  try {
    await db.insert(emailLogs).values({ ...msg, status, provider: e.EMAIL_DRIVER, providerId, error });
  } catch (err) {
    console.error("[email] không ghi được nhật ký", err);
  }
  if (status === "failed") console.error(`[email] gửi thất bại tới ${msg.to}: ${error}`);
  return { ok: status !== "failed", error: error ?? undefined };
}
