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
  #accord article { border: 0 !important; padding: 0 !important; }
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

      <article className="rounded-xl border bg-card px-5 py-7 sm:px-8 md:px-12 md:py-12 print:border-0 print:p-0">
        <header>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <p className="eyebrow">Récapitulatif d&apos;accord d&apos;apport</p>
            <p className="num text-[12.5px] text-muted-foreground">Généré le {generatedLabel}</p>
          </div>
          <h1 className="mt-3 text-balance text-[24px] font-semibold leading-[1.2] tracking-[-0.022em] md:text-[28px]">
            {p?.title ?? "Bien"}
          </h1>
          <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-muted-foreground">
            {a.viewer === "apporteur"
              ? "Ce que le propriétaire a promis pour les contacts venus par votre lien, et où en sont ces contacts."
              : "Ce que vous avez promis à cet apporteur pour les contacts venus par son lien, et où en sont ces contacts."}
          </p>

          {/* Les trois chiffres de l'accord, en rangée sans cadre. */}
          <dl className="mt-8 grid grid-cols-1 gap-y-4 border-y py-5 sm:grid-cols-3 sm:gap-y-0 sm:py-6">
            <div className="min-w-0 sm:pr-6">
              <dt className="text-[13px] text-muted-foreground">Commission en vigueur</dt>
              <dd className={`num mt-1.5 text-[20px] font-semibold leading-tight tracking-[-0.015em] md:text-[22px] ${a.current ? "text-laiton" : "text-foreground"}`}>
                {a.current ? commissionLabel(a.current) : "—"}
              </dd>
            </div>
            <div className="min-w-0 sm:border-l sm:px-6">
              <dt className="text-[13px] text-muted-foreground">Leads attribués</dt>
              <dd className="num mt-1.5 text-[20px] font-semibold leading-tight tracking-[-0.015em] md:text-[22px]">{a.leadsFailed ? "—" : a.leads.length}</dd>
            </div>
            <div className="min-w-0 sm:border-l sm:pl-6">
              <dt className="text-[13px] text-muted-foreground">Conclus</dt>
              <dd className="num mt-1.5 text-[20px] font-semibold leading-tight tracking-[-0.015em] md:text-[22px]">{a.leadsFailed ? "—" : concluded.length}</dd>
            </div>
          </dl>
        </header>

        {/* ── Le bien et les parties ─────────────────────────────────────── */}
        <section aria-labelledby="bien-titre" className="mt-10">
          <h2 id="bien-titre" className={H2}>Le bien et les parties</h2>
          <dl className="mt-4 grid gap-x-10 gap-y-4 text-[14px] sm:grid-cols-2">
            <Row label="Bien">
              {p ? <Link href={`/explorer/${p.id}`} className="font-medium text-leman hover:underline">{p.title}</Link> : "—"}
            </Row>
            <Row label="Localité">{p ? formatLocality(p.postalCode, p.city) : "—"}</Row>
            <Row label={tx === "vente" ? "Prix demandé" : "Loyer demandé"}>
              {p ? <span className="num whitespace-nowrap">{chf(p.price)}{UNIT[tx] ?? ""}</span> : "—"}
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
        <section aria-labelledby="conditions-titre" className={SECTION}>
          <h2 id="conditions-titre" className={H2}>Conditions de la commission en vigueur</h2>
          {a.current ? (
            <>
              <p className="mt-3 text-[15px] leading-relaxed text-foreground">
                <span className="num font-semibold text-laiton">{commissionLabel(a.current)}</span>, {dueLabel(a.current, tx)}.
              </p>
              {a.current.acceptedAt && (
                <p className="mt-1 text-[14px] text-muted-foreground">Conditions acceptées par le propriétaire le {day(a.current.acceptedAt)}.</p>
              )}
              {!a.current.active && (
                <p className="mt-4 rounded-lg bg-subtle px-4 py-3 text-[13px] leading-relaxed text-secondary-text">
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
        <section aria-labelledby="leads-titre" className={SECTION}>
          <h2 id="leads-titre" className={H2}>Leads attribués à ce lien</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {a.leadsFailed
              ? "La liste n'a pas pu être lue pour le moment. Réessayez plus tard."
              : `${a.leads.length} lead${a.leads.length > 1 ? "s" : ""}${concluded.length ? `, dont ${concluded.length} conclu${concluded.length > 1 ? "s" : ""}` : ""}. Aucune donnée de l'acheteur n'apparaît ici.`}
          </p>
          {!a.leadsFailed && a.leads.length === 0 && (
            <p className="mt-4 text-[14px] text-muted-foreground">Aucun lead attribué à ce lien pour l&apos;instant.</p>
          )}
          {a.leads.length > 0 && (
            <>
              {/* Bureau et impression : un tableau. */}
              <table className="mt-4 hidden w-full text-[13px] sm:table print:table">
                <thead>
                  <tr className="border-b text-left text-[12px] text-muted-foreground">
                    <th scope="col" className="py-2.5 pr-3 font-medium">Lead</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Attribué le</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Conditions figées</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Statut</th>
                    <th scope="col" className="py-2.5 pl-3 text-right font-medium">Conclusion</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {a.leads.map((l) => {
                    const c = leadCommission(l);
                    return (
                      <tr key={l.id} className="align-top">
                        <td className="py-3 pr-3 font-mono text-[12px] text-muted-foreground">#{l.id.slice(0, 8)}</td>
                        <td className="num px-3 py-3 whitespace-nowrap">{day(l.createdAt)}</td>
                        <td className="px-3 py-3">{l.terms ? `${commissionLabel(l.terms)}, ${dueLabel(l.terms, tx)}` : "—"}</td>
                        <td className="px-3 py-3">{statusLabel(l.status)}</td>
                        <td className="py-3 pl-3 text-right"><Conclusion l={l} c={c} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {/* Mobile : une ligne par lead, sans défilement horizontal. */}
              <ul className="mt-4 divide-y border-y sm:hidden print:hidden">
                {a.leads.map((l) => {
                  const c = leadCommission(l);
                  return (
                    <li key={l.id} className="py-3.5 text-[13px]">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="font-mono text-[12px] text-muted-foreground">#{l.id.slice(0, 8)}</span>
                        <span className="font-medium">{statusLabel(l.status)}</span>
                      </p>
                      <p className="mt-1 text-secondary-text">Attribué le <span className="num">{day(l.createdAt)}</span></p>
                      <p className="mt-0.5 text-secondary-text">{l.terms ? `${commissionLabel(l.terms)}, ${dueLabel(l.terms, tx)}` : "—"}</p>
                      {l.status === "conclue" && l.closedAt ? <div className="mt-1.5"><Conclusion l={l} c={c} /></div> : null}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        {/* ── Règles ─────────────────────────────────────────────────────── */}
        <section aria-labelledby="regles-titre" className={SECTION}>
          <h2 id="regles-titre" className={H2}>Les règles de l&apos;accord</h2>
          <ol className="mt-4 space-y-4 text-[14px] leading-relaxed text-secondary-text">
            {[
              [`Attribution de ${REF_DAYS} jours.`, `Une personne qui ouvre ce lien puis écrit au propriétaire dans les ${REF_DAYS} jours est attribuée à l'apporteur (le dernier lien utilisé compte).`],
              ["Conditions figées.", "Les conditions en vigueur à l'arrivée du lead sont enregistrées avec lui : le propriétaire ne peut ni retirer l'apporteur de ce lead, ni modifier la commission promise pour ce lead. Une vente indiquée conclue est définitive, sauf correction par E-Dome."],
              [`Répartition ${NET_PCT} / ${SHARE_PCT}.`, `La part d'E-Dome, ${SHARE_PCT}\u00a0% (${FLOOR_CHF}\u00a0CHF au minimum), est comprise dans la commission, jamais ajoutée au prix : l'apporteur reçoit ${NET_PCT}\u00a0% de la commission.`],
              ["Paiement.", "Quand le propriétaire indique la vente ou le bail conclu et son prix final, la commission est calculée et un règlement dû est créé. Le propriétaire la verse directement à l'apporteur, qui en confirme la réception. E-Dome ne détient jamais les fonds."],
              ["Désaccord.", "Les parties peuvent saisir E-Dome, qui met l'historique à leur disposition, sans se prononcer sur le fond."],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
                <span className="num pt-px text-[13px] text-muted-foreground">{i + 1}.</span>
                <span className="max-w-[68ch]"><span className="font-medium text-foreground">{t}</span> {d}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* ── Références ─────────────────────────────────────────────────── */}
        <section aria-labelledby="refs-titre" className={SECTION}>
          <h2 id="refs-titre" className={H2}>Références</h2>
          <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-secondary-text">
            <li>
              Conditions générales d&apos;E-Dome, section 7 « Programme d&apos;apporteurs » :{" "}
              <Link href="/conditions#apporteurs" className="break-words font-medium text-leman hover:underline">{site}/conditions#apporteurs</Link>
            </li>
            <li>
              Conditions générales d&apos;E-Dome, section 6 « Rémunération d&apos;E-Dome et prix » :{" "}
              <Link href="/conditions#remuneration" className="break-words font-medium text-leman hover:underline">{site}/conditions#remuneration</Link>
            </li>
            <li>Code des obligations : art. 412 ss (courtage), art. 413 (commission due quand le contrat est conclu grâce à l&apos;indication), art. 417 (réduction d&apos;une commission excessive).</li>
          </ul>
        </section>

        <p className="mt-10 border-t pt-5 text-[12px] leading-relaxed text-muted-foreground">
          Ce document récapitule les données enregistrées sur E-Dome à la date indiquée. Il ne constitue pas un contrat distinct :
          l&apos;accord résulte des conditions acceptées en ligne par le propriétaire et des conditions générales.
        </p>
      </article>
    </div>
  );
}

const H2 = "text-[15px] font-semibold leading-snug tracking-[-0.01em]";
const SECTION = "mt-10 border-t pt-8";

function Conclusion({ l, c }: { l: AccordLead; c: { gross: number; net: number } | null }) {
  if (!(l.status === "conclue" && l.closedAt)) return <span className="text-muted-foreground">—</span>;
  return (
    <>
      <span className="num">{day(l.closedAt)}</span>
      {l.salePrice ? <span className="num block text-[12px] text-muted-foreground">prix final {chf(l.salePrice)}</span> : null}
      {c ? <span className="num block text-[12px]">commission <span className="font-semibold text-laiton">{chf(c.gross)}</span>, dont {chf(c.net)} net pour l&apos;apporteur</span> : null}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-b pb-3">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words">{children}</dd>
    </div>
  );
}
