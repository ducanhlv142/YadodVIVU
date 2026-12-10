import { formatVnd } from "@/lib/pricing";
import type { MonthPoint } from "@/server/analytics";

/**
 * Biểu đồ cột doanh thu thuần theo tháng (1 chuỗi → không cần legend).
 * - Cột ≤ 24px, bo 4px ở đầu, mọc từ 1 đường đáy; lưới mảnh, nhạt
 * - Chỉ ghi số ở tháng cao nhất và tháng gần nhất; các tháng khác xem bằng hover/focus hoặc bảng
 */

const BAR = "#0b8a73"; // brand-600 — đã kiểm tra: đủ tương phản 3:1 trên nền trắng

function compact(v: number) {
  if (v >= 1e9) return `${+(v / 1e9).toFixed(1)} tỷ`;
  if (v >= 1e6) return `${+(v / 1e6).toFixed(1)} tr`;
  if (v >= 1e3) return `${Math.round(v / 1e3)}k`;
  return String(v);
}

/** Bước lưới "đẹp": 1, 2, 5 × 10^n */
function niceMax(max: number) {
  if (max <= 0) return { top: 1_000_000, step: 250_000 };
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  return { top: step * Math.ceil(max / step), step };
}

export function RevenueChart({ data }: { data: MonthPoint[] }) {
  const values = data.map((d) => Math.max(0, d.net));
  const { top, step } = niceMax(Math.max(...values));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const maxIdx = values.indexOf(Math.max(...values));
  const lastIdx = data.length - 1;
  const H = 180;

  return (
    <figure>
      <div className="flex gap-2">
        {/* trục Y */}
        <div className="relative w-12 shrink-0 text-right text-[11px] text-ink/45" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {/* lưới */}
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: H }}>
            {ticks.map((t) => (
              <div key={t} className={`absolute inset-x-0 h-px ${t === 0 ? "bg-black/25" : "bg-black/[.07]"}`} style={{ bottom: `${(t / top) * 100}%` }} />
            ))}
          </div>
          {/* cột */}
          <div className="relative grid" style={{ height: H, gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
            {data.map((d, i) => {
              const h = (Math.max(0, d.net) / top) * 100;
              const labeled = d.net > 0 && (i === maxIdx || i === lastIdx);
              return (
                <div key={d.month} tabIndex={0} className="group relative flex h-full items-end justify-center outline-none" aria-label={`${d.label}: ${formatVnd(d.net)}`}>
                  {labeled && (
                    <span className="absolute z-0 -translate-y-1 whitespace-nowrap text-[11px] font-semibold text-ink/80" style={{ bottom: `${h}%` }}>
                      {compact(d.net)}
                    </span>
                  )}
                  <div
                    className="w-full max-w-6 rounded-t transition-opacity group-hover:opacity-80 group-focus:opacity-80"
                    style={{ height: `${h}%`, minHeight: d.net > 0 ? 2 : 0, background: BAR, marginInline: 1 }}
                  />
                  {/* tooltip */}
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-44 -translate-x-1/2 rounded-xl bg-ink p-2.5 text-xs text-white shadow-lg group-hover:block group-focus:block">
                    <div className="mb-1 font-semibold">Tháng {d.month.slice(5)}/{d.month.slice(0, 4)}</div>
                    <div className="flex justify-between"><span className="text-white/60">Thu</span>{formatVnd(d.revenue)}</div>
                    <div className="flex justify-between"><span className="text-white/60">Hoàn</span>{d.refunds ? `−${formatVnd(d.refunds)}` : "0 ₫"}</div>
                    <div className="mt-1 flex justify-between border-t border-white/15 pt-1 font-semibold"><span>Thuần</span>{formatVnd(d.net)}</div>
                    <div className="flex justify-between text-white/60"><span>Đơn</span>{d.paidBookings}</div>
                  </div>
                </div>
              );
            })}
          </div>
          {/* trục X */}
          <div className="mt-1.5 grid text-center text-[11px] text-ink/45" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
            {data.map((d, i) => (
              <span key={d.month} className={i % 2 === lastIdx % 2 ? "" : "max-sm:invisible"}>{d.label}</span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-ink/50">Xem bảng số liệu</summary>
        <table className="mt-2 w-full text-right text-xs">
          <thead className="text-ink/50">
            <tr><th className="text-left font-medium">Tháng</th><th className="font-medium">Thu</th><th className="font-medium">Hoàn</th><th className="font-medium">Thuần</th><th className="font-medium">Đơn</th></tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {data.map((d) => (
              <tr key={d.month}><td className="py-1 text-left">{d.label}</td><td>{formatVnd(d.revenue)}</td><td>{formatVnd(d.refunds)}</td><td className="font-semibold">{formatVnd(d.net)}</td><td>{d.paidBookings}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Top tour: thanh ngang, giá trị ở đầu thanh. */
export function TopToursBars({ data }: { data: { title: string; slug: string; revenue: number; travelers: number; orders: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  if (!data.length) return <p className="text-sm text-ink/50">Chưa có đơn đã thanh toán trong 90 ngày qua.</p>;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.slug} title={`${d.orders} đơn · ${d.travelers} khách`}>
          <div className="mb-1 truncate text-sm">{d.title}</div>
          <div className="flex items-center gap-2">
            <div className="h-3 rounded-r" style={{ width: `${Math.max(2, (d.revenue / max) * 75)}%`, background: BAR }} />
            <span className="whitespace-nowrap text-xs font-semibold text-ink/80">{compact(d.revenue)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
