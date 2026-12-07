import { NextResponse, type NextRequest } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { remindOverdueInvoices } from "@/lib/supabase/invoice-server";
import { purgeOldTraces } from "@/lib/supabase/retention";

/* ── /api/cron/entretien — l'entretien quotidien ─────────────────────────────

   Appelé chaque jour par Vercel Cron (vercel.json), avec
   `Authorization: Bearer <CRON_SECRET>` : un rappel unique pour chaque facture
   E-Dome échue (migration 019), puis l'effacement des traces arrivées au bout
   de la durée promise dans la politique de confidentialité. La réponse ne
   contient que des compteurs. */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(req: NextRequest) {
  const authorized = isCronAuthorized(
    { authorization: req.headers.get("authorization"), cronSecret: req.headers.get("x-cron-secret") },
    process.env.CRON_SECRET,
  );
  if (!authorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const factures = await remindOverdueInvoices();
  const purge = await purgeOldTraces();
  return NextResponse.json({ factures, purge });
}

export const GET = handle;
export const POST = handle;
