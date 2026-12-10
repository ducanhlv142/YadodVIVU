"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, type FormState } from "@/app/actions";
import { Button, FormError } from "@/components/ui";

function Field({ label, name, type = "text", error, autoComplete }: { label: string; name: string; type?: string; error?: string[]; autoComplete?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} className="input" autoComplete={autoComplete} required={name !== "phone"} />
      {error?.[0] && <p className="mt-1 text-xs text-red-600">{error[0]}</p>}
    </div>
  );
}

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" />
      <FormError message={state?.error} />
      <Button disabled={pending} className="w-full">{pending ? "Đang đăng nhập..." : "Đăng nhập"}</Button>
      <p className="text-center text-sm text-ink/60">
        Chưa có tài khoản? <Link href="/register" className="font-semibold text-brand-700">Đăng ký</Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(registerAction, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <Field label="Họ tên" name="name" autoComplete="name" error={fe.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" error={fe.email} />
      <Field label="Số điện thoại (không bắt buộc)" name="phone" autoComplete="tel" error={fe.phone} />
      <Field label="Mật khẩu (tối thiểu 8 ký tự)" name="password" type="password" autoComplete="new-password" error={fe.password} />
      <Field label="Nhập lại mật khẩu" name="confirmPassword" type="password" autoComplete="new-password" error={fe.confirmPassword} />
      <div>
        <label className="flex items-start gap-2 text-sm text-ink/70">
          <input type="checkbox" name="agree" required className="mt-0.5 size-4 accent-brand-600" />
          <span>
            Tôi đồng ý với <Link href="/dieu-khoan" target="_blank" className="font-semibold text-brand-700">Điều khoản</Link> và{" "}
            <Link href="/bao-mat" target="_blank" className="font-semibold text-brand-700">Chính sách bảo mật</Link>
          </span>
        </label>
        {fe.agree?.[0] && <p className="mt-1 text-xs text-red-600">{fe.agree[0]}</p>}
      </div>
      <FormError message={state?.error} />
      <Button disabled={pending} className="w-full">{pending ? "Đang tạo tài khoản..." : "Tạo tài khoản"}</Button>
      <p className="text-center text-sm text-ink/60">
        Đã có tài khoản? <Link href="/login" className="font-semibold text-brand-700">Đăng nhập</Link>
      </p>
    </form>
  );
}
