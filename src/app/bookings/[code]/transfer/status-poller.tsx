"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Hỏi trạng thái đơn mỗi 4 giây; khi webhook đã xác nhận thì chuyển về trang đơn. */
export function StatusPoller({ code }: { code: string }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(async () => {
      const res = await fetch(`/api/bookings/${code}/status`, { cache: "no-store" });
      if (!res.ok) return;
      const { status } = (await res.json()) as { status: string };
      if (status !== "PENDING_PAYMENT") router.replace(`/bookings/${code}?payment=${status === "PAID" ? "confirmed" : "pending"}`);
    }, 4000);
    return () => clearInterval(id);
  }, [code, router]);
  return null;
}
