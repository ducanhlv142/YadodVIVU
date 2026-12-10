import { formatVnd } from "@/lib/pricing";

/**
 * Mẫu email HTML. Dùng bảng + inline style để hiển thị ổn trên Gmail/Outlook.
 * Mọi dữ liệu người dùng nhập đều được escape.
 */

export function esc(s: string | number | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const BRAND = "#0b8a73";

function layout(title: string, body: string, appUrl: string) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f7f4ee;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f1f2e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:${BRAND};padding:20px 28px;color:#fff;font-size:20px;font-weight:800">Yadod<span style="opacity:.8">VIVU</span></td></tr>
<tr><td style="padding:28px">${body}</td></tr>
<tr><td style="padding:16px 28px;background:#fafafa;color:#888;font-size:12px">Email tự động từ <a href="${esc(appUrl)}" style="color:${BRAND}">YadodVIVU</a>. Vui lòng không trả lời email này.</td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string) {
  return `<a href="${esc(href)}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">${esc(label)}</a>`;
}

function row(label: string, value: string) {
  return `<tr><td style="padding:6px 0;color:#666">${esc(label)}</td><td style="padding:6px 0;text-align:right;font-weight:600">${value}</td></tr>`;
}

export type BookingEmailData = {
  appUrl: string;
  contactName: string;
  code: string;
  tourTitle: string;
  startDate: string;
  endDate: string;
  travelers: number;
  total: number;
};

const vnDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

export function bookingPaidEmail(b: BookingEmailData & { ticketCode: string }) {
  const qr = `${b.appUrl}/api/tickets/${encodeURIComponent(b.ticketCode)}/qr`;
  const body = `
<h1 style="margin:0 0 8px;font-size:22px">Thanh toán thành công 🎉</h1>
<p style="margin:0 0 20px;color:#555">Chào ${esc(b.contactName)}, đơn <b>${esc(b.code)}</b> đã được xác nhận. Dưới đây là vé điện tử của bạn.</p>
<table role="presentation" width="100%" style="border:2px dashed ${BRAND};border-radius:12px;background:#eefbf7"><tr>
<td style="padding:16px"><div style="font-size:11px;letter-spacing:2px;color:${BRAND};font-weight:700">VÉ ĐIỆN TỬ</div>
<div style="font-family:monospace;font-size:22px;font-weight:800;letter-spacing:1px;white-space:nowrap">${esc(b.ticketCode)}</div>
<div style="font-size:13px;color:#555">Xuất trình mã QR cho hướng dẫn viên khi khởi hành</div></td>
<td width="132" style="padding:12px"><img src="${esc(qr)}" width="120" height="120" alt="QR ${esc(b.ticketCode)}" style="display:block;background:#fff;border-radius:8px"></td>
</tr></table>
<table role="presentation" width="100%" style="margin:20px 0;font-size:14px">
${row("Tour", esc(b.tourTitle))}
${row("Khởi hành", `${vnDate(b.startDate)} → ${vnDate(b.endDate)}`)}
${row("Số khách", String(b.travelers))}
${row("Đã thanh toán", esc(formatVnd(b.total)))}
</table>
${button(`${b.appUrl}/bookings/${encodeURIComponent(b.code)}`, "Xem chi tiết đơn")}`;
  return { subject: `[YadodVIVU] Vé điện tử đơn ${b.code}`, html: layout("Vé điện tử", body, b.appUrl), template: "booking_paid" };
}

export function refundRequestedEmail(b: BookingEmailData & { refundAmount: number; reason: string }) {
  const body = `
<h1 style="margin:0 0 8px;font-size:22px">Đã nhận yêu cầu hoàn tiền</h1>
<p style="margin:0 0 20px;color:#555">Chào ${esc(b.contactName)}, chúng tôi đã nhận yêu cầu hoàn tiền cho đơn <b>${esc(b.code)}</b>. Bộ phận hỗ trợ sẽ xử lý trong 3–5 ngày làm việc.</p>
<table role="presentation" width="100%" style="margin:0 0 20px;font-size:14px">
${row("Tour", esc(b.tourTitle))}
${row("Số tiền hoàn", esc(formatVnd(b.refundAmount)))}
${row("Lý do", esc(b.reason))}
</table>
${button(`${b.appUrl}/bookings/${encodeURIComponent(b.code)}`, "Theo dõi đơn")}`;
  return { subject: `[YadodVIVU] Yêu cầu hoàn tiền đơn ${b.code}`, html: layout("Yêu cầu hoàn tiền", body, b.appUrl), template: "refund_requested" };
}

export function refundCompletedEmail(b: BookingEmailData & { refundAmount: number }) {
  const body = `
<h1 style="margin:0 0 8px;font-size:22px">Đã hoàn tiền</h1>
<p style="margin:0 0 20px;color:#555">Chào ${esc(b.contactName)}, khoản hoàn <b>${esc(formatVnd(b.refundAmount))}</b> cho đơn <b>${esc(b.code)}</b> đã được chuyển. Tuỳ ngân hàng, tiền có thể về sau 1–3 ngày làm việc.</p>
${button(`${b.appUrl}/tours`, "Khám phá tour khác")}`;
  return { subject: `[YadodVIVU] Đã hoàn tiền đơn ${b.code}`, html: layout("Đã hoàn tiền", body, b.appUrl), template: "refund_completed" };
}

