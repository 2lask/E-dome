import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEmailConfigured } from "@/lib/email/notify";

/* ── /api/sante — état de la plateforme, pour une surveillance externe ───────
   À brancher sur un service de surveillance (UptimeRobot, Better Stack…) :
   200 si la base répond, 503 sinon. La réponse ne contient que des
   booléens et une durée : aucun secret, aucune donnée. Jamais mise en cache. */

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  const admin = createAdminClient();
  let db = false;
  if (admin) {
    const { error } = await admin.from("properties").select("id", { count: "exact", head: true }).limit(1);
    db = !error;
  }
  const body = {
    ok: db,
    base: db,
    emails: isEmailConfigured(),
    facturation: Boolean(process.env.EDOME_PAYOUT_IBAN && process.env.EDOME_BILLING_TOWN),
    taches: Boolean(process.env.CRON_SECRET),
    ms: Date.now() - started,
  };
  return NextResponse.json(body, { status: db ? 200 : 503, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
