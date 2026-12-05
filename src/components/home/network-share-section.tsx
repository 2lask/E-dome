import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Section, SectionHeading } from "@/components/marketing/blocks";
import { Reveal } from "@/components/marketing/reveal";
import { formatNumber } from "@/lib/format";
import { MAX_RANKS, POOL_RATE, TIERS } from "@/lib/part-reseau";

/* ── La Part du réseau : cagnotte et classement ──────────────────────────────

   Les règles viennent du moteur (`lib/part-reseau.ts`) : 20 % du revenu
   d'E-Dome, chaque mois, répartis selon la table des paliers. Aucun montant
   de cagnotte n'est affiché ici (la cagnotte réelle vit sur /classement) et
   le statut est dit franchement : programme en préparation, aucun versement
   avant la validation du règlement. */

const STEPS = [
  { t: "Vous apportez", d: "Chaque franc de revenu qu'une commission réglée apporte à E-Dome vous donne un point ; le vendeur en reçoit la moitié." },
  { t: "Vous montez", d: "Trois mois comptent (50 / 30 / 20) : un bon mois pèse, un coup isolé ne suffit pas." },
  { t: "Vous touchez", d: "Chaque mois, la cagnotte est versée au classement. Le 1er reçoit le plus ; chaque place gagnée rapporte." },
];

export function NetworkShareSection() {
  const pct = Math.round(POOL_RATE * 100);
  return (
    <Section tone="white" labelledBy="part-titre">
      <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div className="min-w-0">
          <SectionHeading
            id="part-titre"
            eyebrow="La Part du réseau"
            title={<>{pct}&nbsp;% de notre revenu, chaque mois, à ceux qui font le réseau.</>}
            lead="Ceux qui apportent les affaires possèdent une part de ce qu'elles rapportent. Pas d'action à acheter : votre rang au classement décide de votre part de la cagnotte."
          />
          <ol className="mt-12 space-y-7">
            {STEPS.map((s, i) => (
              <li key={s.t} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
                <span aria-hidden className="num pt-0.5 text-[14px] font-semibold text-leman">0{i + 1}</span>
                <div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.012em] text-foreground">{s.t}</h3>
                  <p className="mt-1 max-w-[30rem] text-[15px] leading-relaxed text-secondary-text">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <Reveal className="min-w-0 self-center" y={14}>
          <div className="overflow-hidden rounded-[20px] border bg-card shadow-raised">
            <div className="flex items-center justify-between gap-3 border-b px-6 py-4">
              <p className="text-[14px] font-semibold tracking-[-0.01em] text-foreground">Répartition de la cagnotte</p>
              <span className="num text-[12.5px] text-muted-foreground">{formatNumber(MAX_RANKS)} places</span>
            </div>
            <ul className="divide-y">
              {TIERS.map((t) => (
                <li key={t.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-4 px-6 py-3.5">
                  <span className="text-[14px] text-foreground">{t.label}</span>
                  <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-subtle">
                    <span className="block h-full rounded-full bg-leman" style={{ width: `${(t.share / 0.25) * 100}%` }} />
                  </span>
                  <span className="num text-right text-[14px] font-semibold text-foreground">{Math.round(t.share * 100)}&nbsp;%</span>
                </li>
              ))}
            </ul>
            <div className="border-t bg-paper px-6 py-4">
              <p className="text-[13px] leading-relaxed text-secondary-text">
                <span className="font-medium text-foreground">Programme en préparation.</span> Aucun versement n&apos;est
                effectué avant la validation du règlement par un avocat et une fiduciaire.
              </p>
            </div>
          </div>
          <Link
            href="/classement"
            className="group/l mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Voir le classement et la cagnotte
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/l:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        </Reveal>
      </div>
    </Section>
  );
}
