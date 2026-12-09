import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-50";
const buttonVariants = {
  primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-700",
  secondary: "bg-white text-ink ring-1 ring-black/10 hover:bg-black/[.03]",
  danger: "bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50",
  ghost: "text-ink/70 hover:bg-black/5 hover:text-ink",
};
type Variant = keyof typeof buttonVariants;

export function Button({ variant = "primary", className, ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cn(buttonBase, buttonVariants[variant], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(buttonBase, buttonVariants[variant], className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5", className)} {...props} />;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "green" | "amber" | "red" | "blue"; children: ReactNode }) {
  const tones = {
    neutral: "bg-black/5 text-ink/70",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    amber: "bg-amber-50 text-amber-700 ring-amber-200",
    red: "bg-red-50 text-red-700 ring-red-200",
    blue: "bg-sky-50 text-sky-700 ring-sky-200",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ring-transparent", tones[tone])}>{children}</span>;
}

const STATUS: Record<string, { label: string; tone: "neutral" | "green" | "amber" | "red" | "blue" }> = {
  PENDING_PAYMENT: { label: "Chờ thanh toán", tone: "amber" },
  PAID: { label: "Đã thanh toán", tone: "green" },
  COMPLETED: { label: "Đã hoàn thành", tone: "blue" },
  EXPIRED: { label: "Hết hạn giữ chỗ", tone: "neutral" },
  CANCELLED: { label: "Đã huỷ", tone: "neutral" },
  REFUND_REQUESTED: { label: "Chờ hoàn tiền", tone: "red" },
  REFUNDED: { label: "Đã hoàn tiền", tone: "neutral" },
};

export function BookingStatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{message}</p>;
}

export function Stars({ value }: { value: number | null }) {
  if (value == null) return <span className="text-xs text-ink/50">Chưa có đánh giá</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
      ★ {value.toFixed(1)}
    </span>
  );
}
