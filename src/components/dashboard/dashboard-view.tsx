"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight, Check, Copy, FileText, Inbox, Link2, Megaphone, MessageSquare, MousePointerClick, Plus, QrCode,
  Building2, Share2, PlayCircle,
} from "lucide-react";
import { TrendChart } from "./trend-chart";
import { LiveActivity } from "./live-activity";
import { LiveNow, SourcesCard } from "./sources-card";
import { ApporteurAlertsCard } from "./apporteur-alerts";
import { MetricStrip, PropertyThumb } from "./metric-strip";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Dashboard } from "@/lib/supabase/dashboard-actions";
import type { Period } from "@/lib/dashboard-stats";
import { PERIODS } from "@/lib/dashboard-stats";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Tableau de bord (vue) ───────────────────────────────────────────────────
   Deux casquettes, un écran : « Mes ventes » (vendeur, agence) et « Mes
   apports » (apporteur). Chiffres réels, recalculés à chaque événement reçu en
   direct. Présentation (DESIGN.md v2, modèle Stripe Home) : PageHeader posé
   sur le fond, onglets soulignés et période en contrôle segmenté, puis UN
   chiffre principal et les autres en rangée sans cadre (`MetricStrip`), puis
   des cartes blanches bordées (graphique, entonnoir, provenance, tableaux).
   Le laiton n'écrit que les montants de commission non nuls. */

const chf = (n: number) => `${formatNumber(Math.round(n))} CHF`;
const pct = (n: number) => `${String(n).replace(".", ",")} %`;
const plural = (n: number, one: string, many = `${one}s`) => (n > 1 ? many : one);

/* Bords horizontaux d'une carte (20/24 px) pour les contenus pleine largeur. */
const PX = "px-5 sm:px-6";

