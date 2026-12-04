import { Film, Images, Link2, Map as MapIcon, Calculator } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

/* ── Le parcours, en trois temps (DESIGN.md v2 §3, écran vitrine) ────────────

   Le nom historique est conservé pour les imports. Remplace à la fois
   l'ancienne grille de quatre cartes et « Comment ça marche » : ils disaient
   deux fois la même chose. Un seul cadre, trois colonnes séparées par un
   filet ; chaque temps porte un numéro de titrage, un titre, une phrase, et
   un fragment d'interface STATIQUE marqué « exemple ». Aucun chiffre réel
   inventé, aucune animation. */

const PRICE = 1_400_000;
const GROSS = PRICE * 0.01;

const ANNONCE = [
  { icon: Images, t: "Galerie plein écran" },
  { icon: Film, t: "Visite en vidéo" },
  { icon: MapIcon, t: "Carte de situation" },
  { icon: Calculator, t: "« Puis-je me l'offrir ? »" },
];

export function CineBento() {
  return (
    <section aria-labelledby="parcours-titre" className="border-t py-16 md:py-24">
      <SectionHeading
        id="parcours-titre"
        title="De la première photo à la commission versée."
        description="Annonce, recommandation et règlement se font au même endroit, avec une trace datée pour chaque étape."
      />

      <ol className="mt-10 grid overflow-hidden rounded-xl border bg-card md:mt-12 lg:grid-cols-3">
        <Step n={1} title="Vous publiez" text="Gratuitement, avec photos, vidéo et la commission que vous offrez à qui amènera l'acheteur ou le locataire.">
          <Fragment label="Sur chaque annonce" example={false}>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {ANNONCE.map((f) => (
                <li key={f.t} className="flex items-center gap-2.5 text-[13px] text-foreground">
                  <f.icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  {f.t}
                </li>
              ))}
            </ul>
          </Fragment>
        </Step>

        <Step n={2} title="Le réseau recommande" text="Chacun prend son lien personnel et le partage à qui cherche. Les demandes vous arrivent avec le nom de l'apporteur.">
          <Fragment label="Lien personnel">
            <p className="flex min-w-0 items-center gap-2 rounded-md border bg-card px-2.5 py-2 font-mono text-[12px] text-foreground">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-leman" aria-hidden />
              <span className="min-w-0 truncate">
                …/explorer/attique?ref=<span className="font-semibold">k7p2qx</span>
              </span>
            </p>
            <p className="mt-2.5 text-[12px] text-muted-foreground">Visites et demandes attribuées pendant 60 jours.</p>
          </Fragment>
        </Step>

        <Step n={3} title="Vente conclue, commission réglée" text="Vous indiquez le prix final : la commission est calculée, puis réglée directement à l'apporteur.">
          <Fragment label="Décompte">
            <dl className="num space-y-1.5 text-[12.5px]">
              <Row label="Prix final" value={`${formatNumber(PRICE)} CHF`} />
              <Row label="Commission, 1 %" value={`${formatNumber(GROSS)} CHF`} />
              <Row label="Part E-Dome, 12 %" value={`− ${formatNumber(GROSS - apporteurNetChf(GROSS))} CHF`} />
            </dl>
            <div className="mt-2.5 flex items-center justify-between gap-4 border-t pt-2.5 text-[13px]">
              <span className="font-medium text-foreground">Apporteur, net</span>
              <span className="num font-semibold text-laiton">{formatNumber(apporteurNetChf(GROSS))}&nbsp;CHF</span>
            </div>
          </Fragment>
        </Step>
      </ol>
    </section>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className={cn("flex min-w-0 flex-col p-6 sm:p-7", n > 1 && "border-t lg:border-l lg:border-t-0")}>
      <span aria-hidden className="font-[family-name:var(--font-display)] text-[34px] font-medium leading-none tracking-[-0.02em] text-border-strong">
        {n}
      </span>
      <h3 className="mt-5 text-[17px] font-semibold leading-snug tracking-[-0.012em] text-foreground">
        <span className="sr-only">Étape {n} : </span>
        {title}
      </h3>
      <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{text}</p>
      <div className="mt-auto pt-7">{children}</div>
    </li>
  );
}

function Fragment({ label, example = true, children }: { label: string; example?: boolean; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-paper p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        <span>{label}</span>
        {example && <span>Exemple</span>}
      </div>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  );
}
