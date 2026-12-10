import Link from "next/link";
import { googleSignInAction } from "@/app/actions";
import { googleEnabled } from "@/server/account";
import { LoginForm } from "../auth-forms";

export const metadata = { title: "Đăng nhập" };

const NOTICES: Record<string, string> = {
  reset: "Đã đặt lại mật khẩu. Đăng nhập bằng mật khẩu mới nhé.",
  changed: "Đã đổi mật khẩu. Mọi thiết bị đã bị đăng xuất — đăng nhập lại bằng mật khẩu mới.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; reset?: string; changed?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const callbackUrl = sp.callbackUrl ?? "/";
  const notice = sp.reset ? NOTICES.reset : sp.changed ? NOTICES.changed : null;

  return (
    <div className="container-page grid min-h-[70dvh] place-items-center py-10">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-black/5">
        <h1 className="mb-6 text-2xl font-extrabold">Đăng nhập</h1>
        {notice && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {sp.error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Đăng nhập không thành công. Tài khoản có thể đã bị khoá hoặc email Google chưa xác minh.</p>}

        {googleEnabled() && (
          <>
            <form action={googleSignInAction}>
              <input type="hidden" name="callbackUrl" value={callbackUrl} />
              <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold ring-1 ring-black/15 hover:bg-black/[.03]">
                <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
                  <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                  <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                  <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                  <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
                </svg>
                Tiếp tục với Google
              </button>
            </form>
            <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
              <span className="h-px flex-1 bg-black/10" />hoặc<span className="h-px flex-1 bg-black/10" />
            </div>
          </>
        )}

        <LoginForm callbackUrl={callbackUrl} />
        <p className="mt-3 text-center text-sm">
          <Link href="/forgot-password" className="text-ink/60 hover:text-brand-700">Quên mật khẩu?</Link>
        </p>
      </div>
    </div>
  );
}
