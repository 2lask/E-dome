"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Coins, Link2, Handshake, ShieldCheck, Activity, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CtaBand, HeroActions, Section, SectionHeading } from "@/components/marketing/blocks";
import { FaqList } from "@/components/marketing/faq-list";
import { StepsTimeline } from "@/components/marketing/steps-timeline";
import { apporteurNetChf, type PrimedProperty } from "@/lib/my-property";
import { commissionLabel, netForApporteur } from "@/lib/commission";
import { formatNumber } from "@/lib/format";

/* ── « Gagner » pour un VISITEUR ─────────────────────────────────────────────
   Le modèle de commission v2 (courtage d'indication, art. 412 ss CO) :
   lien personnel tracé, commission fixe ou en % fixée par le vendeur, due à la
   conclusion par défaut. Les VRAIS biens à commission, un simulateur marqué
   comme tel, et des réponses franches. Aucun chiffre de traction inventé. */

const SIGNUP = "/auth/inscription?redirect=/apporteurs";

const FAQ = [
  {
    q: "Qui peut recommander ?",
    a: "Toute personne majeure résidant en Suisse (hors Tessin, où le courtage immobilier est soumis à autorisation). Pas besoin d'être un professionnel de l'immobilier.",
  },
  {
    q: "Comment le contact m'est-il attribué ?",
    a: "Par votre lien personnel. Toute personne qui l'ouvre puis contacte le vendeur dans les 60 jours vous est attribuée automatiquement, et la commission est figée au moment du contact.",
  },
  {
    q: "Quand la commission est-elle due ?",
    a: "Par défaut, quand la vente ou le bail est conclu grâce à la personne que vous avez amenée. Certains vendeurs offrant un montant fixe la versent dès qu'ils acceptent le contact : c'est indiqué sur l'annonce.",
  },
  {
    q: "Combien puis-je toucher ?",
    a: "Le vendeur fixe la commission : un montant fixe, ou de 0,1 % à 3 % du prix de vente. E-Dome retient 12 % de la commission (au minimum 3 CHF) ; le reste est pour vous. Rien n'est ajouté au prix payé par l'acheteur.",
  },
  {
    q: "Comment suis-je payé ?",
    a: "Directement par le vendeur, par TWINT ou virement. Le règlement est créé automatiquement à la vente et suivi jusqu'à votre confirmation. E-Dome ne détient jamais l'argent.",
  },
];

const STEPS = [
  { icon: Coins, t: "Choisissez un bien", d: "Chaque bien affiche sa commission et ce que vous touchez, net, avant toute démarche." },
  { icon: Link2, t: "Partagez votre lien", d: "Un lien personnel par bien. WhatsApp, SMS, e-mail : chaque visite et chaque contact sont suivis en direct." },
  { icon: Handshake, t: "Vente conclue, vous êtes payé", d: "La commission est calculée sur le prix final et réglée par le vendeur. Tout est horodaté." },
];