export function DashboardView({ data, period, titles, initialTab }: { data: Dashboard; period: Period; titles: Record<string, string>; initialTab?: "apports" }) {
  const [tab, setTab] = useState<"ventes" | "apports">(initialTab === "apports" && data.apporteur ? "apports" : data.seller ? "ventes" : "apports");
  const s = data.seller;
  const a = data.apporteur;
  const showApports = (tab === "apports" || !s) && !!a;

  const description = showApports
    ? `Clics, leads et commissions de vos liens sur les ${period} derniers jours.`
    : s
      ? `Vues, leads et ventes de vos annonces sur les ${period} derniers jours.`
      : "Vos ventes et vos recommandations, au même endroit.";

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-6"
        title="Tableau de bord"
        description={description}
        actions={
          showApports ? (
            <>
              <Button variant="outline" asChild><Link href="/reglements">Mes règlements</Link></Button>
              <Button asChild><Link href="/explorer?prime=1"><Link2 className="h-4 w-4" aria-hidden />Recommander un bien</Link></Button>
            </>
          ) : s ? (
            <>
              <Button variant="outline" asChild><Link href="/demandes"><Inbox className="h-4 w-4" aria-hidden />Mes demandes</Link></Button>
              <Button asChild><Link href="/publier"><Plus className="h-4 w-4" aria-hidden />Publier un bien</Link></Button>
            </>
          ) : null
        }
      />

      {(s || a) && (
        <div className={cn("mb-8 md:flex md:items-end md:justify-between md:gap-6", s && a && "md:border-b")}>
          {s && a ? (
            <Tabs value={tab} defaultValue={tab} onValueChange={(v) => setTab(v as "ventes" | "apports")}>
              <TabsList variant="line" aria-label="Vue" className="md:border-b-0">
                <TabsTrigger value="ventes">Mes ventes</TabsTrigger>
                <TabsTrigger value="apports">Mes apports</TabsTrigger>
              </TabsList>
            </Tabs>
          ) : null}
          <div className={cn("flex flex-wrap items-center justify-between gap-x-5 gap-y-3", s && a ? "mt-4 md:mt-0 md:justify-end md:pb-2" : "md:w-full")}>
            {showApports && a ? <LiveNow count={a.liveNow} what="sur vos liens" /> : s ? <LiveNow count={s.liveNow} what="sur vos annonces" /> : null}
            <PeriodSwitch period={period} apports={tab === "apports"} />
          </div>
        </div>
      )}

      {!data.ready && (
        <p role="status" className="mb-6 rounded-lg bg-subtle px-4 py-3 text-[13px] leading-relaxed text-secondary-text">
          Le suivi des vues et des liens d&apos;apporteurs arrive très bientôt. Les leads sont déjà comptés.
        </p>
      )}

      <ApporteurAlertsCard
        alerts={data.alerts ?? []}
        accordHref={(propertyId) => {
          const l = a?.links.find((x) => x.propertyId === propertyId);
          return l ? `/apporteurs/accord/${l.linkId}` : null;
        }}
      />

      {!s && !a ? (
        <div className="space-y-6">
          {/* Aperçu honnête : les chiffres que l'écran suivra, encore vides. */}
          <section aria-label="Vos chiffres, dès la première activité" className="overflow-hidden rounded-xl border bg-card">
            <dl className="grid grid-cols-2 md:grid-cols-4 [&>*]:border-border max-md:[&>*:nth-child(-n+2)]:border-b max-md:[&>*:nth-child(odd)]:border-r md:[&>*+*]:border-l">
              {["Vues", "Leads", "Ventes", "Commissions"].map((l) => (
                <div key={l} className="px-5 py-4 sm:px-6 sm:py-5">
                  <dt className="text-[13px] text-muted-foreground">{l}</dt>
                  <dd className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.02em] text-muted-foreground sm:text-[28px]">—</dd>
                </div>
              ))}
            </dl>
            <div className={cn(PX, "flex items-center gap-3 border-t bg-paper/60 py-3 text-[13px] text-muted-foreground")}>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-border-strong" aria-hidden />
              Vos chiffres s&apos;afficheront ici en direct, dès votre premier bien publié ou votre premier lien partagé.
            </div>
          </section>

          <section className="grid gap-3 sm:gap-4 md:grid-cols-2" aria-label="Pour commencer">
            <StartPath
              n="01"
              icon={Plus}
              title="Vous vendez ou louez ?"
              text="Publiez avec photos et vidéo, proposez une commission : vues, leads et ventes s'affichent ici en direct."
            >
              <Button asChild className="group"><Link href="/publier">Publier un bien <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden /></Link></Button>
            </StartPath>
            <StartPath
              n="02"
              icon={Megaphone}
              title="Vous connaissez du monde ?"
              text="Prenez votre lien sur un bien à commission, partagez-le : chaque clic, lead et vente est suivi ici."
            >
              <Button asChild variant="outline" className="group"><Link href="/explorer?prime=1">Trouver un bien à recommander <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden /></Link></Button>
            </StartPath>
          </section>
        </div>
      ) : !showApports && s ? (
        <SellerPanel s={s} titles={titles} linkIds={data.linkIds} period={period} />
      ) : a ? (
        <ApporteurPanel a={a} titles={titles} linkIds={data.linkIds} period={period} />
      ) : null}
    </div>
  );
}

