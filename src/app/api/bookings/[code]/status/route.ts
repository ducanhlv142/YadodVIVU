import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { bookings } from "@/db/schema";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const { code } = await params;
  const [b] = await db
    .select({ status: bookings.status })
    .from(bookings)
    .where(and(eq(bookings.code, code), eq(bookings.userId, session.user.id)));
  if (!b) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json({ status: b.status }, { headers: { "Cache-Control": "no-store" } });
}
