import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { searchPublicProperties } from "@/lib/supabase/property-actions";
import { deliverNow, isEmailConfigured } from "@/lib/email/notify";
import { alertFilters, isAlertDue, notifyBaseline } from "@/lib/alerts";
import { isCronAuthorized } from "@/lib/cron-auth";
import { serializeExplorerParams } from "@/lib/explorer-params";
import { alertToken } from "@/lib/unsubscribe";

/* ── /api/cron/alertes — e-mails des alertes de recherche (migration 015) ────

   Appelé par Vercel Cron (vercel.json, une fois par jour), qui envoie
   l'en-tête `Authorization: Bearer <CRON_SECRET>`. Un autre planificateur
   peut aussi l'appeler avec `x-cron-secret: <CRON_SECRET>`. Sans le bon
   secret, ou si CRON_SECRET n'est pas configuré : 401, rien n'est lu.

   `?frequence=instantanee` ne traite que les alertes « dès que possible »
   (à appeler plus souvent, si le planificateur le permet). Sans paramètre :
   toutes les alertes actives dues (les quotidiennes au plus une fois toutes
   les 20 heures).

   Pour chaque alerte due : la recherche de l'Explorer, limitée aux biens
   publiés depuis le dernier e-mail (ou depuis la création de l'alerte) ;
   s'il y en a, un e-mail (titres et lien), puis `last_notified_at`. Sans
   Resend configuré : rien n'est envoyé ni marqué (comportement de
   notifyUser). La réponse ne contient que des compteurs, jamais d'adresse. */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];

async function handle(req: NextRequest) {
  const authorized = isCronAuthorized(
    { authorization: req.headers.get("authorization"), cronSecret: req.headers.get("x-cron-secret") },
    process.env.CRON_SECRET,
  );
  if (!authorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  if (!isEmailConfigured()) {
    return NextResponse.json({ ok: true, verifiees: 0, envoyes: 0, raison: "Resend non configuré : aucun e-mail envoyé." });
  }
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ok: false, raison: "Clé de service absente." }, { status: 503 });

  const onlyInstant = req.nextUrl.searchParams.get("frequence") === "instantanee";
  let q = admin
    .from("saved_searches")
    .select("id, user_id, label, params, frequency, active, created_at, last_notified_at")
    .eq("active", true)
    .order("created_at", { ascending: true })
    .limit(2000);
  if (onlyInstant) q = q.eq("frequency", "instantanee");
  const { data, error } = await q;
  if (error) {
    if (MISSING.includes(error.code ?? "")) return NextResponse.json({ ok: true, verifiees: 0, envoyes: 0, raison: "Migration 015 non appliquée." });
    return NextResponse.json({ ok: false, raison: "Lecture des alertes impossible." }, { status: 500 });
  }

  /* Repère pris AVANT les recherches : un bien publié pendant le passage
     sera, au pire, annoncé deux fois, jamais oublié. */
  const startedAt = Date.now();
  const stamp = new Date(startedAt).toISOString();
  let verifiees = 0;
  let envoyes = 0;
  let echecs = 0;

  for (const a of (data ?? []) as {
    id: string; user_id: string; label: string; params: unknown; frequency: string; active: boolean; created_at: string; last_notified_at: string | null;
  }[]) {
    if (!isAlertDue(a, startedAt)) continue;
    if (Date.now() - startedAt > 50_000) break; // marge sous maxDuration : le reste au prochain passage
    verifiees++;
    const filters = alertFilters(a.params);
    const res = await searchPublicProperties(filters, { createdAfter: notifyBaseline(a) });
    if (res.failed) { echecs++; continue; }
    if (res.total === 0) continue;
    const sent = await deliverNow(a.user_id, {
      kind: "alerte-recherche",
      alertLabel: a.label,
      titles: res.items.map((p) => p.title),
      total: res.total,
      query: serializeExplorerParams(filters),
      alertId: a.id,
      unsubToken: alertToken(a.id) ?? undefined,
    });
    if (!sent) continue;
    envoyes++;
    await admin.from("saved_searches").update({ last_notified_at: stamp }).eq("id", a.id);
  }

  return NextResponse.json({ ok: true, verifiees, envoyes, echecs });
}

export const GET = handle;
export const POST = handle;
