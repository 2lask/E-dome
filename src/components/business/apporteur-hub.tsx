"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, Check, Coins, Copy, Eye, FileText, Handshake, Inbox, Link2, Loader2, MessageCircle, MousePointerClick, QrCode, Radio, Search, Sparkles, Target,
} from "lucide-react";
import { ShareKit } from "@/components/share/share-kit";
import { withSource } from "@/lib/tracking";
import { PayoutForm } from "@/components/reglements/payout-form";
import type { PayoutProfile } from "@/lib/reglements";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { getOrCreateMyLink } from "@/lib/supabase/apport-actions";
import { commissionLabel, dueLabel, netForApporteur } from "@/lib/commission";
import type { PrimedProperty } from "@/lib/my-property";
import type { ApporteurStats } from "@/lib/dashboard-stats";
import { formatNumber } from "@/lib/format";
import { track } from "@/components/listing/track";
import { cn } from "@/lib/utils";

/* ── Espace apporteur (membre) ───────────────────────────────────────────────
   Le cœur de l'apport d'affaires : chaque bien à commission avec ce que JE
   touche (net), et en un geste mon lien personnel tracé (copie, WhatsApp).
   Les liens déjà créés arrivent du serveur avec leurs clics, leads et ventes.
   Présentation (DESIGN.md) : PageHeader, chiffres réels des 30 derniers jours
   en StatGrid, puis la liste des biens en cartes sobres. Le gain net est le
   seul texte laiton de chaque carte. */

type LinkStat = ApporteurStats["links"][number];

const KINDS = [["tous", "Tous"], ["vente", "Vente"], ["location", "Location"]] as const;

