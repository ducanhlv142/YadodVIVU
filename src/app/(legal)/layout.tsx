import Link from "next/link";
import { SITE } from "@/lib/site";

const PAGES = [
  { href: "/dieu-khoan", label: "Điều khoản sử dụng" },
  { href: "/chinh-sach-huy", label: "Chính sách huỷ & hoàn tiền" },
  { href: "/bao-mat", label: "Chính sách bảo mật" },
];

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-page grid gap-8 py-10 lg:grid-cols-[220px_1fr]">
      <nav className="flex gap-1 overflow-x-auto lg:flex-col">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-ink/70 hover:bg-black/5">
            {p.label}
          </Link>
        ))}
      </nav>
      <article className="legal max-w-3xl rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-10">
        {children}
        <p className="mt-10 border-t border-black/5 pt-4 text-xs text-ink/50">
          Cập nhật lần cuối: {SITE.policyUpdated}. Mọi thắc mắc liên hệ {SITE.supportEmail} · {SITE.hotline}.
        </p>
      </article>
    </div>
  );
}
