import type { Metadata } from "next";
import { Header } from "@/components/header";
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
        <main>{children}</main>
        <footer className="mt-20 border-t border-black/5 py-10 text-center text-sm text-ink/50">
          © {new Date().getFullYear()} YadodVIVU · Du lịch theo cá tính
        </footer>
      </body>
    </html>
  );
}