export function ApporteurHub({ offers, stats, payout = null }: { offers: PrimedProperty[]; stats: ApporteurStats | null; payout?: PayoutProfile | null }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"tous" | "vente" | "location">("tous");
  const byProperty = useMemo(() => new Map((stats?.links ?? []).map((l) => [l.propertyId, l])), [stats]);

  const shown = offers.filter((o) => {
    if (kind === "vente" && o.transactionType !== "vente") return false;
    if (kind === "location" && o.transactionType === "vente") return false;
    const q = query.trim().toLowerCase();
    return !q || o.title.toLowerCase().includes(q) || o.city.toLowerCase().includes(q);
  });

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-6"
        eyebrow="Espace apporteur"
        title="Recommander un bien"
        description="Prenez votre lien sur un bien, envoyez-le à qui cherche : par message, par e-mail ou avec votre QR code. Chaque visite, lead et vente venus de votre lien vous sont attribués 60 jours, et la commission est calculée automatiquement."
        actions={
          <Button variant="outline" asChild>
            <Link href="/tableau-de-bord?vue=apports">Mon tableau de bord <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </Button>
        }
      />

      <section aria-label="Mes chiffres sur 30 jours">
        <StatGrid>
          <StatCard icon={MousePointerClick} label="Clics sur mes liens" value={formatNumber(stats?.clicks ?? 0)} hint={`${formatNumber(stats?.visitors ?? 0)} personnes · 30 jours`} />
          <StatCard icon={Inbox} label="Leads apportés" value={formatNumber(stats?.leads ?? 0)} hint="30 derniers jours" />
          <StatCard icon={Handshake} label="Ventes conclues" value={formatNumber(stats?.sales ?? 0)} hint={`${formatNumber(stats?.revenueGenerated ?? 0)} CHF de ventes`} />
          <StatCard icon={Coins} label="Gagné, net" value={`${formatNumber(Math.round(stats?.commissionsEarned ?? 0))} CHF`} tone="commission"
            hint={`≈ ${formatNumber(Math.round(stats?.commissionsPending ?? 0))} CHF en cours`} />
        </StatGrid>
      </section>

      {!(payout?.iban || payout?.twintPhone) && <PayoutBanner payout={payout} />}

      <section id="biens" aria-labelledby="biens-titre" className="mt-10 scroll-mt-20">
        <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="biens-titre" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Biens à recommander</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {offers.length === 0 ? "Aucun pour l'instant." : `${offers.length} bien${offers.length > 1 ? "s" : ""} avec commission · montants nets pour vous`}
            </p>
          </div>
          {offers.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="min-w-0 sm:w-60">
                <span className="sr-only">Rechercher un bien</span>
                <Input leadingIcon={Search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ville ou titre" />
              </label>
              <div role="tablist" aria-label="Type de transaction" className="inline-flex w-fit items-center gap-0.5 rounded-lg bg-subtle p-1">
                {KINDS.map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={kind === k}
                    onClick={() => setKind(k)}
                    className={cn(
                      "inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium transition-colors duration-150 max-md:h-10",
                      kind === k ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {offers.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="Les premiers biens à commission arrivent"
            description="Dès qu'un propriétaire propose une commission, son bien apparaît ici avec votre gain. Vous vendez vous-même ? Publiez et proposez une commission : le réseau travaille pour vous."
            action={{ label: "Publier un bien", href: "/publier" }}
          />
        ) : shown.length === 0 ? (
          <EmptyState icon={Search} title="Aucun bien ne correspond à cette recherche" description="Essayez une autre ville, ou affichez tous les types." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {shown.map((o) => <OfferCard key={o.primeId} offer={o} link={byProperty.get(o.propertyId)} />)}
          </ul>
        )}
      </section>

      <section aria-labelledby="conseils-titre" className="mt-10">
        <h2 id="conseils-titre" className="mb-4 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Bonnes pratiques</h2>
        <Card>
          <ol className="grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
            {[
              { t: "Ciblez une personne", d: "Un message personnel à quelqu'un qui cherche vraiment convertit bien mieux qu'un partage à tout votre réseau.", icon: Target },
              { t: "Toujours votre lien", d: "C'est lui qui prouve que le contact vient de vous. Sans lien, pas d'attribution automatique.", icon: Link2 },
              { t: "Suivez en direct", d: "Votre tableau de bord montre chaque clic et chaque lead à l'instant où il arrive : relancez au bon moment.", icon: Radio },
            ].map((c) => (
              <li key={c.t} className="p-5 sm:p-6">
                <c.icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                <p className="mt-3 text-[15px] font-semibold leading-snug tracking-[-0.01em]">{c.t}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{c.d}</p>
              </li>
            ))}
          </ol>
        </Card>
      </section>
    </div>
  );
}

/* Sans TWINT ni IBAN, un vendeur ne peut pas payer l'apporteur : on le dit
   en tête, avec le formulaire sur place. */
function PayoutBanner({ payout }: { payout: PayoutProfile | null }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  if (done) return null;
  return (
    <Card className="mt-4 p-5 sm:p-6">
      <section aria-label="Coordonnées de paiement">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Coins className="hidden h-5 w-5 shrink-0 text-muted-foreground sm:block" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-snug">Une étape pour être payé</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">Ajoutez votre TWINT ou votre IBAN : le vendeur vous paie directement à la vente, E-Dome ne touche jamais l&apos;argent.</p>
          </div>
          {!open && <Button className="w-full sm:w-auto" onClick={() => setOpen(true)}>Ajouter maintenant <ArrowRight className="h-4 w-4" aria-hidden /></Button>}
        </div>
        {open && <div className="mt-5 max-w-2xl border-t pt-5"><PayoutForm initial={payout} onSaved={() => setDone(true)} submitLabel="Enregistrer mes coordonnées" /></div>}
      </section>
    </Card>
  );
}

function OfferCard({ offer: o, link }: { offer: PrimedProperty; link?: LinkStat }) {
  const [code, setCode] = useState<string | null>(link?.code ?? null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [kitOpen, setKitOpen] = useState(false);
  const net = Math.round(netForApporteur(o.amountChf));
  const pct = o.terms.kind === "pourcentage";
  const urlOf = (c: string) => `${window.location.origin}/explorer/${o.propertyId}?ref=${c}`;

  const ensure = async (): Promise<string | null> => {
    if (code) return urlOf(code);
    setBusy(true);
    setError("");
    const res = await getOrCreateMyLink(o.propertyId);
    setBusy(false);
    if (!res.ok) { setError(res.error); return null; }
    setCode(res.code);
    return urlOf(res.code);
  };

  const copy = async () => {
    const url = await ensure();
    if (!url) return;
    try { await navigator.clipboard.writeText(url); } catch { setError("Copie impossible : ouvrez le bien pour partager."); return; }
    track(o.propertyId, "partage");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const whatsapp = async () => {
    /* Fenêtre ouverte tout de suite (sinon bloquée), adresse posée ensuite. */
    const w = window.open("", "_blank");
    if (w) w.opener = null;
    const url = await ensure();
    if (!url) { w?.close(); return; }
    track(o.propertyId, "partage");
    const text = `${o.title} à ${o.city} — je pense que ça peut t'intéresser : ${withSource(url, "whatsapp")}`;
    const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;
    if (w) w.location.href = wa; else window.location.href = wa;
  };

  const priceLabel = o.price > 0 ? `${formatNumber(o.price)} CHF${o.transactionType !== "vente" ? "/mois" : ""}` : "";

  return (
    <li className="group flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors duration-150 hover:border-border-strong">
      <Link href={`/explorer/${o.propertyId}`} tabIndex={-1} aria-hidden className="relative block aspect-[4/3] overflow-hidden bg-subtle">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={o.cover} alt="" className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]" />
        <span className="glass-chip absolute left-3 top-3">{o.transactionType === "vente" ? "À vendre" : "À louer"}</span>
      </Link>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Link href={`/explorer/${o.propertyId}`} className="truncate rounded-sm text-[15px] font-semibold leading-snug tracking-[-0.01em] hover:underline">{o.title}</Link>
        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
          {o.city}{priceLabel ? ` · ${priceLabel}` : ""}
        </p>

        <div className="mt-4 border-t pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-muted-foreground">Vous touchez, net</p>
            <p className="shrink-0 whitespace-nowrap text-[20px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-laiton">
              {pct ? "≈ " : ""}{formatNumber(net)} <span className="text-[13px] font-semibold tracking-normal">CHF</span>
            </p>
          </div>
          <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground">{commissionLabel(o.terms)} · {dueLabel(o.terms, o.transactionType)}</p>
        </div>

        {link && (
          <div className="mt-4 flex items-center gap-4 rounded-lg bg-subtle px-3 py-1 text-[13px] text-secondary-text">
            <span className="inline-flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /><span className="font-semibold tabular-nums text-foreground">{link.clicks}</span> {link.clicks > 1 ? "clics" : "clic"}</span>
            <span className="inline-flex items-center gap-1.5"><Inbox className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /><span className="font-semibold tabular-nums text-foreground">{link.leads}</span> {link.leads > 1 ? "leads" : "lead"}</span>
            {link.sales > 0 && <span className="inline-flex items-center gap-1.5"><Handshake className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /><span className="font-semibold tabular-nums text-foreground">{link.sales}</span> vente{link.sales > 1 ? "s" : ""}</span>}
            <Link href={`/apporteurs/accord/${link.linkId}`} title="Récapitulatif de l'accord, imprimable" className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-md px-1.5 font-medium text-leman hover:underline max-md:min-h-11">
              <FileText className="h-3.5 w-3.5" aria-hidden />Accord
            </Link>
            <Link href={`/messages?l=${link.linkId}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-1.5 font-medium text-leman hover:underline max-md:min-h-11">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden />Écrire
            </Link>
          </div>
        )}

        <div className="mt-auto grid grid-cols-[1fr_1fr_auto] gap-2 pt-4">
          <Button className="px-2.5" onClick={() => void copy()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            {copied ? "Copié" : code ? "Copier mon lien" : "Mon lien"}
          </Button>
          <Button variant="outline" className="px-2.5" onClick={() => void whatsapp()} disabled={busy}>
            <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
          </Button>
          <Button variant="outline" size="icon" aria-label="Kit de partage : QR code et messages" title="QR code et messages"
            onClick={async () => { if (await ensure()) setKitOpen(true); }} disabled={busy}>
            <QrCode className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        {code && kitOpen && (
          <ShareKit open={kitOpen} onOpenChange={setKitOpen} propertyId={o.propertyId} url={urlOf(code)}
            title={o.title} city={o.city} cover={o.cover}
            priceLabel={priceLabel || undefined}
            gainLine={`Vous touchez ${pct ? "≈ " : ""}${formatNumber(net)} CHF net`} />
        )}
        {error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>}
      </div>
    </li>
  );
}
