import { LoginForm } from "../auth-forms";

export const metadata = { title: "Đăng nhập" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl = "/" } = await searchParams;
  return (
    <div className="container-page grid min-h-[70dvh] place-items-center py-10">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-black/5">
        <h1 className="mb-6 text-2xl font-extrabold">Đăng nhập</h1>
        <LoginForm callbackUrl={callbackUrl} />
      </div>
    </div>
  );
}
