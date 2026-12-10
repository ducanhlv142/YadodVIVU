import { TourCard } from "@/components/tour-card";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { listWishlistTours } from "@/server/wishlist";

export const metadata = { title: "Tour yêu thích" };

export default async function WishlistPage() {
  const user = await requireUser("/wishlist");
  const list = await listWishlistTours(user.id);

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-extrabold">Tour yêu thích</h1>
      <p className="mt-1 text-sm text-ink/60">Bấm ♡ trên tour bất kỳ để lưu lại xem sau.</p>
      {list.length ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => <TourCard key={t.id} t={t} wished />)}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl bg-white p-10 text-center">
          <p className="text-ink/60">Chưa lưu tour nào.</p>
          <ButtonLink href="/tours" className="mt-4">Khám phá tour</ButtonLink>
        </div>
      )}
    </div>
  );
}
