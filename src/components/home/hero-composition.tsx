"use client";

import { Check, Link2, Trophy } from "lucide-react";
import { Parallax, ParallaxScene } from "@/components/marketing/reveal";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";
import { TIERS } from "@/lib/part-reseau";
import { cn } from "@/lib/utils";

/* ── Héros de l'accueil : la boucle E-Dome en quatre interfaces ──────────────

   Quatre vraies interfaces du produit, construites en JSX, qui flottent en
   couches sur l'obsidienne : la fiche d'un bien (surface blanche, l'objet
   principal), le lien d'apporteur tracé, le règlement confirmé et la
   cagnotte de la Part du réseau (verre sombre). Parallaxe très légère au
   défilement, coupée par `prefers-reduced-motion`. Rien ne boucle.

   ILLUSTRATION : tous les chiffres sont des exemples, et la figure le dit.
   Aucune photo : la vignette du bien est un dessin au trait. Les montants
   suivent les vraies règles (`apporteurNetChf`, `TIERS`). */

const PRICE = 1_290_000;
const GROSS = PRICE / 100; // 1 % fixé par le vendeur
const NET = apporteurNetChf(GROSS);
const POOL = 4_800; // cagnotte d'exemple
const PODIUM = TIERS.slice(0, 3);

export function HeroComposition() {
  return (
    <figure aria-label="Illustration : une annonce, un lien d'apporteur, un règlement et la cagnotte du mois — chiffres d'exemple">
      <ParallaxScene className="relative mx-auto w-full max-w-[560px] lg:h-[580px]">
        {(p) => (
          <>
            {/* Lien d'apporteur tracé — en haut à droite. */}
            <Parallax progress={p} depth={28} className="relative z-20 ml-auto w-[88%] sm:w-[70%] lg:absolute lg:right-0 lg:top-0 lg:w-[52%]">
              <TraceCard />
            </Parallax>

            {/* Fiche d'un bien — l'objet principal. */}
            <Parallax progress={p} depth={10} className="relative z-10 -mt-2 w-[94%] sm:w-[80%] lg:absolute lg:left-0 lg:top-14 lg:mt-0 lg:w-[62%]">
              <ListingCardMock />
            </Parallax>

            {/* Règlement confirmé — en bas à gauche, sur la fiche. */}
            <Parallax progress={p} depth={36} className="relative z-30 -mt-3 ml-auto w-[84%] sm:w-[62%] lg:absolute lg:bottom-0 lg:left-[6%] lg:mt-0 lg:w-[46%]">
              <SettlementCard />
            </Parallax>

            {/* Cagnotte de la Part du réseau — à droite, au milieu. */}
            <Parallax progress={p} depth={20} className="relative z-20 mt-3 hidden w-[62%] sm:block lg:absolute lg:right-0 lg:top-[244px] lg:mt-0 lg:w-[40%]">
              <PoolCard />
            </Parallax>
          </>
        )}
      </ParallaxScene>
      <figcaption className="mt-5 text-center text-[12.5px] text-[var(--mist)] lg:mt-3 lg:text-left">
        Illustration · chiffres d&apos;exemple, pas des données réelles.
      </figcaption>
    </figure>
  );
}

/* Étiquette de figure (« Exemple »), discrète, en capitales. */
function Tag({ dark = true, children = "Exemple" }: { dark?: boolean; children?: React.ReactNode }) {
  return (
    <span className={cn("text-[10.5px] font-semibold uppercase tracking-[0.08em]", dark ? "text-[var(--mist)]" : "text-muted-foreground")}>
      {children}
    </span>
  );
}

function ListingCardMock() {
  return (
    <div className="overflow-hidden rounded-[20px] bg-card text-foreground shadow-[0_1px_0_rgb(255_255_255/0.6)_inset,0_40px_80px_-24px_rgb(0_0_0/0.65),0_0_0_1px_rgb(255_255_255/0.08)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-subtle">
        <FacadeDrawing />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-md bg-card/90 px-2 py-1 text-[11.5px] font-medium text-foreground shadow-xs">À vendre</span>
          <span className="rounded-md bg-card/90 px-2 py-1 leading-none shadow-xs">
            <Tag dark={false} />
          </span>
        </div>
      </div>
      <div className="p-4 sm:p-5">
        <p className="num whitespace-nowrap text-[18px] font-semibold tracking-[-0.02em]">CHF {formatNumber(PRICE)}</p>
        <p className="mt-1.5 truncate text-[14px] font-medium">Attique avec terrasse, vue sur le lac</p>
        <p className="meta-row mt-1 text-[12.5px] text-muted-foreground">
          <span>2000 Neuchâtel</span>
          <span>4,5 pièces</span>
          <span className="num">142&nbsp;m²</span>
        </p>
        <p className="mt-3 flex items-center justify-between gap-3 border-t pt-3 text-[12px]">
          <span className="text-muted-foreground">Commission d&apos;apport · 1&nbsp;%</span>
          <span className="num whitespace-nowrap rounded-md border border-laiton-border bg-laiton-soft px-2 py-0.5 font-medium text-laiton">
            {formatNumber(GROSS)}&nbsp;CHF
          </span>
        </p>
      </div>
    </div>
  );
}

