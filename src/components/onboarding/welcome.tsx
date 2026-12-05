"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Coins, Home, LayoutDashboard, Link2, Search, ShieldCheck } from "lucide-react";
import { PayoutForm } from "@/components/reglements/payout-form";
import type { PayoutProfile } from "@/lib/reglements";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

/* ── Accueil d'un nouveau membre ─────────────────────────────────────────────
   Inspiré des parcours d'accueil des programmes de partenaires : on demande
   l'intention, on règle tout de suite ce qui bloquerait plus tard (être payé),
   et on termine sur UNE action concrète. Rien n'est obligatoire.
   Présentation (DESIGN.md) : PageHeader, piste d'étapes numérotées, cartes
   de choix simples (sélection léman), boutons du système. Aucun effet. */

type Goal = "vendre" | "recommander" | "chercher";

const GOALS: { key: Goal; icon: React.ComponentType<{ className?: string }>; t: string; d: string }[] = [
  { key: "vendre", icon: Home, t: "Vendre ou louer un bien", d: "Publication gratuite, photos et vidéo, demandes et offres suivies jusqu'à l'acte." },
  { key: "recommander", icon: Coins, t: "Recommander et toucher des commissions", d: "Votre lien personnel sur les biens à commission ; chaque vente venue de vous est suivie." },
  { key: "chercher", icon: Search, t: "Trouver un bien", d: "Contact direct avec les propriétaires, sans frais." },
];

/* Ce qu'un apporteur atteste : repris des conditions et de l'aide. */
const APPORTEUR_RULES = [
  "Je suis majeur et je réside en Suisse, hors Tessin (où le courtage immobilier est soumis à autorisation).",
  "Je signale une occasion : je ne négocie pas et je ne représente ni le vendeur ni l'acheteur.",
  "Je partage toujours mon lien personnel : c'est lui qui prouve que le contact vient de moi.",
];

