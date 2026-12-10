import { TICKET_CODE_RE, ticketQrPng } from "@/server/tickets";

/** Ảnh QR của vé — dùng trong email (Gmail chặn ảnh data: URI nên cần link thật). */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!TICKET_CODE_RE.test(code)) return new Response("Not found", { status: 404 });
  const png = await ticketQrPng(code);
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
