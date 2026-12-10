import { notFound } from "next/navigation";
import { formatDate } from "@/lib/utils";
import { requireUser } from "@/lib/session";
import { getDepartureForBooking, todayVN } from "@/server/queries";
import { BookingForm } from "./booking-form";

export const metadata = { title: "Đặt tour" };

export default async function BookPage({ params }: { params: Promise<{ departureId: string }> }) {
  const { departureId } = await params;
  const user = await requireUser(`/book/${departureId}`);
  const dep = /^[0-9a-f-]{36}$/i.test(departureId) ? await getDepartureForBooking(departureId) : null;
  if (!dep || dep.status !== "open" || dep.startDate <= todayVN() || !dep.tour.isPublished) notFound();
  const seatsLeft = dep.capacity - dep.seatsHeld;

  return (
    <div className="container-page py-10">
      <p className="text-sm text-ink/60">📍 {dep.tour.destination.name}</p>
      <h1 className="text-2xl font-extrabold">{dep.tour.title}</h1>
      <p className="mt-1 text-ink/70">
        Khởi hành {formatDate(dep.startDate)} → {formatDate(dep.endDate)}
      </p>
      <div className="mt-8">
        {!user.emailVerified ? (
          <div className="rounded-2xl bg-sky-50 p-8 text-center ring-1 ring-sky-200">
            <p className="text-3xl">📧</p>
            <p className="mt-2 font-semibold">Xác minh email để đặt tour</p>
            <p className="mt-1 text-sm text-ink/60">Mở email chúng tôi đã gửi tới <b>{user.email}</b> và bấm link xác minh, rồi tải lại trang này. Chưa nhận được? Dùng nút “Gửi lại” ở đầu trang.</p>
          </div>
        ) : seatsLeft > 0 ? (
          <BookingForm
            departureId={dep.id}
            unitPrice={dep.pricePerPerson}
            seatsLeft={seatsLeft}
            defaults={{ name: user.name ?? "", email: user.email ?? "", phone: "" }}
          />
        ) : (
          <p className="rounded-2xl bg-white p-10 text-center">Ngày khởi hành này đã hết chỗ.</p>
        )}
      </div>
    </div>
  );
}
