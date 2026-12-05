import { NextResponse, type NextRequest } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { closeMonth } from "@/lib/supabase/part-reseau-server";
import { monthKey, shiftMonth } from "@/lib/part-reseau";

/* ── /api/cron/part-reseau — clôture mensuelle de la Part du réseau ──────────

   Appelé chaque jour par Vercel Cron (vercel.json), avec
   `Authorization: Bearer <CRON_SECRET>`. Clôture le mois PRÉCÉDENT s'il ne
   l'est pas encore : la cagnotte et les montants sont figés dans
   pool_periods / pool_payouts (migration 018), avec l'empreinte du
   classement. Idempotent : un mois clôturé n'est jamais recalculé.
   Aucun versement n'est déclenché : les montants restent « calcule » tant
   que le règlement du programme n'est pas validé. La réponse ne contient
   que des compteurs. */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(req: NextRequest) {
  const authorized = isCronAuthorized(
    { authorization: req.headers.get("authorization"), cronSecret: req.headers.get("x-cron-secret") },
    process.env.CRON_SECRET,
  );
  if (!authorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const previous = shiftMonth(monthKey(new Date()), -1);
  const res = await closeMonth(previous);
  return NextResponse.json({ mois: previous, ...res }, { status: res.ok ? 200 : 500 });
}

export const GET = handle;
export const POST = handle;
