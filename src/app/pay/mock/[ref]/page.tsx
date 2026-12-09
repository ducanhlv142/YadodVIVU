import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { mockPayAction } from "@/app/actions";
import { Button, Card } from "@/components/ui";
import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { env } from "@/lib/env";
import { formatVnd } from "@/lib/pricing";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Cổng thanh toán giả lập" };

/** Trang "cổng thanh toán" giả — chỉ tồn tại khi PAYMENT_MODE=mock. */
export default async function MockPayPage({ params }: { params: Promise<{ ref: string }> }) {
  if (env().PAYMENT_MODE !== "mock") notFound();
  const { ref } = await params;
  const user = await requireUser(`/pay/mock/${ref}`);
  const [row] = await db
    .select({ amount: payments.amount, status: payments.status, code: bookings.code })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .where(and(eq(payments.ref, ref), eq(bookings.userId, user.id)));
  if (!row) notFound();

  return (
    <div className="grid min-h-[70dvh] place-items-center bg-gradient-to-b from-indigo-50 to-transparent px-4 py-10">
      <Card className="w-full max-w-md">
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">MockPay · Cổng giả lập</p>
        <h1 className="mt-2 text-xl font-extrabold">Thanh toán đơn {row.code}</h1>
        <p className="mt-4 text-3xl font-extrabold">{formatVnd(row.amount)}</p>
        <p className="mt-1 text-xs text-ink/50">Mã giao dịch: {ref} · trạng thái: {row.status}</p>
        <p className="mt-6 text-sm text-ink/70">
          Chọn kết quả để giả lập. Hệ thống sẽ gửi callback có chữ ký giống hệt cổng thật và xử lý qua đúng luồng xác nhận.
        </p>
        <form action={mockPayAction} className="mt-6 grid grid-cols-2 gap-3">
          <input type="hidden" name="ref" value={ref} />
          <Button name="outcome" value="success">✓ Thành công</Button>
          <Button name="outcome" value="failed" variant="danger">✕ Thất bại</Button>
        </form>
      </Card>
    </div>
  );
}
