import { TourCard } from "@/components/tour-card";
import { currentUser } from "@/lib/session";
import { wishlistIds } from "@/server/wishlist";
import { ButtonLink } from "@/components/ui";
import { CATEGORY_LABELS, listDestinations, listTours, todayVN } from "@/server/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await currentUser();
  const [tours, destinations, wished] = await Promise.all([listTours(), listDestinations(), wishlistIds(user?.id)]);

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(ellipse at top right, rgb(18 165 138 / .45), transparent 60%)" }}
        />
        <div className="container-page relative py-20 sm:py-28">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-brand-100">Du lịch theo cá tính</p>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">
            Trải nghiệm trọn vẹn, <span className="text-brand-100">giá minh bạch</span>.
          </h1>
          <p className="mt-4 max-w-xl text-white/70">Chọn ngày khởi hành, giữ chỗ ngay lập tức và thanh toán online an toàn.</p>

          <form action="/tours" className="mt-10 grid gap-3 rounded-2xl bg-white p-3 text-ink shadow-xl sm:grid-cols-[1fr_1fr_auto]">
            <select name="destination" className="input" defaultValue="">
              <option value="">Tất cả điểm đến</option>
              {destinations.map((d) => (
                <option key={d.id} value={d.slug}>{d.name}</option>
              ))}
            </select>
            <input type="date" name="from" min={todayVN()} className="input" aria-label="Khởi hành từ ngày" />
            <button className="rounded-xl bg-brand-600 px-6 py-2.5 font-semibold text-white hover:bg-brand-700">Tìm tour</button>
          </form>
        </div>
      </section>

      <section className="container-page mt-10 flex flex-wrap gap-2">
        {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
          <a key={k} href={`/tours?category=${k}`} className="rounded-full bg-white px-4 py-2 text-sm font-medium ring-1 ring-black/5 hover:ring-brand-500">
            {label}
          </a>
        ))}
      </section>

      <section className="container-page mt-12">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">Tour nổi bật</h2>
            <p className="text-sm text-ink/60">Những hành trình đang mở bán</p>
          </div>
          <ButtonLink href="/tours" variant="secondary">Xem tất cả →</ButtonLink>
        </div>
        {tours.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {tours.slice(0, 6).map((t) => <TourCard key={t.id} t={t} wished={wished.has(t.id)} />)}
          </div>
        ) : (
          <p className="rounded-2xl bg-white p-10 text-center text-ink/60">Chưa có tour nào đang mở bán. Chạy <code>npm run db:seed</code> để có dữ liệu mẫu.</p>
        )}
      </section>
    </>
  );
}
