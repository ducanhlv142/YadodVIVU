import Link from "next/link";
import { resetPasswordAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { RESET_CODE_MINUTES } from "@/server/account";

export const metadata = { title: "Đặt lại mật khẩu" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ email?: string; sent?: string }> }) {
  const { email = "", sent } = await searchParams;
  const devMailbox = process.env.EMAIL_DRIVER !== "resend" && process.env.NODE_ENV === "development";

  return (
    <div className="container-page grid min-h-[70dvh] place-items-center py-10">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-black/5">
        <h1 className="text-2xl font-extrabold">Đặt lại mật khẩu</h1>
        {sent && (
          <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            Nếu email này đã đăng ký, mã 6 số vừa được gửi tới hộp thư. Mã có hiệu lực {RESET_CODE_MINUTES} phút.
            {devMailbox && (
              <> (Đang dev: xem mã tại <Link href="/dev/mailbox" target="_blank" className="font-semibold underline">hộp thư dev</Link>)</>
            )}
          </p>
        )}
        <ActionForm action={resetPasswordAction} className="mt-6 space-y-4">
          <Field label="Email" name="email" type="email" defaultValue={email} autoComplete="email" required />
          <Field label="Mã 6 số" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="[&_input]:font-mono [&_input]:tracking-[.4em]" required />
          <Field label="Mật khẩu mới (tối thiểu 8 ký tự)" name="password" type="password" autoComplete="new-password" required />
          <Field label="Nhập lại mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" required />
          <Submit className="w-full py-2.5">Đặt lại mật khẩu</Submit>
        </ActionForm>
        <p className="mt-4 text-center text-sm text-ink/60">
          Chưa nhận được mã? <Link href="/forgot-password" className="font-semibold text-brand-700">Gửi lại</Link>
        </p>
      </div>
    </div>
  );
}
