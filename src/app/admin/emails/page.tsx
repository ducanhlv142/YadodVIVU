import { Mailbox } from "@/components/mailbox";

export const metadata = { title: "Nhật ký email" };

export default async function AdminEmailsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return (
    <div>
      <h1 className="text-2xl font-extrabold">Nhật ký email</h1>
      <p className="mb-6 text-sm text-ink/60">50 email gần nhất hệ thống đã gửi (hoặc lưu lại khi dev).</p>
      <Mailbox basePath="/admin/emails" selected={id} />
    </div>
  );
}
