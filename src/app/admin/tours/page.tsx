import Link from "next/link";
import { Badge, ButtonLink } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { adminListTours } from "@/server/admin";

export const metadata = { title: "Quản lý tour" };

export default async function AdminToursPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const list = await adminListTours(q?.trim() || undefined);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Tour</h1>
        <ButtonLink href="/admin/tours/new">+ Tạo tour</ButtonLink>
      </div>
      <form className="mt-4">
        <input name="q" defaultValue={q} placeholder="Tìm theo tên tour..." className="input max-w-sm" />
      </form>

      <div className="mt-4 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <table className="w-full text-left text-sm">
          <thead className="bg-black/[.02] text-xs text-ink/50">
            <tr>
              <th className="px-4 py-3">Tour</th>
              <th>Trạng thái</th>
              <th className="text-center">Lịch sắp tới</th>
              <th className="text-center">Khách đã trả</th>
              <th>Cập nhật</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {list.map((t) => (
              <tr key={t.id} className="hover:bg-black/[.015]">
                <td className="px-4 py-3">
                  <Link href={`/admin/tours/${t.id}`} className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.coverImage} alt="" className="h-10 w-14 rounded-lg bg-brand-100 object-cover text-transparent" />
                    <span>
                      <span className="block font-semibold hover:text-brand-700">{t.title}</span>
                      <span className="text-xs text-ink/50">📍 {t.destination} · {t.durationDays} ngày</span>
                    </span>
                  </Link>
                </td>
                <td>{t.isPublished ? <Badge tone="green">Đang bán</Badge> : <Badge>Nháp</Badge>}</td>
                <td className="text-center">{t.upcoming || <span className="text-coral">0</span>}</td>
                <td className="text-center">{t.booked}</td>
                <td className="text-xs text-ink/60">{formatDateTime(t.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="p-10 text-center text-sm text-ink/50">Chưa có tour nào.</p>}
      </div>
    </div>
  );
}
