import { randomInt } from "node:crypto";

// Bỏ các ký tự dễ nhầm: 0/O, 1/I/L
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Sinh chuỗi ngẫu nhiên bằng CSPRNG (bản cũ dùng java.util.Random). */
export function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** Mã đơn, cũng dùng làm nội dung chuyển khoản: YDV + 8 ký tự. */
export function newBookingCode(prefix = "YDV") {
  return `${prefix}${randomCode(8)}`;
}

export const newPaymentRef = () => randomCode(16);
export const newTicketCode = () => `TK-${randomCode(10)}`;