/* Dessin au trait d'un immeuble avec attique, sur un ciel neutre : pas une
   photo, pas un bien réel. */
function FacadeDrawing() {
  return (
    <svg viewBox="0 0 320 200" aria-hidden className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="hc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--subtle)" }} />
          <stop offset="1" style={{ stopColor: "var(--paper)" }} />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#hc-sky)" />
      {/* lac et rive */}
      <path d="M0 168h320v32H0z" className="fill-border" />
      <path d="M0 168h320" className="stroke-border-strong" strokeWidth="1" />
      {/* immeuble */}
      <g fill="none" className="stroke-input" strokeWidth="1.2" strokeLinejoin="round">
        <path d="M92 168V78h136v90" className="fill-paper" />
        <path d="M112 78V52h96v26" className="fill-surface" />
        <path d="M104 52h112" />
        {[0, 1, 2, 3].map((c) => (
          <path key={`a${c}`} d={`M${122 + c * 22} 58h14v14h-14z`} />
        ))}
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3, 4].map((c) => <path key={`w${r}${c}`} d={`M${104 + c * 24} ${90 + r * 24}h14v14h-14z`} />),
        )}
        <path d="M150 168v-20h20v20" />
        <path d="M88 78h144" />
      </g>
      {/* arbres */}
      <g fill="none" className="stroke-border-strong" strokeWidth="1.2">
        <circle cx="58" cy="146" r="14" />
        <path d="M58 160v8" />
        <circle cx="262" cy="150" r="11" />
        <path d="M262 161v7" />
      </g>
    </svg>
  );
}

function TraceCard() {
  const steps = [
    { t: "Lien ouvert", w: "14:02" },
    { t: "Demande au vendeur", w: "14:09" },
    { t: "Visite fixée", w: "jeu. 10:30" },
  ];
  return (
    <div className="glass-dark rounded-[16px] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-white">
          <Link2 className="h-3.5 w-3.5 text-[var(--leman-bright)]" aria-hidden />
          Lien d&apos;apporteur
        </p>
        <Tag />
      </div>
      <p className="mt-3 truncate rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-2 font-mono text-[11.5px] text-[var(--silver)]">
        e-dome.ch/b/attique-neuchatel?ref=<span className="text-white">k7p2qx</span>
      </p>
      <ol className="mt-3.5 space-y-2.5">
        {steps.map((s, i) => (
          <li key={s.t} className="relative flex items-center gap-2.5 text-[12px]">
            <span
              aria-hidden
              className={cn(
                "relative z-10 h-2 w-2 shrink-0 rounded-full",
                i === steps.length - 1 ? "bg-[var(--leman-bright)]" : "bg-white/40",
              )}
            />
            {i < steps.length - 1 && <span aria-hidden className="absolute left-[3.5px] top-3 h-[calc(100%+2px)] w-px bg-white/15" />}
            <span className="min-w-0 flex-1 truncate text-[var(--silver)]">{s.t}</span>
            <span className="num shrink-0 text-[var(--mist)]">{s.w}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3.5 border-t border-white/[0.08] pt-3 text-[11.5px] text-[var(--mist)]">Attribué à l&apos;apporteur pendant 60&nbsp;jours</p>
    </div>
  );
}

function SettlementCard() {
  return (
    <div className="glass-dark rounded-[16px] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-white">
          <span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--leman-bright)]/20">
            <Check className="h-3 w-3 text-[var(--leman-bright)]" strokeWidth={2.5} />
          </span>
          Règlement confirmé
        </p>
      </div>
      <p className="mt-3 text-[12px] text-[var(--mist)]">Versé à l&apos;apporteur · exemple</p>
      <p className="num mt-1 text-[26px] font-semibold leading-none tracking-[-0.03em] text-white">
        {formatNumber(NET)}&nbsp;<span className="text-[15px] font-medium text-[var(--silver)]">CHF</span>
      </p>
      <p className="num mt-3 flex justify-between gap-3 border-t border-white/[0.08] pt-2.5 text-[11.5px] text-[var(--mist)]">
        <span>Commission {formatNumber(GROSS)}</span>
        <span>E-Dome 12&nbsp;%</span>
      </p>
    </div>
  );
}

function PoolCard() {
  const max = PODIUM[0].share;
  return (
    <div className="glass-dark rounded-[16px] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-white">
          <Trophy className="h-3.5 w-3.5 text-[var(--leman-bright)]" aria-hidden />
          Part du réseau
        </p>
      </div>
      <p className="mt-3 text-[12px] text-[var(--mist)]">Cagnotte du mois · exemple</p>
      <p className="num mt-1 text-[22px] font-semibold leading-none tracking-[-0.03em] text-white">
        {formatNumber(POOL)}&nbsp;<span className="text-[13px] font-medium text-[var(--silver)]">CHF</span>
      </p>
      <ul className="mt-3.5 space-y-2">
        {PODIUM.map((t) => (
          <li key={t.label} className="text-[11.5px]">
            <span className="flex justify-between gap-2">
              <span className="text-[var(--silver)]">{t.label}</span>
              <span className="num text-white">{formatNumber(POOL * t.share)}</span>
            </span>
            <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-[var(--leman-bright)]/80" style={{ width: `${(t.share / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
