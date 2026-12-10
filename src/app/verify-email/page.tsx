import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { verifyEmailToken, type VerifyResult } from "@/server/verification";

export const metadata = { title: "Xác minh email" };
export const dynamic = "force-dynamic";

const MESSAGES: Record<VerifyResult, { icon: string; title: string; text: string }> = {
  verified: { icon: "✅", title: "Đã xác minh email", text: "Cảm ơn bạn! Giờ bạn đã có thể đặt tour." },
  already: { icon: "✅", title: "Email đã được xác minh trước đó", text: "Bạn có thể đặt tour bình thường." },
  expired: { icon: "⏰", title: "Link đã hết hạn", text: "Đăng nhập và bấm “Gửi lại email xác minh” ở đầu trang để nhận link mới." },
  invalid: { icon: "⚠️", title: "Link không hợp lệ", text: "Link có thể đã bị cắt khi sao chép, hoặc email tài khoản đã thay đổi." },
};

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const result = await verifyEmailToken(token);
  const m = MESSAGES[result];

  return (
    <div className="container-page grid min-h-[60dvh] place-items-center py-10">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5">
        <p className="text-5xl">{m.icon}</p>
        <h1 className="mt-4 text-2xl font-extrabold">{m.title}</h1>
        <p className="mt-2 text-ink/60">{m.text}</p>
        <div className="mt-6 flex justify-center gap-2">
          <ButtonLink href="/tours">Khám phá tour</ButtonLink>
          {(result === "expired" || result === "invalid") && (
            <Link href="/login" className="rounded-xl px-4 py-2.5 text-sm font-semibold ring-1 ring-black/10">Đăng nhập</Link>
          )}
        </div>
      </div>
    </div>
  );
}
