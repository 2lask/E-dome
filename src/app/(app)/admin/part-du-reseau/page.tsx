import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeMonth, loadFraudSignals, rankingHash } from "@/lib/supabase/part-reseau-server";
import { currentMonthKey, monthLabel, shiftMonth } from "@/lib/part-reseau";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Part du réseau (équipe)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /admin/part-du-reseau — contrôle de la cagnotte ─────────────────────────
   Le mois en cours (direct) et le mois précédent (ce que la clôture figera),
   avec les noms complets, les plafonds et l'empreinte. Lecture seule : la
   clôture est faite par /api/cron/part-reseau ; aucun versement n'existe tant
   que le règlement du programme n'est pas validé. Accès : EDOME_ADMIN_EMAILS. */

export default async function PartReseauAdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fadmin%2Fpart-du-reseau");
  if (!user.isAdmin === true) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-[20px] font-semibold">Accès réservé</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">Adresse à ajouter dans EDOME_ADMIN_EMAILS.</p>
      </div>
    );
  }
  const admin = createAdminClient();
  if (!admin) return <p className="text-muted-foreground">Clé de service absente.</p>;

  const current = currentMonthKey();
  const months = [current, shiftMonth(current, -1)];
  const results = await Promise.all(months.map((k) => computeMonth(k)));
  const signals = await Promise.all(results.map((r, i) => (r.ready ? loadFraudSignals(r.counted, months[i]) : [])));
  const ids = [...new Set([...results.flatMap((r) => r.dist.allocations.map((a) => a.userId)), ...signals.flat().flatMap((s) => s.members)])];
  const { data: profiles } = ids.length
    ? await admin.from("profiles").select("id, first_name, last_name").in("id", ids.slice(0, 1000))
    : { data: [] as Array<{ id: string; first_name: string | null; last_name: string | null }> };
  const name = new Map((profiles ?? []).map((p) => [p.id as string, `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "—"]));
  const closed = await admin.from("pool_periods").select("month, status, ranking_hash, pool_chf").in("month", months);
  const closedBy = new Map((closed.data ?? []).map((p) => [p.month as string, p]));

  return (
    <div className="mx-auto w-full max-w-5xl">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">La Part du réseau</h1>
      <p className="mt-1 text-[14px] text-muted-foreground">
        20 % du revenu E-Dome (part sur les règlements confirmés), répartis au classement. Programme en préparation : aucun versement.
        {closed.error && " Migration 018 non appliquée : pas d'historique ni de report."}
      </p>

      {months.map((k, i) => {
        const r = results[i];
        const c = closedBy.get(k);
        const hash = r.ready ? rankingHash(k, r.dist) : "";
        return (
          <section key={k} className="mt-8">
            <h2 className="text-[17px] font-semibold capitalize">
              {monthLabel(k)} {i === 0 ? "· en direct" : c ? `· clôturé (${c.status})` : "· sera figé à la prochaine clôture"}
            </h2>
            {!r.ready ? (
              <p className="mt-2 text-[14px] text-muted-foreground">Règlements indisponibles (Supabase ou migration 008).</p>
            ) : (
              <>
                <p className="mt-2 text-[14px] text-secondary-text">
                  Revenu {formatNumber(r.revenueChf, 2)} CHF · report entrant {formatNumber(r.carryInChf, 2)} CHF · cagnotte{" "}
                  <strong className="text-laiton">{formatNumber(r.dist.poolChf, 2)} CHF</strong> · {r.dist.places} places ·
                  reporté au mois suivant {formatNumber(r.dist.carryOverChf, 2)} CHF
                </p>
                <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
                  Empreinte {c ? `figée ${c.ranking_hash}` : `calculée ${hash}`}
                </p>
                {signals[i].length > 0 && (
                  <div className="mt-3 rounded-xl chip-warning-soft p-4 text-[13px] leading-relaxed">
                    <p className="font-semibold">À contrôler avant tout versement</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {signals[i].map((s) => (
                        <li key={`${s.kind}-${s.members.join("-")}`}>
                          <span className="font-medium">{s.members.map((m) => name.get(m) ?? m.slice(0, 8)).join(", ")}</span> : {s.detail}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2">Un signal n&apos;est pas une preuve : deux proches peuvent partager un compte ou se recommander honnêtement.</p>
                  </div>
                )}
                <div className="mt-3 overflow-x-auto rounded-xl border bg-card">
                  <table className="w-full text-[13px]">
                    <thead className="bg-paper text-left text-[12px] text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Rang</th>
                        <th className="px-3 py-2 font-medium">Membre</th>
                        <th className="px-3 py-2 text-right font-medium">Points</th>
                        <th className="px-3 py-2 text-right font-medium">Plafond sur 12 mois</th>
                        <th className="px-3 py-2 text-right font-medium">Montant</th>
                        <th className="px-3 py-2 font-medium">Limité</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {r.dist.allocations.length === 0 && (
                        <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">Personne n&apos;est classé.</td></tr>
                      )}
                      {r.dist.allocations.map((a) => (
                        <tr key={a.userId}>
                          <td className="num px-3 py-2">{a.rank}</td>
                          <td className="px-3 py-2">{name.get(a.userId) ?? a.userId.slice(0, 8)}</td>
                          <td className="num px-3 py-2 text-right">{formatNumber(a.points, 2)}</td>
                          <td className="num px-3 py-2 text-right">{formatNumber(r.scores.find((s) => s.userId === a.userId)?.ownFees12m ?? 0, 2)}</td>
                          <td className="num px-3 py-2 text-right font-medium text-laiton">{formatNumber(a.amountChf, 2)}</td>
                          <td className="px-3 py-2">{a.capped ? "oui" : ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
