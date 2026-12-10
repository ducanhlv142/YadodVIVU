import Link from "next/link";
import { signOut } from "@/auth";
import { currentUser } from "@/lib/session";

export async function Header() {
  const user = await currentUser();

  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-sand/80 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-extrabold tracking-tight">
          <span className="grid size-8 place-items-center rounded-xl bg-brand-600 text-white">Y</span>
          <span className="hidden sm:inline">Yadod<span className="text-brand-600">VIVU</span></span>
        </Link>
        <nav className="-mr-2 flex min-w-0 items-center gap-0.5 overflow-x-auto whitespace-nowrap text-sm font-medium sm:gap-1">
          <Link href="/tours" className="rounded-lg px-3 py-2 hover:bg-black/5">Tour</Link>
          {user ? (
            <>
              <Link href="/bookings" className="rounded-lg px-3 py-2 hover:bg-black/5">Đơn của tôi</Link>
              <Link href="/wishlist" className="rounded-lg px-3 py-2 hover:bg-black/5" aria-label="Tour yêu thích">♡</Link>
              <Link href="/account" className="rounded-lg px-3 py-2 hover:bg-black/5">Tài khoản</Link>
              {user.role === "admin" && (
                <Link href="/admin" className="rounded-lg px-3 py-2 text-brand-700 hover:bg-brand-50">Quản trị</Link>
              )}
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <button className="rounded-lg px-3 py-2 text-ink/60 hover:bg-black/5 hover:text-ink">Đăng xuất</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 hover:bg-black/5">Đăng nhập</Link>
              <Link href="/register" className="rounded-xl bg-ink px-3.5 py-2 text-white hover:bg-ink/90">Đăng ký</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
