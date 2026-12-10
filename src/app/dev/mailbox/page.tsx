import { notFound } from "next/navigation";
import { Mailbox } from "@/components/mailbox";
import { env } from "@/lib/env";
import { currentUser } from "@/lib/session";

export const metadata = { title: "Hộp thư dev" };
export const dynamic = "force-dynamic";

/**
 * Hộp thư khi dev (EMAIL_DRIVER=console): xem email "đã gửi" mà không cần dịch vụ mail thật.
 * Chỉ mở tự do khi chạy `npm run dev`. Ở bản build, chỉ admin xem được — vì trong đây có mã OTP.
 */
export default async function DevMailboxPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const e = env();
  if (e.EMAIL_DRIVER !== "console") notFound();
  if (e.NODE_ENV !== "development") {
    const user = await currentUser();
    if (user?.role !== "admin") notFound();
  }
  const { id } = await searchParams;
  return (
    <div className="container-page py-8">
      <h1 className="text-2xl font-extrabold">📬 Hộp thư dev</h1>
      <p className="mb-6 text-sm text-ink/60">Email không được gửi đi thật (EMAIL_DRIVER=console). Đổi sang <code>resend</code> để gửi thật.</p>
      <Mailbox basePath="/dev/mailbox" selected={id} />
    </div>
  );
}
