import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildIcs, formatSlotRangeZurich } from "@/lib/visites";

/* ── GET /api/visites/<créneau>/ics — la visite confirmée, pour l'agenda ─────
   Lecture sous la session de la personne : la RLS de `visit_slots`
   (`is_inquiry_party`, migration 016) ne laisse passer que le vendeur et
   l'acheteur connecté de la demande. Tout autre cas → 404, sans dire
   pourquoi. Seul un créneau ACCEPTÉ donne un fichier. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new NextResponse("Introuvable.", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return notFound();
  const supabase = await createClient();
  if (!supabase) return notFound();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Connectez-vous.", { status: 401, headers: { "Cache-Control": "no-store" } });

  const { data: slot, error } = await supabase
    .from("visit_slots")
    .select("id, inquiry_id, starts_at, duration_min, status")
    .eq("id", id)
    .maybeSingle();
  if (error || !slot || slot.status !== "accepte") return notFound();

  const { data: inq } = await supabase
    .from("inquiries")
    .select("seller_id, sender_id, property:properties!property_id ( title, city )")
    .eq("id", slot.inquiry_id)
    .maybeSingle();
  const q = inq as unknown as { seller_id: string; sender_id: string | null; property: { title: string; city: string | null } | { title: string; city: string | null }[] | null } | null;
  if (!q || (q.seller_id !== user.id && q.sender_id !== user.id)) return notFound();
  const prop = Array.isArray(q.property) ? q.property[0] : q.property;

  const site = (process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).replace(/\/+$/, "");
  const page = `${site}${q.seller_id === user.id ? "/demandes" : "/mes-demandes"}`;
  const title = prop?.title ?? "Bien immobilier";
  const ics = buildIcs({
    uid: slot.id,
    startsAt: slot.starts_at,
    durationMin: slot.duration_min,
    summary: `Visite : ${title}`,
    location: prop?.city ?? undefined,
    description: `Visite convenue sur E-Dome (${formatSlotRangeZurich(slot.starts_at, slot.duration_min)}, heure de Zurich). Échanges et changements : ${page}`,
    url: page,
  });
  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="visite-e-dome.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
