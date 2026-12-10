"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Tổng quan", icon: "📊", exact: true },
  { href: "/admin/bookings", label: "Đơn đặt tour", icon: "🧾" },
  { href: "/admin/tours", label: "Tour", icon: "🗺️" },
  { href: "/admin/destinations", label: "Điểm đến & khách sạn", icon: "📍" },
  { href: "/admin/vouchers", label: "Mã giảm giá", icon: "🎟️" },
  { href: "/admin/users", label: "Người dùng", icon: "👥" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map((i) => {
        const active = i.exact ? path === i.href : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition",
              active ? "bg-white text-brand-700 shadow-sm ring-1 ring-black/5" : "text-ink/70 hover:bg-black/5",
            )}
          >
            <span>{i.icon}</span>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
