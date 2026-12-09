"use client";

import { useActionState, useEffect, useState } from "react";
import { cancelBookingAction, startPaymentAction, type FormState } from "@/app/actions";
import { Button, FormError } from "@/components/ui";

export function Countdown({ expiresAt }: { expiresAt: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  if (left == null) return null;
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return (
    <span className={`font-mono font-bold ${left < 120_000 ? "text-red-600" : "text-amber-700"}`}>
      {left > 0 ? `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : "hết hạn"}
    </span>
  );
}

export function PayForm({ code, providers }: { code: string; providers: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(startPaymentAction, undefined);
  const [selected, setSelected] = useState(providers[0]?.id);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="code" value={code} />
      {providers.map((p) => (
        <label key={p.id} className={`flex cursor-pointer items-center gap-3 rounded-xl p-3 ring-1 ${selected === p.id ? "bg-brand-50 ring-brand-500" : "ring-black/10"}`}>
          <input type="radio" name="provider" value={p.id} checked={selected === p.id} onChange={() => setSelected(p.id)} className="accent-brand-600" />
          <span className="font-medium">{p.label}</span>
        </label>
      ))}
      <FormError message={state?.error} />
      <Button disabled={pending || !selected} className="w-full py-3">{pending ? "Đang chuyển tới cổng thanh toán..." : "Thanh toán"}</Button>
    </form>
  );
}

export function CancelForm({ code, label }: { code: string; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(cancelBookingAction, undefined);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`${label}?`)) e.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="code" value={code} />
      <FormError message={state?.error} />
      <Button variant="danger" disabled={pending} className="w-full">{label}</Button>
    </form>
  );
}
