"use client";

import { useState } from "react";
import { ActionForm, Submit } from "@/components/admin/form";
import type { FormState } from "@/lib/form-state";

type Day = { title: string; description: string };

/** Sửa lịch trình theo từng ngày: thêm, xoá, đổi thứ tự. Gửi lên dạng JSON. */
export function ItineraryEditor({
  action,
  initial,
  maxDays,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  initial: Day[];
  maxDays: number;
}) {
  const [days, setDays] = useState<Day[]>(initial.length ? initial : [{ title: "", description: "" }]);
  const update = (i: number, patch: Partial<Day>) => setDays((d) => d.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (i: number, dir: -1 | 1) =>
    setDays((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.length) return d;
      const next = [...d];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <ActionForm action={action} className="space-y-3">
      <input type="hidden" name="days" value={JSON.stringify(days)} />
      {days.map((d, i) => (
        <div key={i} className="flex gap-3 rounded-xl border border-black/5 p-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
          <div className="flex-1 space-y-2">
            <input className="input" placeholder={`Tiêu đề ngày ${i + 1}`} value={d.title} onChange={(e) => update(i, { title: e.target.value })} />
            <textarea className="input" rows={2} placeholder="Hoạt động trong ngày..." value={d.description} onChange={(e) => update(i, { description: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg px-2 py-1 text-xs ring-1 ring-black/10 disabled:opacity-30" aria-label="Lên">↑</button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === days.length - 1} className="rounded-lg px-2 py-1 text-xs ring-1 ring-black/10 disabled:opacity-30" aria-label="Xuống">↓</button>
            <button type="button" onClick={() => setDays((x) => x.filter((_, k) => k !== i))} disabled={days.length === 1} className="rounded-lg px-2 py-1 text-xs text-red-600 ring-1 ring-red-200 disabled:opacity-30" aria-label="Xoá ngày">✕</button>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={days.length >= maxDays}
          onClick={() => setDays((d) => [...d, { title: "", description: "" }])}
          className="rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-50 disabled:opacity-40"
        >
          + Thêm ngày {days.length >= maxDays && `(tối đa ${maxDays})`}
        </button>
        <Submit>Lưu lịch trình</Submit>
      </div>
    </ActionForm>
  );
}
