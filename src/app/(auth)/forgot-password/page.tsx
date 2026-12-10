import Link from "next/link";
import { requestResetAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";

export const metadata = { title: "Quên mật khẩu" };

export default function ForgotPasswordPage() {
  return (
    <div className="container-page grid min-h-[70dvh] place-items-center py-10">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-black/5">
        <h1 className="text-2xl font-extrabold">Quên mật khẩu</h1>
        <p className="mb-6 mt-1 text-sm text-ink/60">Nhập email đã đăng ký, chúng tôi sẽ gửi mã 6 số để đặt lại mật khẩu.</p>
        <ActionForm action={requestResetAction} className="space-y-4">
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Submit className="w-full py-2.5">Gửi mã</Submit>
        </ActionForm>
        <p className="mt-4 text-center text-sm text-ink/60">
          <Link href="/login" className="font-semibold text-brand-700">← Quay lại đăng nhập</Link>
        </p>
      </div>
    </div>
  );
}
