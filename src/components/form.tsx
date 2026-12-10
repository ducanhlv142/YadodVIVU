"use client";

import { createContext, useActionState, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/form-state";
import { cn } from "@/lib/utils";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

const StateCtx = createContext<FormState>(undefined);

/**
 * Form gọi Server Action, tự hiển thị lỗi chung, lỗi từng ô và thông báo thành công.
 * Dùng kèm <Field>, <FieldError>, <Submit>.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  confirm: confirmText,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
    >
      <StateCtx.Provider value={state}>{children}</StateCtx.Provider>
      {state?.error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{state.error}</p>}
      {state?.ok && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-200">{state.ok}</p>}
    </form>
  );
}

export function FieldError({ name }: { name: string }) {
  const state = useContext(StateCtx);
  const msg = state?.fieldErrors?.[name]?.[0];
  return msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null;
}

type FieldProps = {
  label: string;
  name: string;
  hint?: string;
  className?: string;
} & (
  | ({ as?: "input" } & React.ComponentProps<"input">)
  | ({ as: "textarea" } & React.ComponentProps<"textarea">)
  | ({ as: "select"; options: { value: string; label: string }[] } & React.ComponentProps<"select">)
);

export function Field(props: FieldProps) {
  const { label, name, hint, className, as = "input", ...rest } = props as FieldProps & { as?: string };
  // id duy nhất trên trang — một trang admin có nhiều form trùng tên ô
  const id = `${useId()}-${name}`;
  let control: ReactNode;
  if (as === "textarea") {
    control = <textarea id={id} name={name} className="input" rows={4} {...(rest as React.ComponentProps<"textarea">)} />;
  } else if (as === "select") {
    const { options, ...sel } = rest as { options: { value: string; label: string }[] } & React.ComponentProps<"select">;
    control = (
      <select id={id} name={name} className="input" {...sel}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    );
  } else {
    control = <input id={id} name={name} className="input" {...(rest as React.ComponentProps<"input">)} />;
  }
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {control}
      {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
      <FieldError name={name} />
    </div>
  );
}

export function Checkbox({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-brand-600" />
      {label}
    </label>
  );
}

const variants = {
  primary: "bg-brand-600 text-white hover:bg-brand-700",
  secondary: "bg-white text-ink ring-1 ring-black/10 hover:bg-black/[.03]",
  danger: "bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50",
};

export function Submit({
  children,
  variant = "primary",
  className,
  name,
  value,
}: {
  children: ReactNode;
  variant?: keyof typeof variants;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      name={name}
      value={value}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50",
        variants[variant],
        className,
      )}
    >
      {pending ? "Đang xử lý..." : children}
    </button>
  );
}

/**
 * Ô ảnh: upload file (kiểm tra ở server) hoặc dán link https.
 * Giá trị cuối cùng nằm trong input ẩn `name` để gửi cùng form.
 */
export function ImageField({
  name,
  label,
  defaultValue,
  upload,
}: {
  name: string;
  label: string;
  defaultValue?: string | null;
  upload: (form: FormData) => Promise<{ url?: string; error?: string }>;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div>
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex gap-4">
        <div className="grid aspect-[4/3] w-40 shrink-0 place-items-center overflow-hidden rounded-xl bg-brand-50 ring-1 ring-black/5">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-xs text-ink/40">Chưa có ảnh</span>
          )}
        </div>
        <div className="flex-1 space-y-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-black/[.03]">
            {pending ? "Đang tải lên..." : "📤 Tải ảnh lên"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              disabled={pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setError(null);
                const fd = new FormData();
                fd.set("file", file);
                start(async () => {
                  const res = await upload(fd);
                  if (res.url) setUrl(res.url);
                  else setError(res.error ?? "Upload thất bại");
                });
                e.target.value = "";
              }}
            />
          </label>
          <input
            className="input"
            placeholder="…hoặc dán link ảnh https://"
            value={url.startsWith("/api/uploads/") ? "" : url}
            onChange={(e) => setUrl(e.target.value.trim())}
          />
          <p className="text-xs text-ink/50">JPG, PNG, WEBP, AVIF · tối đa 5MB</p>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <FieldError name={name} />
        </div>
      </div>
    </div>
  );
}
