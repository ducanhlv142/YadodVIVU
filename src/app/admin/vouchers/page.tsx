import Link from "next/link";
import { ActionForm, Submit } from "@/components/admin/form";
import { Badge, Card } from "@/components/ui";
import { formatVnd } from "@/lib/pricing";
import { formatDateTime } from "@/lib/utils";
import { adminListVouchers } from "@/server/admin";
import { saveVoucherAction, toggleVoucherAction } from "../actions";
import { VoucherForm } from "./voucher-form";

export const metadata = { title: "Mã giảm giá" };

export default async function AdminVouchersPage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const { created } = await searchParams;
  const list = await adminListVouchers();
  const now = new Date();

  return (
    <div>
      <h1 className="text-2xl font-extrabold">Mã giảm giá</h1>
      {created && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Đã tạo mã giảm giá.</p>}

      <Card className="mt-6">
        <details>
          <summary className="cursor-pointer font-bold">+ Tạo mã mới</summary>
          <div className="mt-4">
            <VoucherForm action={saveVoucherAction.bind(null, null)} submitLabel="Tạo mã" />
          </div>
        </details>
      </Card>

      <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <table className="w-full text-left text-sm">
          <thead className="bg-black/[.02] text-xs text-ink/50">
            <tr>
              <th className="px-4 py-3">Mã</th>
              <th>Ưu đãi</th>
              <th>Hiệu lực</th>
              <th className="text-center">Đã dùng</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {list.map((v) => {
              const expired = v.endsAt < now;
              const exhausted = v.usageLimit != null && v.usedCount >= v.usageLimit;
              return (
                <tr key={v.id}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/vouchers/${v.id}`} className="font-mono font-bold hover:text-brand-700">{v.code}</Link>
                    {v.description && <p className="text-xs text-ink/50">{v.description}</p>}
                  </td>
                  <td>
                    {v.percentOff ? `−${v.percentOff}%` : `−${formatVnd(v.amountOff!)}`}
                    {v.maxDiscount && <p className="text-xs text-ink/50">tối đa {formatVnd(v.maxDiscount)}</p>}
                    {v.minOrderAmount > 0 && <p className="text-xs text-ink/50">đơn từ {formatVnd(v.minOrderAmount)}</p>}
                  </td>
                  <td className="text-xs text-ink/60">{formatDateTime(v.startsAt)}<br />→ {formatDateTime(v.endsAt)}</td>
                  <td className="text-center">{v.usedCount}{v.usageLimit != null && <span className="text-ink/40">/{v.usageLimit}</span>}</td>
                  <td>
                    {!v.isActive ? <Badge>Tắt</Badge> : expired ? <Badge tone="red">Hết hạn</Badge> : exhausted ? <Badge tone="amber">Hết lượt</Badge> : <Badge tone="green">Đang chạy</Badge>}
                  </td>
                  <td className="pr-4 text-right">
                    <ActionForm action={toggleVoucherAction.bind(null, v.id)}>
                      <Submit variant="secondary" className="px-3 py-1 text-xs">{v.isActive ? "Tắt" : "Bật"}</Submit>
                    </ActionForm>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && <p className="p-10 text-center text-sm text-ink/50">Chưa có mã giảm giá.</p>}
      </div>
    </div>
  );
}
