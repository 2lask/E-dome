"use client";

import { useState } from "react";
import { useEarlyInput } from "@/lib/use-early-input";
import Link from "next/link";
import { ArrowRight, Coins, ShieldCheck, Activity, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Cover } from "@/components/ui/cover";
import { EmptyState } from "@/components/ui/empty-state";
import { BrandPage, Container, CtaBand, HeroActions, Section, SectionHeading } from "@/components/marketing/blocks";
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
  { t: "Choisissez un bien", d: "Chaque bien affiche sa commission et ce que vous touchez, net, avant toute démarche." },
  { t: "Partagez votre lien", d: "Un lien personnel par bien. WhatsApp, SMS, e-mail : chaque visite et chaque contact sont suivis en direct." },
  { t: "Vente conclue, vous êtes payé", d: "La commission est calculée sur le prix final et réglée par le vendeur. Tout est horodaté." },
];

const GUARANTEES = [
  { icon: Activity, t: "Suivi en temps réel", d: "Clics, contacts et ventes de vos liens s'affichent à l'instant dans votre tableau de bord." },
  { icon: ShieldCheck, t: "Un cadre légal clair", d: "Courtage d'indication (art. 412 ss CO) : conditions acceptées en ligne par le vendeur et horodatées.", list: ["Conditions acceptées", "Contact horodaté", "Commission figée"] },
  { icon: Coins, t: "Votre argent, en direct", d: "Le vendeur vous paie directement. E-Dome suit le règlement, sans jamais détenir les fonds." },
];

const ARROW = "h-4 w-4 transition-transform duration-150 motion-reduce:transition-none";

