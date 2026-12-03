import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { loadAccord, type AccordLead } from "@/lib/supabase/accord-server";
import { PrintButton } from "@/components/apport/print-button";
import { commissionChf, commissionLabel, dueLabel, netForApporteur } from "@/lib/commission";
import { EDOME_PRIME_SHARE, PRIME_FLOOR } from "@/lib/pricing/catalog";
import { REF_DAYS } from "@/lib/tracking";
import { STATUS_LABEL, type DemandeStatus } from "@/lib/demandes";
import { frDay } from "@/lib/my-property";
import { formatLocality } from "@/lib/swiss-listing";
import { formatNumber } from "@/lib/format";
import { zurichDay } from "@/lib/trust";

export const metadata: Metadata = { title: "Récapitulatif d'accord d'apport", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /apporteurs/accord/[linkId] — le récapitulatif d'un accord d'apport ─────
   Pour l'apporteur du lien (sa preuve) et pour le propriétaire du bien (ce
   qu'il a promis). Le bien, les conditions en vigueur, chaque lead attribué
   avec ses conditions FIGÉES, son statut et sa date de conclusion, puis les
   règles (60 jours, répartition, paiement) et les références. Aucune donnée
   de l'acheteur. Imprimable : la coquille de l'application est masquée à
   l'impression (CSS ci-dessous), le bouton appelle window.print().
   Accès : RLS d'apport_links + contrôle serveur (`loadAccord`). */

const SHARE_PCT = Math.round(EDOME_PRIME_SHARE * 100);
const NET_PCT = 100 - SHARE_PCT;
const FLOOR_CHF = PRIME_FLOOR.cents / 100;

const UNIT: Record<string, string> = { vente: "", "location-lt": " / mois", "location-ct": " / nuit" };
const chf = (v: number) => `${formatNumber(v, v % 1 ? 2 : 0)} CHF`;
const day = (iso: string) => frDay(zurichDay(iso));
const statusLabel = (s: string) => STATUS_LABEL[s as DemandeStatus] ?? s;

/* Masquer la coquille (barre latérale, barres mobiles, boutons flottants) et
   imprimer le récapitulatif seul, sur fond blanc. */
const PRINT_CSS = `
@media print {
  @page { margin: 16mm 14mm; }
  html, body { background: white !important; }
  .app-shell > aside, .app-shell > nav, .app-content > header, .app-shell .fixed { display: none !important; }
  .app-content { padding-left: 0 !important; }
  .app-content > main { padding: 0 !important; }
  #accord a { color: inherit; text-decoration: none; }
  #accord section { break-inside: avoid; }
}`;

function leadCommission(l: AccordLead): { gross: number; net: number } | null {
  if (l.status !== "conclue" || !l.terms) return null;
  const gross = commissionChf(l.terms, l.salePrice);
  return gross === null ? null : { gross, net: netForApporteur(gross) };
}

export default async function AccordPage({ params }: { params: Promise<{ linkId: string }> }) {
  const { linkId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/auth/connexion?redirect=${encodeURIComponent(`/apporteurs/accord/${linkId}`)}`);
  const a = await loadAccord(linkId);
  if (!a) notFound();

  const p = a.property;
  const tx = p?.transactionType ?? "vente";
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
  const generated = new Date();
  const generatedLabel = `${day(generated.toISOString())} à ${generated.toLocaleTimeString("fr-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit" })}`;
  const concluded = a.leads.filter((l) => l.status === "conclue");

  return (
    <div id="accord" className="mx-auto w-full max-w-3xl">
      <style>{PRINT_CSS}</style>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={a.viewer === "apporteur" ? "/tableau-de-bord?vue=apports" : `/messages?l=${a.linkId}`}
          className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-medium text-secondary-text transition-colors duration-150 hover:bg-subtle hover:text-foreground max-md:min-h-11"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> {a.viewer === "apporteur" ? "Tableau de bord" : "Messages"}
        </Link>
        <PrintButton />
      </div>

      <header>
        <p className="eyebrow">Récapitulatif d&apos;accord d&apos;apport</p>
        <h1 className="mt-1.5 text-balance text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] md:text-[28px]">
          {p?.title ?? "Bien"}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          {a.viewer === "apporteur"
            ? "Ce que le propriétaire a promis pour les contacts venus par votre lien, et où en sont ces contacts."
            : "Ce que vous avez promis à cet apporteur pour les contacts venus par son lien, et où en sont ces contacts."}{" "}
          Généré le {generatedLabel}.
        </p>
      </header>

      <div className="mt-8 space-y-4">
        {/* ── Le bien et les parties ─────────────────────────────────────── */}
        <section aria-labelledby="bien-titre" className="rounded-xl border bg-card p-5 sm:p-6">
          <h2 id="bien-titre" className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Le bien et les parties</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-3 text-[14px] sm:grid-cols-2">
            <Row label="Bien">
              {p ? <Link href={`/explorer/${p.id}`} className="font-medium text-leman hover:underline">{p.title}</Link> : "—"}
            </Row>
            <Row label="Localité">{p ? formatLocality(p.postalCode, p.city) : "—"}</Row>
            <Row label={tx === "vente" ? "Prix demandé" : "Loyer demandé"}>
              {p ? <span className="tabular-nums">{chf(p.price)}{UNIT[tx] ?? ""}</span> : "—"}
            </Row>
            <Row label="Lien personnel">
              <span className="font-mono text-[13px]">ref={a.code}</span>
              <span className="text-muted-foreground"> · créé le {day(a.linkCreatedAt)}</span>
            </Row>
            <Row label="Propriétaire">{a.ownerName ?? "—"}</Row>
            <Row label="Apporteur">{a.apporteurName ?? "—"}</Row>
          </dl>
        </section>

        {/* ── Conditions en vigueur ──────────────────────────────────────── */}
        <section aria-labelledby="conditions-titre" className="rounded-xl border bg-card p-5 sm:p-6">
          <h2 id="conditions-titre" className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Conditions de la commission en vigueur</h2>
          {a.current ? (
            <>
              <p className="mt-3 text-[20px] font-semibold leading-tight tracking-[-0.01em] tabular-nums text-laiton">{commissionLabel(a.current)}</p>
              <p className="mt-1 text-[14px] text-secondary-text">
                {dueLabel(a.current, tx)}
                {a.current.acceptedAt ? ` · conditions acceptées par le propriétaire le ${day(a.current.acceptedAt)}` : ""}
              </p>
              {!a.current.active && (
                <p className="mt-3 rounded-lg border bg-subtle px-3 py-2 text-[13px] text-secondary-text">
                  La commission n&apos;est plus active sur ce bien : les nouveaux contacts ne sont plus rémunérés. Les leads déjà
                  attribués gardent leurs conditions figées, ci-dessous.
                </p>
              )}
            </>
          ) : (
            <p className="mt-3 text-[14px] text-muted-foreground">Aucune commission enregistrée sur ce bien.</p>
          )}
        </section>

        {/* ── Leads attribués ────────────────────────────────────────────── */}
        <section aria-labelledby="leads-titre" className="overflow-hidden rounded-xl border bg-card">
          <div className="p-5 sm:p-6">
            <h2 id="leads-titre" className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Leads attribués à ce lien</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {a.leadsFailed
                ? "La liste n'a pas pu être lue pour le moment. Réessayez plus tard."
                : `${a.leads.length} lead${a.leads.length > 1 ? "s" : ""}${concluded.length ? `, dont ${concluded.length} conclu${concluded.length > 1 ? "s" : ""}` : ""}. Aucune donnée de l'acheteur n'apparaît ici.`}
            </p>
          </div>
          {!a.leadsFailed && a.leads.length === 0 && (
            <p className="border-t px-5 py-6 text-[14px] text-muted-foreground sm:px-6">Aucun lead attribué à ce lien pour l&apos;instant.</p>
          )}
          {a.leads.length > 0 && (
            <div className="overflow-x-auto border-t">
              <table className="w-full min-w-[560px] text-[13px]">
                <thead>
                  <tr className="bg-subtle text-left text-[12px] font-medium text-muted-foreground">
                    <th scope="col" className="px-5 py-2.5 font-medium sm:px-6">Lead</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Attribué le</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Conditions figées</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Statut</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-medium sm:px-6">Conclusion</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {a.leads.map((l) => {
                    const c = leadCommission(l);
                    return (
                      <tr key={l.id} className="align-top">
                        <td className="px-5 py-3 font-mono text-[12px] text-muted-foreground sm:px-6">#{l.id.slice(0, 8)}</td>
                        <td className="px-3 py-3 tabular-nums">{day(l.createdAt)}</td>
                        <td className="px-3 py-3">{l.terms ? `${commissionLabel(l.terms)}, ${dueLabel(l.terms, tx)}` : "—"}</td>
                        <td className="px-3 py-3">{statusLabel(l.status)}</td>
                        <td className="px-5 py-3 text-right sm:px-6">
                          {l.status === "conclue" && l.closedAt ? (
                            <>
                              <span className="tabular-nums">{day(l.closedAt)}</span>
                              {l.salePrice ? <span className="block text-[12px] tabular-nums text-muted-foreground">prix final {chf(l.salePrice)}</span> : null}
                              {c ? <span className="block text-[12px] tabular-nums">commission <span className="font-semibold text-laiton">{chf(c.gross)}</span>, dont {chf(c.net)} net pour l&apos;apporteur</span> : null}
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ── Règles ─────────────────────────────────────────────────────── */}
        <section aria-labelledby="regles-titre" className="rounded-xl border bg-card p-5 sm:p-6">
          <h2 id="regles-titre" className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Les règles de l&apos;accord</h2>
          <ul className="mt-3 space-y-3 text-[14px] leading-relaxed text-secondary-text">
            <li>
              <span className="font-medium text-foreground">Attribution de {REF_DAYS} jours.</span> Une personne qui ouvre ce lien puis écrit
              au propriétaire dans les {REF_DAYS} jours est attribuée à l&apos;apporteur (le dernier lien utilisé compte).
            </li>
            <li>
              <span className="font-medium text-foreground">Conditions figées.</span> Les conditions en vigueur à l&apos;arrivée du lead sont
              enregistrées avec lui : le propriétaire ne peut ni retirer l&apos;apporteur de ce lead, ni modifier la commission promise
              pour ce lead. Une vente indiquée conclue est définitive, sauf correction par E-Dome.
            </li>
            <li>
              <span className="font-medium text-foreground">Répartition {NET_PCT} / {SHARE_PCT}.</span> La part d&apos;E-Dome, {SHARE_PCT} %
              ({FLOOR_CHF} CHF au minimum), est comprise dans la commission, jamais ajoutée au prix : l&apos;apporteur reçoit {NET_PCT} % de la
              commission.
            </li>
            <li>
              <span className="font-medium text-foreground">Paiement.</span> Quand le propriétaire indique la vente ou le bail conclu et son
              prix final, la commission est calculée et un règlement dû est créé. Le propriétaire la verse directement à l&apos;apporteur,
              qui en confirme la réception. E-Dome ne détient jamais les fonds.
            </li>
            <li>
              <span className="font-medium text-foreground">Désaccord.</span> Les parties peuvent saisir E-Dome, qui met l&apos;historique à
              leur disposition, sans se prononcer sur le fond.
            </li>
          </ul>
        </section>

        {/* ── Références ─────────────────────────────────────────────────── */}
        <section aria-labelledby="refs-titre" className="rounded-xl border bg-card p-5 sm:p-6">
          <h2 id="refs-titre" className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Références</h2>
          <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-secondary-text">
            <li>
              Conditions générales d&apos;E-Dome, section 7 « Programme d&apos;apporteurs » :{" "}
              <Link href="/conditions#apporteurs" className="font-medium text-leman hover:underline">{site}/conditions#apporteurs</Link>
            </li>
            <li>
              Conditions générales d&apos;E-Dome, section 6 « Rémunération d&apos;E-Dome et prix » :{" "}
              <Link href="/conditions#remuneration" className="font-medium text-leman hover:underline">{site}/conditions#remuneration</Link>
            </li>
            <li>Code des obligations : art. 412 ss (courtage), art. 413 (commission due quand le contrat est conclu grâce à l&apos;indication), art. 417 (réduction d&apos;une commission excessive).</li>
          </ul>
        </section>

        <p className="pt-2 text-[12px] leading-relaxed text-muted-foreground">
          Ce document récapitule les données enregistrées sur E-Dome à la date indiquée. Il ne constitue pas un contrat distinct :
          l&apos;accord résulte des conditions acceptées en ligne par le propriétaire et des conditions générales.
        </p>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}
