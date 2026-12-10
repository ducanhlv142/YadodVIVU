"use client";

import { usePathname, useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toggleWishlistAction } from "@/app/actions";
import { cn } from "@/lib/utils";

/** Nút tim yêu thích — cập nhật ngay trên giao diện, đồng bộ với server phía sau. */
export function HeartButton({ tourId, initial, className, withLabel }: { tourId: string; initial: boolean; className?: string; withLabel?: boolean }) {
  const [wished, setWished] = useOptimistic(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const path = usePathname();

  return (
    <button
      type="button"
      aria-pressed={wished}
      aria-label={wished ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích"}
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(async () => {
          setWished(!wished);
          const res = await toggleWishlistAction(tourId);
          if (res.login) router.push(`/login?callbackUrl=${encodeURIComponent(path)}`);
          else router.refresh();
        });
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1.5 text-sm font-semibold shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:scale-105",
        wished ? "text-coral" : "text-ink/60",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill={wished ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} aria-hidden>
        <path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.1c2-.2 3.7.8 5.4 2.7 1.7-1.9 3.4-2.9 5.4-2.7 3.6.4 5.7 4.1 4.2 7.6C19.5 16.4 12 21 12 21z" />
      </svg>
      {withLabel && (wished ? "Đã lưu" : "Lưu tour")}
    </button>
  );
}
