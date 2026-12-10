"use client";

import { useState } from "react";
import { ActionForm, FieldError, Submit } from "@/components/form";
import type { FormState } from "@/lib/form-state";

const LABELS = ["", "Tệ", "Chưa tốt", "Bình thường", "Tốt", "Tuyệt vời"];

export function ReviewForm({ action }: { action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;

  return (
    <ActionForm action={action} className="space-y-3">
      <input type="hidden" name="rating" value={rating || ""} />
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Số sao">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} sao`}
            onMouseEnter={() => setHover(n)}
            onClick={() => setRating(n)}
            className={`text-3xl transition hover:scale-110 ${n <= shown ? "text-amber-500" : "text-black/15"}`}
          >
            ★
          </button>
        ))}
        <span className="ml-2 text-sm font-medium text-ink/60">{LABELS[shown]}</span>
      </div>
      <FieldError name="rating" />
      <textarea name="comment" rows={3} maxLength={2000} className="input" placeholder="Chia sẻ trải nghiệm: hướng dẫn viên, lịch trình, khách sạn..." />
      <Submit>Gửi đánh giá</Submit>
    </ActionForm>
  );
}