export function Welcome({ firstName, payout }: { firstName: string; payout: PayoutProfile | null }) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [rulesOk, setRulesOk] = useState(false);
  const [paid, setPaid] = useState(!!payout && !!(payout.iban || payout.twintPhone));
  const recommends = goals.includes("recommander");
  const steps = recommends ? ["Vos envies", "Être payé", "C'est parti"] : ["Vos envies", "C'est parti"];
  const shownStep = recommends ? step : step === 0 ? 0 : 1;

  const toggle = (g: Goal) => setGoals((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));
  const next = () => setStep(recommends ? 1 : 2);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        className="mb-8"
        eyebrow="Bienvenue sur E-Dome"
        title={firstName ? `Bonjour ${firstName}, qu'est-ce qui vous amène ?` : "Qu'est-ce qui vous amène ?"}
        description="Tout est facultatif et modifiable plus tard."
      />

      {/* Étapes : numéro, libellé, filet de progression. */}
      <ol className="mb-8 grid gap-3" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label="Étapes">
        {steps.map((t, i) => {
          const done = i < shownStep;
          const cur = i === shownStep;
          return (
            <li key={t} aria-current={cur ? "step" : undefined} className="min-w-0">
              <span className={cn("block h-1 rounded-full", done || cur ? "bg-leman" : "bg-border")} aria-hidden />
              <span className="mt-2.5 flex items-center gap-2">
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums",
                    done && "bg-leman text-white",
                    cur && "border border-leman text-leman",
                    !done && !cur && "border border-border-strong text-muted-foreground",
                  )}
                  aria-hidden
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className={cn("truncate text-[13px]", cur ? "font-medium text-foreground" : "text-muted-foreground")}>
                  {t}
                  {done && <span className="sr-only"> (terminé)</span>}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      {step === 0 && (
        <section aria-labelledby="envies-titre">
          <h2 id="envies-titre" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">
            Vos envies
          </h2>
          <p className="mt-1 text-[14px] text-muted-foreground">Plusieurs choix possibles.</p>
          <div className="mt-4 grid gap-3">
            {GOALS.map((g) => {
              const on = goals.includes(g.key);
              return (
                <button
                  key={g.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(g.key)}
                  className={cn(
                    "flex items-start gap-4 rounded-xl border p-5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    on ? "border-leman-border bg-leman-soft shadow-[0_0_0_1px_var(--leman-border)]" : "card-lift bg-card shadow-xs",
                  )}
                >
                  <g.icon className={cn("mt-0.5 h-5 w-5 shrink-0", on ? "text-leman" : "text-muted-foreground")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug text-foreground">{g.t}</span>
                    <span className="mt-1 block text-[14px] leading-relaxed text-muted-foreground">{g.d}</span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                      on ? "border-leman bg-leman text-white" : "border-input bg-card",
                    )}
                  >
                    {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
            <Button asChild variant="ghost">
              <Link href="/">Passer pour l&apos;instant</Link>
            </Button>
            <Button type="button" onClick={next} disabled={goals.length === 0}>
              Continuer <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </section>
      )}

      {step === 1 && (
        <section aria-labelledby="paye-titre" className="space-y-4">
          <h2 id="paye-titre" className="sr-only">Être payé</h2>
          <Card>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden />
                Les règles de l&apos;apporteur
              </CardTitle>
              <CardDescription>Reprises des conditions d&apos;utilisation.</CardDescription>
            </CardHeader>
            <CardContent className="pt-5 sm:pt-6">
              <ol className="space-y-3">
                {APPORTEUR_RULES.map((r, i) => (
                  <li key={r} className="flex items-start gap-3 text-[14px] leading-relaxed text-foreground">
                    <span
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border-strong text-[11px] font-semibold tabular-nums text-muted-foreground"
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    {r}
                  </li>
                ))}
              </ol>
              <label
                className={cn(
                  "mt-5 flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors duration-150",
                  rulesOk ? "border-leman-border bg-leman-soft" : "bg-subtle/60 hover:border-border-strong",
                )}
              >
                <input
                  type="checkbox"
                  checked={rulesOk}
                  onChange={(e) => setRulesOk(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--leman)]"
                />
                <span className="text-[14px] leading-relaxed text-foreground">
                  Je confirme remplir ces conditions et j&apos;accepte les{" "}
                  <Link href="/conditions" className="text-leman underline underline-offset-2">conditions d&apos;utilisation</Link>.
                </span>
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-muted-foreground" aria-hidden />
                Où recevoir vos commissions ?
              </CardTitle>
              <CardDescription>
                Le vendeur vous paie directement, par TWINT ou virement ; E-Dome ne détient jamais l&apos;argent. Sans ces
                coordonnées, il ne peut pas vous payer. Vous pourrez les modifier dans Règlements.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5 sm:pt-6">
              {paid ? (
                <StatusBadge role="status" tone="success" icon={<Check className="h-3.5 w-3.5" aria-hidden />}>
                  Coordonnées enregistrées
                </StatusBadge>
              ) : (
                <PayoutForm initial={payout} onSaved={() => setPaid(true)} submitLabel="Enregistrer mes coordonnées" />
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
            <Button type="button" variant="ghost" onClick={() => setStep(0)}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Retour
            </Button>
            <div className="flex items-center gap-2">
              {!paid && (
                <Button type="button" variant="ghost" onClick={() => setStep(2)} disabled={!rulesOk}>
                  Plus tard
                </Button>
              )}
              <Button type="button" onClick={() => setStep(2)} disabled={!rulesOk}>
                Continuer <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </div>
          {!rulesOk && <p className="text-right text-[13px] text-muted-foreground">Cochez la confirmation pour continuer.</p>}
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="parti-titre">
          <h2 id="parti-titre" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">
            Votre première action
          </h2>
          <p className="mt-1 text-[14px] text-muted-foreground">Choisissez par où commencer ; le reste attendra.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
            {goals.includes("vendre") && (
              <Action href="/publier" icon={Home} t="Publier mon bien" d="Cinq minutes : photos, prix, commission facultative pour les apporteurs." />
            )}
            {recommends && (
              <Action href="/apporteurs#biens" icon={Link2} t="Prendre mon premier lien" d="Choisissez un bien à commission, envoyez votre lien ou votre QR code à qui cherche." />
            )}
            {goals.includes("chercher") && (
              <Action href="/explorer" icon={Search} t="Explorer les biens" d="Ventes et locations, contact direct avec le propriétaire." />
            )}
            <Action href="/tableau-de-bord" icon={LayoutDashboard} t="Mon tableau de bord" d="Vues, demandes, ventes et commissions, en direct." />
          </div>
          {recommends && !paid && (
            <p className="mt-5 rounded-lg border border-dashed border-border-strong px-4 py-3 text-[13px] text-muted-foreground">
              Pensez à ajouter votre TWINT ou votre IBAN dans{" "}
              <Link href="/reglements" className="text-leman underline underline-offset-2">Règlements</Link> avant votre première vente.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function Action({ href, icon: Icon, t, d }: { href: string; icon: React.ComponentType<{ className?: string }>; t: string; d: string }) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-xl border bg-card p-5 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-6"
    >
      <Icon className="h-5 w-5 text-muted-foreground" aria-hidden />
      <span className="mt-4 text-[15px] font-semibold leading-snug text-foreground">{t}</span>
      <span className="mt-1 flex-1 text-[14px] leading-relaxed text-muted-foreground">{d}</span>
      <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-leman">
        Y aller <ArrowRight className="h-4 w-4" aria-hidden />
      </span>
    </Link>
  );
}
