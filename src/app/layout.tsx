import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { Header } from "@/components/header";
import { VerifyBanner } from "@/components/verify-banner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "YadodVIVU — Đặt tour du lịch", template: "%s · YadodVIVU" },
  description: "Đặt tour du lịch trong nước: giá minh bạch, giữ chỗ tức thì, thanh toán online.",
};

function ModeBanner() {
  const mode = process.env.PAYMENT_MODE ?? "mock";
  if (mode === "production") return null;
  return (
    <div className="bg-amber-400 py-1.5 text-center text-xs font-semibold text-amber-950">
      CHẾ ĐỘ TEST ({mode.toUpperCase()}) — thanh toán không trừ tiền thật
    </div>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-dvh">
        <ModeBanner />
        <Header />
        <VerifyBanner />
        <main>{children}</main>
        <footer className="mt-20 border-t border-black/5 py-10 text-center text-sm text-ink/50">
          <nav className="mb-3 flex flex-wrap justify-center gap-x-5 gap-y-1">
            <Link href="/dieu-khoan" className="hover:text-ink">Điều khoản</Link>
            <Link href="/chinh-sach-huy" className="hover:text-ink">Huỷ & hoàn tiền</Link>
            <Link href="/bao-mat" className="hover:text-ink">Bảo mật</Link>
          </nav>
          <p>© {new Date().getFullYear()} {SITE.brand} · {SITE.company}</p>
          <p className="mt-1 text-xs">MST {SITE.taxCode} · Giấy phép lữ hành {SITE.travelLicense} · Hotline {SITE.hotline}</p>
        </footer>
      </body>
    </html>
  );
}
