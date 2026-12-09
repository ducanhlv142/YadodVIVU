import { createHmac, timingSafeEqual } from "node:crypto";

export function hmacHex(algorithm: "sha256" | "sha512", secret: string, data: string): string {
  return createHmac(algorithm, secret).update(data, "utf8").digest("hex");
}

/** So sánh chuỗi chống timing attack. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
