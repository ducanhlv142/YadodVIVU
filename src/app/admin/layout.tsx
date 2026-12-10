import { requireAdmin } from "@/lib/session";
import { AdminNav } from "./nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <div className="container-page grid gap-8 py-8 lg:grid-cols-[220px_1fr]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-ink/40">Quản trị</p>
        <AdminNav />
        <p className="mt-6 px-3 text-xs text-ink/40">Đăng nhập: {me.name}</p>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
