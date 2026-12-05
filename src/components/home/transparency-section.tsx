import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Section, SectionHeading } from "@/components/marketing/blocks";
import { Reveal } from "@/components/marketing/reveal";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";
import { POOL_RATE } from "@/lib/part-reseau";

/* ── La transparence des 12 % (obsidienne) ───────────────────────────────────

   Une commission d'EXEMPLE décomposée comme le produit la calcule
   (`apporteurNetChf`, `POOL_RATE`) : 88 % pour l'apporteur, 12 % pour
   E-Dome, dont 20 % reversés au réseau. Le décompte est un aperçu en verre
   sombre (il flotte) ; les trois faits sous le titre sont des règles. */

const GROSS = 12_900;
const NET = apporteurNetChf(GROSS);
const FEE = GROSS - NET;
const POOL = FEE * POOL_RATE;
const NET_PCT = (NET / GROSS) * 100;

const FACTS = [
  { t: "Fixée par le vendeur", d: "En francs ou en % du prix, affichée sur l'annonce avant tout contact." },
  { t: "Payée directement", d: "Du vendeur à l'apporteur, par TWINT ou virement. E-Dome ne détient jamais les fonds." },
  { t: "Rien sans apporteur", d: "Sans commission due, E-Dome ne touche rien. Jamais ajouté au prix de l'acheteur." },
];

export function TransparencySection() {
  return (
    <Section tone="dark" labelledBy="transparence-titre">
      <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div className="min-w-0">
          <SectionHeading
            tone="dark"
            id="transparence-titre"
            eyebrow="Transparence"
            title="12 %, et seulement si la commission est due."
            lead="Publier ne coûte rien. E-Dome se rémunère par une part de la commission d'apport, au minimum 3 CHF, quand un apporteur a amené l'acheteur. Le calcul est le même pour tout le monde, et il est public."
          />
          <ul className="mt-12 space-y-0 divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {FACTS.map((f) => (
              <li key={f.t} className="grid gap-1 py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
                <span className="text-[15px] font-medium text-white">{f.t}</span>
                <span className="text-[14.5px] leading-relaxed text-[var(--silver)]">{f.d}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/tarifs"
            className="group/l mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-[var(--leman-bright)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--leman-bright)]"
          >
            Voir les tarifs en détail
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/l:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        </div>

        <Reveal as="figure" className="min-w-0" y={14}>
          <div className="glass-dark rounded-[20px] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-medium text-white">Décompte d&apos;une commission</p>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--mist)]">Exemple</span>
            </div>
            <p className="mt-6 text-[13px] text-[var(--mist)]">Commission fixée par le vendeur · 1&nbsp;% de 1,29&nbsp;M</p>
            <p className="num mt-2 text-[44px] font-semibold leading-none tracking-[-0.04em] text-white sm:text-[52px]">
              {formatNumber(GROSS)}
              <span className="ml-2 text-[18px] font-medium tracking-[-0.01em] text-[var(--silver)]">CHF</span>
            </p>

            <div aria-hidden className="mt-8 flex h-2.5 gap-1 overflow-hidden rounded-full">
              <span className="h-full rounded-full bg-[var(--leman-bright)]" style={{ width: `${NET_PCT}%` }} />
              <span className="h-full flex-1 rounded-full bg-white/30" />
            </div>

            <dl className="num mt-6 divide-y divide-white/[0.08] text-[14px]">
              <Row dot="bg-[var(--leman-bright)]" label="Apporteur · 88 %" value={NET} strong />
              <Row dot="bg-white/30" label="E-Dome · 12 %" value={FEE} />
              <Row dot="border border-white/40" label="dont Part du réseau · 20 %" value={POOL} sub />
            </dl>
          </div>
          <figcaption className="mt-3 text-[12.5px] text-[var(--mist)]">
            Exemple de calcul. Le montant de la commission est toujours fixé par le vendeur.
          </figcaption>
        </Reveal>
      </div>
    </Section>
  );
}

function Row({ dot, label, value, strong, sub }: { dot: string; label: string; value: number; strong?: boolean; sub?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 py-3 ${sub ? "pl-5" : ""}`}>
      <dt className="flex items-center gap-2.5 text-[var(--silver)]">
        <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
        {label}
      </dt>
      <dd className={strong ? "font-semibold text-white" : "text-white/90"}>
        {formatNumber(value, value % 1 === 0 ? 0 : 2)}&nbsp;CHF
      </dd>
    </div>
  );
}
