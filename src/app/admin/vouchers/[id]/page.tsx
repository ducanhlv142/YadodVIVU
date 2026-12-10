import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { adminGetVoucher } from "@/server/admin";
import { saveVoucherAction } from "../../actions";
import { VoucherForm } from "../voucher-form";

export const metadata = { title: "Sửa mã giảm giá" };

/** Date → YYYY-MM-DD theo giờ Việt Nam */
const vnDate = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);

export default async function EditVoucherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = /^[0-9a-f-]{36}$/i.test(id) ? await adminGetVoucher(id) : null;
  if (!v) notFound();

  return (
    <div>
      <Link href="/admin/vouchers" className="text-sm text-ink/60 hover:text-ink">← Mã giảm giá</Link>
      <h1 className="mt-2 text-2xl font-extrabold">Sửa mã <span className="font-mono">{v.code}</span></h1>
      <p className="text-sm text-ink/60">Đã dùng {v.usedCount} lượt.</p>
      <Card className="mt-6">
        <VoucherForm
          action={saveVoucherAction.bind(null, v.id)}
          submitLabel="Lưu thay đổi"
          initial={{
            code: v.code,
            description: v.description,
            kind: v.percentOff != null ? "percent" : "amount",
            value: v.percentOff ?? v.amountOff ?? 0,
            maxDiscount: v.maxDiscount,
            minOrderAmount: v.minOrderAmount,
            startsAt: vnDate(v.startsAt),
            endsAt: vnDate(v.endsAt),
            usageLimit: v.usageLimit,
            isActive: v.isActive,
          }}
        />
      </Card>
    </div>
  );
}
