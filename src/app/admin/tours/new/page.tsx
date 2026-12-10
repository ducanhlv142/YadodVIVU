import Link from "next/link";
import { Card } from "@/components/ui";
import { adminFormOptions } from "@/server/admin";
import { createTourAction } from "../../actions";
import { TourForm } from "../tour-form";

export const metadata = { title: "Tạo tour" };

export default async function NewTourPage() {
  const { destinations, hotels } = await adminFormOptions();
  return (
    <div>
      <Link href="/admin/tours" className="text-sm text-ink/60 hover:text-ink">← Danh sách tour</Link>
      <h1 className="mt-2 text-2xl font-extrabold">Tạo tour mới</h1>
      {!destinations.length ? (
        <Card className="mt-6">
          Chưa có điểm đến nào. <Link href="/admin/destinations" className="font-semibold text-brand-700">Tạo điểm đến trước →</Link>
        </Card>
      ) : (
        <Card className="mt-6">
          <TourForm action={createTourAction} destinations={destinations} hotels={hotels} isNew />
        </Card>
      )}
    </div>
  );
}