export function GagnerPublic({ offers }: { offers: PrimedProperty[] }) {
  return (
    <div className="mx-auto w-full max-w-6xl">
      {/* ── En-tête : promesse + simulateur ── */}
      <header className="grid items-start gap-10 border-b pb-12 pt-2 md:pb-16 md:pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0 lg:pt-4">
          <p className="eyebrow">Programme apporteur · gratuit</p>
          <h1 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-foreground md:text-[48px]">
            Votre réseau trouve l&apos;acheteur. Vous touchez la commission.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-secondary-text md:text-[17px]">
            Des propriétaires proposent une commission à qui leur amène le bon acheteur ou locataire. Prenez votre lien,
            envoyez-le à qui cherche : visites, contacts et vente vous sont attribués, la commission se calcule toute seule.
          </p>
          <HeroActions>
            <Button asChild size="lg">
              <Link href={SIGNUP}>Devenir apporteur — gratuit <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </Button>
            {offers.length > 0 && (
              <Button asChild size="lg" variant="outline">
                <a href="#biens">Voir les {offers.length} bien{offers.length > 1 ? "s" : ""} à commission</a>
              </Button>
            )}
          </HeroActions>
        </div>
        <Simulator />
      </header>

      <Section first labelledBy="comment">
        <SectionHeading id="comment" eyebrow="Comment ça marche" title="Trois gestes, la commission au bout." />
        <div className="mt-10">
          <StepsTimeline steps={STEPS.map((s) => ({ icon: <s.icon aria-hidden />, t: s.t, d: s.d }))} />
        </div>
      </Section>

      {/* Les vrais biens à commission */}
      <Section id="biens" labelledBy="biens-t" className="scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading id="biens-t" eyebrow="En ce moment" title="Biens à commission" />
          {offers.length > 0 && (
            <p className="text-[14px] text-muted-foreground">
              <strong className="font-semibold tabular-nums text-foreground">{offers.length}</strong> bien{offers.length > 1 ? "s" : ""}
            </p>
          )}
        </div>
        {offers.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
            <Coins className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-[15px] font-semibold">Les premiers biens à commission arrivent</p>
            <p className="mx-auto mt-1 max-w-md text-[14px] text-muted-foreground">
              E-Dome vient d&apos;ouvrir. Créez votre compte : vous verrez les biens à commission dès leur publication.
            </p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-3 sm:gap-4 md:grid-cols-2">
            {offers.slice(0, 8).map((o) => (
              <li key={o.primeId}>
                <Link href={`/explorer/${o.propertyId}`} className="group flex items-center gap-4 rounded-xl border bg-card p-3 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <span className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-subtle sm:h-24 sm:w-32">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={o.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-foreground">{o.title}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">
                      {o.city} · {o.transactionType === "vente" ? "Vente" : "Location"} · {commissionLabel(o.terms)}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant="prime">
                        {o.terms.kind === "pourcentage" ? "≈ " : ""}{formatNumber(Math.round(netForApporteur(o.amountChf)))} CHF
                      </Badge>
                      <span className="text-[12px] text-muted-foreground">net pour vous</span>
                    </span>
                  </span>
                  <ArrowRight className="mr-2 hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section label="Garanties">
        <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <Activity className="h-4 w-4 text-muted-foreground" aria-hidden /> Suivi en temps réel
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-secondary-text md:text-sm">Clics, contacts et ventes de vos liens s&apos;affichent à l&apos;instant dans votre tableau de bord.</p>
          </div>
          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden /> Un cadre légal clair
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-secondary-text md:text-sm">Courtage d&apos;indication (art. 412 ss CO) : conditions acceptées en ligne par le vendeur et horodatées.</p>
            <ul className="mt-4 space-y-2 border-t pt-4">
              {["Conditions acceptées", "Contact horodaté", "Commission figée"].map((t) => (
                <li key={t} className="flex items-center gap-2 text-[14px] text-foreground">
                  <Check className="h-4 w-4 text-leman" aria-hidden />{t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <Coins className="h-4 w-4 text-muted-foreground" aria-hidden /> Votre argent, en direct
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-secondary-text md:text-sm">Le vendeur vous paie directement. E-Dome suit le règlement, sans jamais détenir les fonds.</p>
          </div>
        </div>
      </Section>

      <Section labelledBy="faq">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-14">
          <div>
            <div className="lg:sticky lg:top-8">
              <SectionHeading id="faq" eyebrow="FAQ" title="Questions fréquentes" lead="Ce qu'il faut savoir avant de partager votre premier lien." />
              <Link href="/aide" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-leman underline-offset-4 hover:underline">
                Toute l&apos;aide <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
          <FaqList items={FAQ} openFirst />
        </div>
      </Section>

      <CtaBand title="Votre réseau vaut de l'argent. Créer un compte est gratuit." className="mb-4">
        <Button asChild size="lg">
          <Link href={SIGNUP}>Devenir apporteur <ArrowRight className="h-4 w-4" aria-hidden /></Link>
        </Button>
      </CtaBand>
    </div>
  );
}

/* Simulateur : vente (prix × taux) ou location (montant fixe). Les calculs
   sont ceux de `apporteurNetChf` ; le résultat est marqué « simulation ». */
function Simulator() {
  const [mode, setMode] = useState<"vente" | "location">("vente");
  const [price, setPrice] = useState(950_000);
  const [rate, setRate] = useState(1);
  const [fixed, setFixed] = useState(800);
  const gross = mode === "vente" ? Math.round(price * rate) / 100 : fixed;
  const net = apporteurNetChf(gross);
  const fee = Math.round((gross - net) * 100) / 100;
  const netPct = gross > 0 ? Math.max(0, Math.min(100, (net / gross) * 100)) : 0;

  return (
    <section aria-labelledby="sim-title" className="rounded-xl border bg-card">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sim-title" className="text-[15px] font-semibold tracking-[-0.01em]">Combien pouvez-vous toucher ?</h2>
          <Badge variant="secondary">simulation</Badge>
        </div>
        <div role="radiogroup" aria-label="Type de transaction" className="mt-4 inline-flex rounded-lg bg-subtle p-1">
          {(["vente", "location"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={`min-h-9 rounded-md px-4 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:min-h-11 ${mode === m ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}>
              {m === "vente" ? "Vente" : "Location"}
            </button>
          ))}
        </div>

        {mode === "vente" ? (
          <div className="mt-5 space-y-4">
            <Range label="Prix de vente" value={`${formatNumber(price)} CHF`} min={200_000} max={4_000_000} step={10_000} v={price} on={setPrice} />
            <Range label="Commission fixée par le vendeur" value={`${String(rate).replace(".", ",")} %`} min={0.1} max={3} step={0.1} v={rate} on={(n) => setRate(Math.round(n * 10) / 10)} />
          </div>
        ) : (
          <div className="mt-5">
            <Range label="Montant fixe offert par le propriétaire" value={`${formatNumber(fixed)} CHF`} min={100} max={3000} step={50} v={fixed} on={setFixed} />
          </div>
        )}
      </div>

      <div className="rounded-b-xl border-t bg-paper p-5 sm:p-6">
        <p className="text-[13px] text-muted-foreground">Vous touchez, net</p>
        <p className="mt-1.5 text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-laiton sm:text-[36px]" aria-live="polite">
          {formatNumber(Math.round(net))} CHF
        </p>
        <div aria-hidden className="mt-4 flex h-2 overflow-hidden rounded-full bg-subtle">
          <span className="h-full bg-leman" style={{ width: `${netPct}%` }} />
          <span className="h-full flex-1 bg-chart-2" />
        </div>
        <dl className="mt-4 space-y-1.5 text-[13px] text-secondary-text">
          <div className="flex justify-between gap-3"><dt>Commission payée par le vendeur</dt><dd className="tabular-nums">{formatNumber(Math.round(gross))} CHF</dd></div>
          <div className="flex justify-between gap-3"><dt>Part E-Dome (12 %)</dt><dd className="tabular-nums">− {formatNumber(Math.round(fee))} CHF</dd></div>
        </dl>
        <p className="mt-4 text-[12px] leading-snug text-muted-foreground">Exemple de calcul. Chaque vendeur fixe sa commission ; elle est due quand la vente ou le bail est conclu.</p>
      </div>
    </section>
  );
}

function Range({ label, value, min, max, step, v, on }: {
  label: string; value: string; min: number; max: number; step: number; v: number; on: (n: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-muted-foreground">{label}</span>
        <span className="text-[15px] font-semibold tabular-nums text-foreground">{value}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => on(Number(e.target.value))}
        className="mt-1 h-11 w-full cursor-pointer accent-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
    </label>
  );
}
