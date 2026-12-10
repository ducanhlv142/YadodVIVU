import { redirect } from "next/navigation";
import { Card } from "@/components/ui";

export const metadata = { title: "Check-in vé" };

async function lookup(form: FormData) {
  "use server";
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  redirect(`/admin/checkin/${encodeURIComponent(code.startsWith("TK-") ? code : `TK-${code}`)}`);
}

export default function CheckinPage() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold">Check-in vé</h1>
      <Card className="mt-6 max-w-lg">
        <p className="text-sm text-ink/70">
          Cách nhanh nhất: <b>mở camera điện thoại quét QR trên vé</b> của khách — link sẽ mở thẳng trang check-in (cần đăng nhập tài khoản admin trên điện thoại).
        </p>
        <form action={lookup} className="mt-4 flex gap-2">
          <input name="code" placeholder="Hoặc nhập mã vé: TK-XXXXXXXXXX" className="input font-mono uppercase" required />
          <button className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Tra cứu</button>
        </form>
      </Card>
    </div>
  );
}