export function GagnerPublic({ offers }: { offers: PrimedProperty[] }) {
  return (
    /* `flushTop={false}` : le bandeau de la Part du réseau peut être posé
       au-dessus de la page (app/(app)/apporteurs). */
    <BrandPage flushTop={false}>
      {/* ── En-tête obsidienne : promesse + simulateur (carte blanche qui flotte) ── */}
      <header className="surface-obsidian overflow-hidden">
        <Container className="grid items-center gap-12 pb-16 pt-12 md:pb-24 md:pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="text-[13px] font-medium tracking-[-0.005em] text-[var(--leman-bright)]">Programme apporteur · gratuit</p>
          <h1 className="display-l text-silver-gradient mt-5">
            Votre réseau trouve l&apos;acheteur. Vous touchez la commission.
          </h1>
          <p className="mt-6 max-w-[34rem] text-[17px] leading-[1.6] text-[var(--silver)] md:text-[18px]">
            Des propriétaires proposent une commission à qui leur amène le bon acheteur ou locataire. Prenez votre lien,
            envoyez-le à qui cherche : visites, contacts et vente vous sont attribués, la commission se calcule toute seule.
          </p>
          <HeroActions>
            <Button asChild size="lg" variant="inverse" className="group/cta">
              <Link href={SIGNUP}>Devenir apporteur, gratuitement <ArrowRight className={`${ARROW} group-hover/cta:translate-x-0.5`} aria-hidden /></Link>
            </Button>
            {offers.length > 0 && (
              <Button asChild size="lg" variant="outline-inverse">
                <a href="#biens">{offers.length > 1 ? `Voir les ${offers.length} biens à commission` : "Voir le bien à commission"}</a>
              </Button>
            )}
          </HeroActions>
        </div>
        <Simulator />
        </Container>
      </header>

      <Section first labelledBy="comment">
        <SectionHeading id="comment" title="Trois gestes, la commission au bout." />
        <div className="mt-10 md:mt-14">
          <StepsTimeline steps={STEPS} />
        </div>
      </Section>

      {/* Les vrais biens à commission */}
      <Section tone="white" id="biens" labelledBy="biens-t" className="scroll-mt-20">
        <SectionHeading
          id="biens-t"
          title="Biens à commission"
          lead={offers.length > 0 ? <span className="num">{offers.length} bien{offers.length > 1 ? "s" : ""} en ce moment</span> : undefined}
        />
        {offers.length === 0 ? (
          <EmptyState
            className="mt-10"
            icon={Coins}
            title="Les premiers biens à commission arrivent"
            description="E-Dome vient d'ouvrir. Créez votre compte : vous verrez les biens à commission dès leur publication."
          />
        ) : (
          <ul className="mt-10 grid gap-x-10 md:mt-12 md:grid-cols-2">
            {offers.slice(0, 8).map((o) => (
              <li key={o.primeId} className="min-w-0 border-t">
                <Link href={`/explorer/${o.propertyId}`} className="group/o flex items-center gap-4 rounded-md py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-5">
                  <Cover src={o.cover} compact className="h-20 w-24 shrink-0 rounded-lg ring-1 ring-inset ring-ink/[0.06] sm:h-24 sm:w-32" imgClassName="transition-transform duration-200 group-hover/o:scale-[1.02] motion-reduce:transition-none" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15.5px] font-semibold text-foreground decoration-border-strong underline-offset-4 group-hover/o:underline">{o.title}</span>
                    <span className="meta-row mt-1 text-[13px] text-muted-foreground">
                      <span>{o.city}</span>
                      <span>{o.transactionType === "vente" ? "Vente" : "Location"}</span>
                      <span>{commissionLabel(o.terms)}</span>
                    </span>
                    <span className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Badge variant="prime" className="num">
                        {o.terms.kind === "pourcentage" ? "≈ " : ""}{formatNumber(Math.round(netForApporteur(o.amountChf)))}&nbsp;CHF
                      </Badge>
                      <span className="text-[12.5px] text-muted-foreground">net pour vous</span>
                    </span>
                  </span>
                  <ArrowRight className={`mr-1 hidden shrink-0 text-muted-foreground sm:block ${ARROW} group-hover/o:translate-x-0.5`} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section first labelledBy="garanties">
        <SectionHeading id="garanties" title="Vos garanties" />
        <ul className="mt-10 grid gap-x-10 gap-y-10 md:mt-12 md:grid-cols-3">
          {GUARANTEES.map((g) => (
            <li key={g.t} className="min-w-0 border-t pt-5">
              <g.icon className="h-5 w-5 text-leman" strokeWidth={1.75} aria-hidden />
              <h3 className="mt-4 text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground">{g.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-secondary-text md:text-[14.5px]">{g.d}</p>
              {g.list && (
                <ul className="mt-4 space-y-2">
                  {g.list.map((t) => (
                    <li key={t} className="flex items-center gap-2 text-[14px] text-foreground">
                      <Check className="h-4 w-4 text-muted-foreground" aria-hidden />{t}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section labelledBy="faq">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16">
          <div>
            <div className="lg:sticky lg:top-8">
              <SectionHeading id="faq" title="Questions fréquentes" lead="Ce qu'il faut savoir avant de partager votre premier lien." />
              <Link href="/aide" className="group/l mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                Toute l&apos;aide <ArrowRight className={`${ARROW} group-hover/l:translate-x-0.5`} aria-hidden />
              </Link>
            </div>
          </div>
          <FaqList items={FAQ} openFirst />
        </div>
      </Section>

      <CtaBand title="Votre réseau vaut de l'argent. Créer un compte est gratuit.">
        <Button asChild size="lg" variant="inverse" className="group/cta">
          <Link href={SIGNUP}>Devenir apporteur <ArrowRight className={`${ARROW} group-hover/cta:translate-x-0.5`} aria-hidden /></Link>
        </Button>
      </CtaBand>
    </BrandPage>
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
    <section aria-labelledby="sim-title" className="rounded-[20px] bg-card text-foreground shadow-[0_40px_80px_-24px_rgb(0_0_0/0.6),0_0_0_1px_rgb(255_255_255/0.08)]">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sim-title" className="text-[15px] font-semibold tracking-[-0.01em]">Combien pouvez-vous toucher ?</h2>
          <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Simulation</span>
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

      <div className="rounded-b-[20px] border-t bg-paper p-5 sm:p-6">
        <p className="text-[13px] text-muted-foreground">Vous touchez, net</p>
        <p className="num mt-2 text-[36px] font-semibold leading-none tracking-[-0.03em] text-laiton sm:text-[40px]" aria-live="polite">
          {formatNumber(Math.round(net))}&nbsp;CHF
        </p>
        <div aria-hidden className="mt-5 flex h-1.5 overflow-hidden rounded-full bg-subtle">
          <span className="h-full bg-leman" style={{ width: `${netPct}%` }} />
          <span className="h-full flex-1 bg-chart-2" />
        </div>
        <dl className="mt-4 space-y-1.5 text-[13px] text-secondary-text">
          <div className="flex justify-between gap-3"><dt>Commission payée par le vendeur</dt><dd className="num">{formatNumber(Math.round(gross))}&nbsp;CHF</dd></div>
          <div className="flex justify-between gap-3"><dt>Part E-Dome (12 %)</dt><dd className="num">− {formatNumber(Math.round(fee))}&nbsp;CHF</dd></div>
        </dl>
        <p className="mt-4 text-[12px] leading-snug text-muted-foreground">Exemple de calcul. Chaque vendeur fixe sa commission ; elle est due quand la vente ou le bail est conclu.</p>
      </div>
    </section>
  );
}

function Range({ label, value, min, max, step, v, on }: {
  label: string; value: string; min: number; max: number; step: number; v: number; on: (n: number) => void;
}) {
  const ref = useEarlyInput(v, on);
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-muted-foreground">{label}</span>
        <span className="num text-[15px] font-semibold text-foreground">{value}</span>
      </span>
      <input ref={ref} type="range" min={min} max={max} step={step} value={v} onChange={(e) => on(Number(e.target.value))}
        className="mt-1 h-11 w-full cursor-pointer accent-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
    </label>
  );
}