/* Période : contrôle segmenté de liens (l'URL porte la période). */
function PeriodSwitch({ period, apports }: { period: Period; apports: boolean }) {
  return (
    <nav aria-label="Période" className="inline-flex items-center gap-0.5 rounded-lg bg-subtle p-1">
      {PERIODS.map((p) => (
        <Link key={p} href={`/tableau-de-bord?p=${p}${apports ? "&vue=apports" : ""}`} scroll={false} aria-current={p === period ? "page" : undefined}
          className={cn(
            "inline-flex h-8 min-w-12 items-center justify-center rounded-md px-3 text-[13px] font-medium tabular-nums transition-colors duration-150 max-md:h-10",
            p === period ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}>
          {p} j
        </Link>
      ))}
    </nav>
  );
}

/* ── Mes ventes ───────────────────────────────────────────────────────────── */
function SellerPanel({ s, titles, linkIds, period }: { s: NonNullable<Dashboard["seller"]>; titles: Record<string, string>; linkIds: string[]; period: Period }) {
  return (
    <div className="space-y-4">
      <MetricStrip
        label="Chiffres clés"
        className="mb-8"
        primary={{ label: `Vues sur ${period} jours`, value: formatNumber(s.views), hint: `${formatNumber(s.visitors)} ${plural(s.visitors, "visiteur unique", "visiteurs uniques")}` }}
        items={[
          { label: "Leads", value: formatNumber(s.leads), hint: `${pct(s.conversion)} de conversion` },
          { label: "Ventes", value: formatNumber(s.sales), hint: `${s.visits} ${plural(s.visits, "visite")} · ${s.offers} ${plural(s.offers, "offre")}` },
          { label: "Commissions dues", value: chf(s.commissions), commission: true, hint: `${pct(s.viaApporteurs)} des vues via un apporteur` },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <section aria-label="Vues et leads">
            <CardHeader className="pb-0 sm:pb-0">
              <CardTitle>Vues et leads</CardTitle>
              <CardDescription>Par jour, sur {period} jours</CardDescription>
            </CardHeader>
            <div className={cn(PX, "pb-5 pt-5 sm:pb-6")}>
              <TrendChart series={s.series} />
              <p className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-4 text-[13px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><Share2 className="h-3.5 w-3.5" aria-hidden /><span className="font-semibold tabular-nums text-foreground">{s.shares}</span> {plural(s.shares, "partage")}</span>
                <span className="inline-flex items-center gap-1.5"><PlayCircle className="h-3.5 w-3.5" aria-hidden /><span className="font-semibold tabular-nums text-foreground">{s.videoPlays}</span> {plural(s.videoPlays, "vidéo lue", "vidéos lues")}</span>
              </p>
            </div>
          </section>
        </Card>
        <Card className="min-w-0 overflow-hidden">
          <section aria-label="Activité en direct" className="h-full">
            <LiveActivity titles={titles} linkIds={linkIds} />
          </section>
        </Card>
      </div>

      <Card>
        <section aria-label="Chiffre d'affaires">
          <CardHeader className="border-b">
            <CardTitle>Chiffre d&apos;affaires</CardTitle>
            <CardDescription>Ventes conclues et offres en cours sur la période</CardDescription>
          </CardHeader>
          <dl className="grid grid-cols-2 md:grid-cols-4">
            <Money label="Ventes conclues" value={s.revenue} className="border-b md:border-b-0" />
            <Money label="Commissions dues" value={s.commissions} tone="commission" className="border-b border-l md:border-b-0" />
            <Money label="Net vendeur" value={s.net} className="md:border-l" />
            <Money label="En négociation" value={s.pipelineValue} hint="prix demandé des biens avec une offre" className="border-l" />
          </dl>
          <div className={cn(PX, "border-t py-4")}>
            <RevenueSplit revenue={s.revenue} net={s.net} commissions={s.commissions} />
          </div>
        </section>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <section aria-label="Entonnoir de vente">
            <CardHeader className="border-b">
              <CardTitle>Entonnoir de vente</CardTitle>
              <CardDescription>Taux de passage d&apos;une étape à la suivante</CardDescription>
            </CardHeader>
            <div className={cn(PX, "py-5 sm:py-6")}>
              <Funnel steps={s.funnel} />
            </div>
          </section>
        </Card>
        <Card className="min-w-0">
          <section aria-label="Provenance des visiteurs" className="h-full">
            <SourcesCard sources={s.sources} title="D'où viennent vos visiteurs"
              empty="La provenance des visites (WhatsApp, QR code, e-mail, Facebook, recherche…) s'affiche ici dès les prochaines visites. Partagez avec les boutons d'E-Dome : chaque canal est reconnu." />
          </section>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 overflow-hidden">
          <section aria-label="Meilleurs apporteurs">
            <CardHeader className="border-b">
              <CardTitle>Meilleurs apporteurs</CardTitle>
              <CardDescription>Classés par commissions, puis par leads apportés</CardDescription>
            </CardHeader>
            {s.topApporteurs.length === 0 ? (
              <EmptyNote icon={Megaphone}>Aucun lead apporté sur la période. Une commission attractive fait venir les apporteurs.</EmptyNote>
            ) : (
              <TopApporteurs rows={s.topApporteurs} />
            )}
          </section>
        </Card>
        <Card className="min-w-0 overflow-hidden">
          <section aria-label="Performance par bien">
            <CardHeader className="border-b">
              <CardTitle>Performance par bien</CardTitle>
              <CardDescription>Vues, leads et conversion</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm" asChild className="-mr-2 max-md:min-h-11"><Link href="/mes-biens">Mes biens <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link></Button>
              </CardAction>
            </CardHeader>
            <ListingTable rows={s.topListings} />
          </section>
        </Card>
      </div>
    </div>
  );
}

/* ── Mes apports ──────────────────────────────────────────────────────────── */
function ApporteurPanel({ a, titles, linkIds, period }: { a: NonNullable<Dashboard["apporteur"]>; titles: Record<string, string>; linkIds: string[]; period: Period }) {
  return (
    <div className="space-y-4">
      <MetricStrip
        label="Chiffres clés"
        className="mb-8"
        primary={{ label: "Gains nets", value: chf(a.commissionsEarned), commission: true, hint: a.commissionsPending > 0 ? `≈ ${chf(a.commissionsPending)} net encore en cours` : "Aucun gain en cours pour l'instant" }}
        items={[
          { label: "Clics sur mes liens", value: formatNumber(a.clicks), hint: `${formatNumber(a.visitors)} ${plural(a.visitors, "personne")}` },
          { label: "Leads apportés", value: formatNumber(a.leads), hint: "contacts reçus par les vendeurs" },
          { label: "Ventes", value: formatNumber(a.sales), hint: `${chf(a.revenueGenerated)} de ventes générées` },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <section aria-label="Clics et leads de mes liens">
            <CardHeader className="pb-0 sm:pb-0">
              <CardTitle>Clics et leads de mes liens</CardTitle>
              <CardDescription>Par jour, sur {period} jours</CardDescription>
            </CardHeader>
            <div className={cn(PX, "pb-5 pt-5 sm:pb-6")}>
              <TrendChart series={a.series} viewsLabel="Clics" />
            </div>
          </section>
        </Card>
        <Card className="min-w-0 overflow-hidden">
          <section aria-label="Activité en direct" className="h-full">
            <LiveActivity titles={titles} linkIds={linkIds} />
          </section>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <section aria-label="Mes liens">
          <CardHeader className="border-b">
            <CardTitle>Mes liens</CardTitle>
            <CardDescription>{a.links.length} {plural(a.links.length, "lien personnel", "liens personnels")} · gains nets pour vous</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild className="-mr-2 max-md:min-h-11"><Link href="/reglements">Mes règlements <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link></Button>
            </CardAction>
          </CardHeader>
          {a.links.length === 0 ? (
            <EmptyNote icon={Link2}>Aucun lien pour l&apos;instant. Prenez votre lien sur un bien à commission depuis l&apos;espace Gagner.</EmptyNote>
          ) : (
            <ul className="divide-y">
              {a.links.map((l) => (
                <li key={l.code} className={cn(PX, "flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:gap-6")}>
                  <Link href={`/explorer/${l.propertyId}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-md">
                    <PropertyThumb src={l.cover} />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium group-hover:underline">{l.title}</span>
                      <span className="block truncate font-mono text-[12px] text-muted-foreground">ref={l.code}</span>
                    </span>
                  </Link>
                  <dl className="grid grid-cols-4 gap-x-4 text-[13px] sm:gap-x-6 lg:w-auto lg:text-right">
                    <Cell label="Clics" value={formatNumber(l.clicks)} />
                    <Cell label="Leads" value={formatNumber(l.leads)} />
                    <Cell label="Ventes" value={formatNumber(l.sales)} />
                    <Cell label="Gagné (net)" value={chf(l.earned)} commission={l.earned > 0} />
                  </dl>
                  <span className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild className="max-md:min-h-11 max-md:flex-1">
                      <Link href={`/messages?l=${l.linkId}`} title="Écrire au propriétaire"><MessageSquare className="h-4 w-4" aria-hidden />Écrire</Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild className="max-md:min-h-11 max-md:flex-1">
                      <Link href={`/apporteurs/accord/${l.linkId}`} title="Récapitulatif de l'accord, imprimable"><FileText className="h-4 w-4" aria-hidden />Accord</Link>
                    </Button>
                    <CopyLink path={`/explorer/${l.propertyId}?ref=${l.code}`} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <section aria-label="Provenance des clics" className="h-full">
            <SourcesCard sources={a.sources} title="Où vos liens fonctionnent"
              empty="Dès les prochains clics, vous verrez ici d'où ils viennent : WhatsApp, QR code, e-mail, réseaux sociaux. Partagez depuis votre kit pour que chaque canal soit reconnu." />
          </section>
        </Card>
        <Card className="min-w-0">
          <section aria-label="Votre kit de partage" className="flex h-full flex-col">
            <CardHeader className="border-b">
              <CardTitle>Kit de partage</CardTitle>
              <CardDescription>Votre lien, partout où l&apos;on vous écoute</CardDescription>
            </CardHeader>
            <div className={cn(PX, "flex flex-1 flex-col justify-between gap-5 py-5 sm:py-6")}>
              <ul className="space-y-3 text-[14px] text-secondary-text">
                <li className="flex gap-3"><QrCode className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />Le QR code de votre lien, pour une affiche, une carte de visite ou l&apos;écran du téléphone.</li>
                <li className="flex gap-3"><MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />Des messages prêts à envoyer et un bouton par canal.</li>
                <li className="flex gap-3"><MousePointerClick className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />Chaque scan et chaque clic vous sont attribués.</li>
              </ul>
              <Button variant="outline" asChild className="w-fit">
                <Link href="/apporteurs#biens"><QrCode className="h-4 w-4" aria-hidden />Ouvrir mes kits</Link>
              </Button>
            </div>
          </section>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <section aria-label="Mes leads, étape par étape">
          <CardHeader className="border-b">
            <CardTitle>Mes leads, étape par étape</CardTitle>
            <CardDescription>Le vendeur fait avancer chaque lead ; l&apos;identité de l&apos;acheteur reste entre lui et le vendeur.</CardDescription>
          </CardHeader>
          {a.leadList.length === 0 ? (
            <EmptyNote icon={Inbox}>Aucun lead pour l&apos;instant. Partagez vos liens : chaque contact reçu par un vendeur apparaîtra ici avec son étape.</EmptyNote>
          ) : (
            <ul className="divide-y">
              {a.leadList.map((l) => (
                <li key={l.id} className={cn(PX, "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 text-[13px] md:flex md:gap-6")}>
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <PropertyThumb src={l.cover} />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium">{l.title}</span>
                      <span className="block text-[12px] text-muted-foreground">Lead du {new Date(l.createdAt).toLocaleDateString("fr-CH")}</span>
                    </span>
                  </span>
                  <span className={cn("shrink-0 whitespace-nowrap text-right text-[14px] tabular-nums md:order-last md:w-28", l.final ? "font-semibold text-laiton" : "text-muted-foreground")}>
                    {l.status === "fermee" ? "—" : `${l.final ? "" : "≈ "}${chf(l.netChf)}`}
                  </span>
                  <span className="col-span-2 md:col-span-1">
                    <LeadSteps status={l.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Card>
    </div>
  );
}

/* Les étapes d'un lead : piste à points reliés — franchies, en cours, à venir (ou perdu). */
const LEAD_STEPS: { key: string; label: string }[] = [
  { key: "nouvelle", label: "Contact" },
  { key: "en-cours", label: "Échange" },
  { key: "visite", label: "Visite" },
  { key: "offre", label: "Offre" },
  { key: "conclue", label: "Vendu" },
];
function LeadSteps({ status }: { status: string }) {
  if (status === "fermee") return <span className="inline-flex min-h-[22px] items-center rounded-md bg-subtle px-2 text-[12px] font-medium text-secondary-text">Sans suite</span>;
  const at = Math.max(0, LEAD_STEPS.findIndex((s) => s.key === status));
  return (
    <ol className="flex items-start" aria-label={`Étape : ${LEAD_STEPS[at]?.label}`}>
      {LEAD_STEPS.map((s, i) => {
        const done = i < at, cur = i === at;
        return (
          <li key={s.key} className="relative flex w-[52px] flex-col items-center sm:w-[60px]" aria-current={cur ? "step" : undefined}>
            {i > 0 && (
              <span aria-hidden className={cn("absolute right-1/2 top-[5px] h-px w-full", i <= at ? "bg-leman" : "bg-border")} />
            )}
            <span aria-hidden className={cn("relative z-10 flex h-[11px] w-[11px] items-center justify-center rounded-full border-2",
              done || cur ? "border-leman" : "border-border-strong", done ? "bg-leman" : "bg-card")}>
              {cur && <span className="h-[3px] w-[3px] rounded-full bg-leman" />}
            </span>
            <span className={cn("mt-1.5 text-[12px] leading-none", cur ? "font-medium text-foreground" : "text-muted-foreground")}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Money({ label, value, tone, hint, className }: { label: string; value: number; tone?: "commission"; hint?: string; className?: string }) {
  return (
    <div className={cn("min-w-0 px-5 py-4 sm:px-6 sm:py-5", className)}>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1.5 truncate text-[20px] font-semibold leading-tight tracking-[-0.02em] tabular-nums sm:text-[22px]", tone === "commission" && value > 0 ? "text-laiton" : "text-foreground")}>
        {chf(value)}
      </dd>
      {hint && <dd className="mt-1 text-[12px] text-muted-foreground">{hint}</dd>}
    </div>
  );
}

/* Répartition réelle des ventes conclues : net vendeur (léman) / commissions (neutre). */
function RevenueSplit({ revenue, net, commissions }: { revenue: number; net: number; commissions: number }) {
  if (revenue <= 0) {
    return <p className="text-[13px] text-muted-foreground">La répartition entre net vendeur et commissions s&apos;affiche dès la première vente conclue.</p>;
  }
  const c = Math.min(100, (commissions / revenue) * 100);
  const n = Math.min(100 - c, (net / revenue) * 100);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-subtle sm:flex-1" role="img" aria-label={`Net vendeur ${Math.round(n)} %, commissions ${Math.round(c * 10) / 10} % des ventes conclues`}>
        <span className="h-full bg-chart-1" style={{ width: `${n}%` }} />
        <span className="h-full bg-chart-4" style={{ width: `${c}%` }} />
      </div>
      <p className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
        <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-[2px] bg-chart-1" aria-hidden />Net vendeur <span className="font-medium tabular-nums text-foreground">{Math.round(n)} %</span></span>
        <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-[2px] bg-chart-4" aria-hidden />Commissions <span className="font-medium tabular-nums text-foreground">{String(Math.round(c * 10) / 10).replace(".", ",")} %</span></span>
      </p>
    </div>
  );
}

/* Entonnoir : une barre horizontale par étape, alignée à gauche, sur la même
   échelle ; le taux de passage depuis l'étape précédente à droite. */
function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="space-y-3.5">
      {steps.map((st, i) => {
        const prev = i > 0 ? steps[i - 1].value : 0;
        const rate = i > 0 && prev > 0 ? Math.min(100, Math.round((st.value / prev) * 100)) : null;
        const w = st.value ? Math.max(2, (st.value / max) * 100) : 0;
        return (
          <li key={st.label} className="grid grid-cols-[76px_minmax(0,1fr)_40px_48px] items-center gap-3 text-[13px] sm:grid-cols-[88px_minmax(0,1fr)_48px_56px]">
            <span className="truncate text-secondary-text">{st.label}</span>
            <span className="h-2 overflow-hidden rounded-full bg-subtle" aria-hidden>
              <span className={cn("block h-full rounded-full", i === 0 ? "bg-chart-2" : "bg-chart-1")} style={{ width: `${w}%` }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{formatNumber(st.value)}</span>
            <span className="text-right text-[12px] tabular-nums text-muted-foreground">
              {rate !== null ? `${rate} %` : <span className="sr-only">Point de départ</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const edgeL = "pl-5 sm:pl-6";
const edgeR = "pr-5 sm:pr-6";

function TopApporteurs({ rows }: { rows: NonNullable<Dashboard["seller"]>["topApporteurs"] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={edgeL}>Apporteur</TableHead>
          <TableHead className="text-right">Leads</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Ventes</TableHead>
          <TableHead className={cn("text-right", edgeR)}>Commissions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((x, i) => (
          <TableRow key={x.name}>
            <TableCell className={edgeL}>
              <span className="flex min-w-0 items-center gap-3">
                <span className="w-4 shrink-0 text-right text-[12px] tabular-nums text-muted-foreground">{i + 1}</span>
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-[12px] font-medium text-secondary-text">{initials(x.name)}</span>
                <span className="min-w-0 truncate font-medium">{x.name}</span>
              </span>
            </TableCell>
            <TableCell className="text-right">{x.leads}</TableCell>
            <TableCell className="hidden text-right sm:table-cell">{x.sales}</TableCell>
            <TableCell className={cn("whitespace-nowrap text-right font-semibold", x.commissions > 0 ? "text-laiton" : "text-foreground", edgeR)}>{chf(x.commissions)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ListingTable({ rows }: { rows: NonNullable<Dashboard["seller"]>["topListings"] }) {
  if (rows.length === 0) return <EmptyNote icon={Building2}>Aucun bien en ligne sur la période.</EmptyNote>;
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={edgeL}>Bien</TableHead>
          <TableHead className="text-right">Vues</TableHead>
          <TableHead className="text-right">Leads</TableHead>
          <TableHead className={cn("text-right", edgeR)}>Conversion</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((p) => (
          <TableRow key={p.id}>
            <TableCell className={cn(edgeL, "py-2")}>
              <Link href={`/explorer/${p.id}`} className="group flex min-h-11 items-center gap-3 rounded-md">
                <PropertyThumb src={p.cover} className="hidden sm:flex" />
                <span className="line-clamp-2 font-medium group-hover:underline">{p.title}</span>
              </Link>
            </TableCell>
            <TableCell className="text-right">{formatNumber(p.views)}</TableCell>
            <TableCell className="text-right font-medium">{formatNumber(p.leads)}</TableCell>
            <TableCell className={cn("whitespace-nowrap text-right", edgeR)}>{pct(p.conversion)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Cell({ label, value, commission = false }: { label: string; value: string; commission?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 whitespace-nowrap font-semibold tabular-nums", commission ? "text-laiton" : "text-foreground")}>{value}</dd>
    </div>
  );
}

function StartPath({ n, icon: Icon, title, text, children }: { n: string; icon: React.ComponentType<{ className?: string }>; title: string; text: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg border bg-paper" aria-hidden>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </span>
        <span className="num text-[12px] font-medium text-muted-foreground" aria-hidden>{n}</span>
      </div>
      <h2 className="mt-5 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em]">{title}</h2>
      <p className="mt-1.5 max-w-prose flex-1 text-[14px] leading-relaxed text-muted-foreground">{text}</p>
      <div className="mt-5">{children}</div>
    </Card>
  );
}

function EmptyNote({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className={cn(PX, "flex items-start gap-3 py-5 text-[13px] leading-relaxed text-muted-foreground")}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

function CopyLink({ path }: { path: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" variant="outline" size="sm" className="max-md:min-h-11 max-md:flex-1"
      onClick={() => { void navigator.clipboard.writeText(`${window.location.origin}${path}`); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      {done ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}{done ? "Copié" : "Copier le lien"}
    </Button>
  );
}
