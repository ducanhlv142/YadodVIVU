import type { Metadata } from "next";
import { TourCard } from "@/components/tour-card";
import { currentUser } from "@/lib/session";
import { wishlistIds } from "@/server/wishlist";
import { CATEGORY_LABELS, listDestinations, listTours, todayVN } from "@/server/queries";

export const metadata: Metadata = { title: "Tất cả tour" };

type Search = { destination?: string; category?: string; from?: string; maxPrice?: string };

export default async function ToursPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const filters = {
    destination: sp.destination || undefined,
    category: sp.category && sp.category in CATEGORY_LABELS ? sp.category : undefined,
    from: sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? sp.from : undefined,
    maxPrice: Number(sp.maxPrice) > 0 ? Number(sp.maxPrice) : undefined,
  };
  const user = await currentUser();
  const [tours, destinations, wished] = await Promise.all([listTours(filters), listDestinations(), wishlistIds(user?.id)]);

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-extrabold">Tìm tour</h1>
      <form className="mt-6 grid gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:grid-cols-5">
        <select name="destination" defaultValue={filters.destination ?? ""} className="input">
          <option value="">Mọi điểm đến</option>
          {destinations.map((d) => <option key={d.id} value={d.slug}>{d.name}</option>)}
        </select>
        <select name="category" defaultValue={filters.category ?? ""} className="input">
          <option value="">Mọi loại tour</option>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input type="date" name="from" min={todayVN()} defaultValue={filters.from} className="input" aria-label="Khởi hành từ" />
        <select name="maxPrice" defaultValue={sp.maxPrice ?? ""} className="input">
          <option value="">Mọi mức giá</option>
          <option value="3000000">Dưới 3 triệu</option>
          <option value="5000000">Dưới 5 triệu</option>
          <option value="10000000">Dưới 10 triệu</option>
        </select>
        <button className="rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700">Lọc</button>
      </form>

      <p className="mt-6 text-sm text-ink/60">{tours.length} tour phù hợp</p>
      <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {tours.map((t) => <TourCard key={t.id} t={t} wished={wished.has(t.id)} />)}
      </div>
      {!tours.length && <p className="mt-6 rounded-2xl bg-white p-10 text-center text-ink/60">Không có tour phù hợp. Thử bỏ bớt bộ lọc nhé.</p>}
    </div>
  );
}
