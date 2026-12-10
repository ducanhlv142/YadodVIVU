import { requireAdmin } from "@/lib/session";
import { AdminNav } from "./nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[220px_1fr] lg:gap-8 lg:py-8">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="mb-3 hidden px-3 text-xs font-semibold uppercase tracking-widest text-ink/40 lg:block">Quản trị</p>
        <AdminNav />
        <p className="mt-6 hidden px-3 text-xs text-ink/40 lg:block">Đăng nhập: {me.name}</p>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
