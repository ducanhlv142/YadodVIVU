import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { emailLogs } from "@/db/schema";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "./ui";

/** Danh sách email đã gửi + xem nội dung (iframe sandbox, không chạy script). */
export async function Mailbox({ basePath, selected }: { basePath: string; selected?: string }) {
  const list = await db
    .select({ id: emailLogs.id, to: emailLogs.to, subject: emailLogs.subject, status: emailLogs.status, provider: emailLogs.provider, error: emailLogs.error, createdAt: emailLogs.createdAt })
    .from(emailLogs)
    .orderBy(desc(emailLogs.createdAt))
    .limit(50);
  const current = selected && /^[0-9a-f-]{36}$/i.test(selected)
    ? (await db.select().from(emailLogs).where(eq(emailLogs.id, selected)))[0]
    : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <ul className="max-h-[75vh] divide-y divide-black/5 overflow-y-auto rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        {list.map((m) => (
          <li key={m.id}>
            <Link href={`${basePath}?id=${m.id}`} className={`block px-4 py-3 text-sm hover:bg-black/[.02] ${current?.id === m.id ? "bg-brand-50" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{m.to}</span>
                {m.status === "failed" ? <Badge tone="red">Lỗi</Badge> : m.status === "sent" ? <Badge tone="green">Đã gửi</Badge> : <Badge>Dev</Badge>}
              </div>
              <div className="truncate text-ink/70">{m.subject}</div>
              <div className="text-xs text-ink/40">{formatDateTime(m.createdAt)}</div>
              {m.error && <div className="truncate text-xs text-red-600">{m.error}</div>}
            </Link>
          </li>
        ))}
        {!list.length && <li className="p-8 text-center text-sm text-ink/50">Chưa có email nào.</li>}
      </ul>
      <div className="min-h-[60vh] overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        {current ? (
          <>
            <div className="border-b border-black/5 px-4 py-3 text-sm">
              <div><span className="text-ink/50">Tới:</span> {current.to}</div>
              <div className="font-semibold">{current.subject}</div>
            </div>
            <iframe title={current.subject} srcDoc={current.html} sandbox="" className="h-[70vh] w-full" />
          </>
        ) : (
          <p className="grid h-full place-items-center p-10 text-sm text-ink/50">Chọn một email để xem</p>
        )}
      </div>
    </div>
  );
}