export function passwordResetEmail(p: { appUrl: string; name: string; email: string; code: string; minutes: number }) {
  const link = `${p.appUrl}/reset-password?email=${encodeURIComponent(p.email)}`;
  const body = `
<h1 style="margin:0 0 8px;font-size:22px">Mã khôi phục mật khẩu</h1>
<p style="margin:0 0 20px;color:#555">Chào ${esc(p.name)}, dùng mã dưới đây để đặt lại mật khẩu. Mã có hiệu lực trong ${p.minutes} phút.</p>
<div style="font-family:monospace;font-size:34px;font-weight:800;letter-spacing:8px;text-align:center;background:#eefbf7;border-radius:12px;padding:16px;margin:0 0 20px">${esc(p.code)}</div>
${button(link, "Đặt lại mật khẩu")}
<p style="margin:20px 0 0;color:#888;font-size:13px">Nếu bạn không yêu cầu, hãy bỏ qua email này — mật khẩu của bạn vẫn an toàn.</p>`;
  return { subject: `[YadodVIVU] Mã khôi phục mật khẩu: ${p.code}`, html: layout("Khôi phục mật khẩu", body, p.appUrl), template: "password_reset" };
}

export function reviewInviteEmail(b: { appUrl: string; contactName: string; code: string; tourTitle: string }) {
  const link = `${b.appUrl}/bookings/${encodeURIComponent(b.code)}#danh-gia`;
  const stars = [1, 2, 3, 4, 5]
    .map((n) => `<a href="${esc(link)}" style="font-size:30px;text-decoration:none;color:#f5a524">★</a>`)
    .join("");
  const body = `
<h1 style="margin:0 0 8px;font-size:22px">Chuyến đi thế nào?</h1>
<p style="margin:0 0 20px;color:#555">Chào ${esc(b.contactName)}, cảm ơn bạn đã đi <b>${esc(b.tourTitle)}</b> cùng YadodVIVU. Dành 1 phút đánh giá để giúp những du khách khác chọn tour nhé.</p>
<div style="text-align:center;margin:0 0 20px">${stars}</div>
${button(link, "Viết đánh giá")}`;
  return { subject: `[YadodVIVU] Đánh giá chuyến đi ${b.tourTitle}`, html: layout("Đánh giá chuyến đi", body, b.appUrl), template: "review_invite" };
}

export function verifyEmailEmail(p: { appUrl: string; name: string; link: string; hours: number }) {
  const body = `
<h1 style="margin:0 0 8px;font-size:22px">Xác minh email của bạn</h1>
<p style="margin:0 0 20px;color:#555">Chào ${esc(p.name)}, bấm nút dưới đây để xác minh email và bắt đầu đặt tour. Link có hiệu lực trong ${p.hours} giờ.</p>
${button(p.link, "Xác minh email")}
<p style="margin:20px 0 0;color:#888;font-size:13px">Nếu bạn không đăng ký tài khoản YadodVIVU, hãy bỏ qua email này.</p>`;
  return { subject: "[YadodVIVU] Xác minh email", html: layout("Xác minh email", body, p.appUrl), template: "verify_email" };
}

export function departureCancelledEmail(b: BookingEmailData & { reason: string; refundAmount: number; paid: boolean }) {
  const body = `
<h1 style="margin:0 0 8px;font-size:22px">Rất tiếc, chuyến đi đã bị huỷ</h1>
<p style="margin:0 0 16px;color:#555">Chào ${esc(b.contactName)}, lịch khởi hành <b>${esc(vnDate(b.startDate))}</b> của tour <b>${esc(b.tourTitle)}</b> đã bị huỷ.</p>
<p style="margin:0 0 16px;padding:12px;background:#fff7ed;border-radius:10px;color:#9a3412">Lý do: ${esc(b.reason)}</p>
${
  b.paid
    ? `<p style="margin:0 0 20px;color:#555">Bạn được <b>hoàn 100% (${esc(formatVnd(b.refundAmount))})</b>. Chúng tôi sẽ chuyển khoản trong 3–5 ngày làm việc và gửi email khi hoàn xong.</p>`
    : `<p style="margin:0 0 20px;color:#555">Đơn <b>${esc(b.code)}</b> chưa thanh toán nên đã được huỷ, bạn không mất phí.</p>`
}
${button(`${b.appUrl}/tours`, "Chọn ngày hoặc tour khác")}`;
  return { subject: `[YadodVIVU] Huỷ lịch khởi hành — đơn ${b.code}`, html: layout("Huỷ lịch khởi hành", body, b.appUrl), template: "departure_cancelled" };
}
