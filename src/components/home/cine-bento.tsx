import { Calculator, Film, Images, Link2, Map as MapIcon, MessageCircle, QrCode } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";
import { SectionHeading } from "./section-heading";

/* ── Le parcours complet, en quatre cartes (DESIGN.md §5.1, §8) ──────────────
   Le nom historique est conservé pour les imports. Quatre cartes simples sur
   une grille alignée : l'annonce, le lien tracé, le suivi, la commission.
   Chaque fragment d'interface est STATIQUE et marqué « exemple » ou
   « illustration » : aucun chiffre réel inventé, aucune animation. */

const FEATURES = [
  { icon: Film, t: "Vidéo de présentation" },
  { icon: Images, t: "Galerie plein écran" },
  { icon: MapIcon, t: "Carte et quartier" },
  { icon: Calculator, t: "« Puis-je me l'offrir ? »" },
];
const SHARE = [
  { icon: Link2, t: "Lien" },
  { icon: QrCode, t: "QR code" },
  { icon: MessageCircle, t: "Message" },
];
const BARS = [18, 30, 26, 44, 38, 58, 50, 70, 62, 82];

const PRICE = 1_400_000;
const GROSS = PRICE * 0.01;

export function CineBento() {
  return (
    <section aria-labelledby="parcours-titre" className="border-t py-16 md:py-24">
      <SectionHeading
        id="parcours-titre"
        eyebrow="Le parcours complet"
        title="De la première photo à la commission versée."
        description="Annonce, recommandation, suivi et règlement se font au même endroit, avec une trace pour chaque étape."
      />

      <div className="mt-10 grid gap-3 sm:gap-4 md:grid-cols-2">
        {/* 1. Annonce */}
        <Card className="flex flex-col p-5 sm:p-6">
          <CardLabel>Annonce</CardLabel>
          <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.01em]">Une annonce qui donne envie</h3>
          <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted-foreground">
            Pensée pour le téléphone, là où s&apos;ouvrent les liens partagés. Ce qu&apos;un acheteur veut voir, sur une seule page.
          </p>
          <ul className="mt-5 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f.t} className="flex items-center gap-2.5 text-[14px] text-foreground">
                <f.icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                {f.t}
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-6">
            <div className="flex flex-wrap items-center gap-2 border-t pt-4 text-[13px] text-muted-foreground">
              <span className="mr-1">Partagée en un geste</span>
              {SHARE.map((c) => (
                <Badge key={c.t} variant="outline">
                  <c.icon className="h-3 w-3" aria-hidden />
                  {c.t}
                </Badge>
              ))}
            </div>
          </div>
        </Card>

        {/* 2. Lien tracé */}
        <Card className="flex flex-col p-5 sm:p-6">
          <CardLabel>Apporteur</CardLabel>
          <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.01em]">Un lien par apporteur</h3>
          <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted-foreground">
            Chaque apporteur partage son lien personnel. Qui a amené qui est prouvé, pendant 60 jours.
          </p>
          <div className="mt-5 rounded-lg border bg-subtle/60 p-3">
            <div className="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
              <span>Lien personnel</span>
              <span>exemple</span>
            </div>
            <p className="mt-2 flex min-w-0 items-center gap-2 rounded-md border bg-card px-2.5 py-2 font-mono text-[12px] text-foreground">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-leman" aria-hidden />
              <span className="min-w-0 truncate">
                …/explorer/attique?ref=<span className="font-semibold">k7p2qx</span>
              </span>
            </p>
          </div>
          <div className="mt-auto pt-6">
            <dl className="grid grid-cols-3 gap-3 border-t pt-4 text-[13px]">
              {[
                ["Visites", "tracées"],
                ["Demandes", "nominatives"],
                ["Durée", "60 jours"],
              ].map(([l, v]) => (
                <div key={l} className="min-w-0">
                  <dt className="text-[12px] text-muted-foreground">{l}</dt>
                  <dd className="mt-0.5 truncate font-medium text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Card>

        {/* 3. Suivi */}
        <Card className="flex flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <CardLabel>Suivi</CardLabel>
            <Badge variant="outline">Illustration</Badge>
          </div>
          <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.01em]">Tout en temps réel</h3>
          <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted-foreground">
            Vues, visiteurs, demandes et conversion : le tableau de bord se met à jour à chaque événement.
          </p>
          <svg viewBox="0 0 240 90" preserveAspectRatio="none" className="mt-6 h-24 w-full" aria-hidden>
            <line x1="0" x2="240" y1="89.5" y2="89.5" stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            {BARS.map((h, i) => (
              <rect
                key={i}
                x={i * 24 + 3}
                y={90 - h}
                width="18"
                height={h}
                rx="3"
                fill={i === BARS.length - 1 ? "var(--leman)" : "var(--chart-2)"}
              />
            ))}
          </svg>
          <p className="mt-3 text-[12px] text-muted-foreground">Demandes par semaine, sur dix semaines.</p>
        </Card>

        {/* 4. Commission */}
        <Card className="flex flex-col p-5 sm:p-6">
          <CardLabel>Commission</CardLabel>
          <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.01em]">
            La commission se calcule toute seule
          </h3>
          <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted-foreground">
            Fixe ou en % du prix, fixée par le vendeur. À la vente, le montant est calculé sur le prix final, puis le
            règlement est suivi jusqu&apos;au paiement.
          </p>
          <div className="mt-5 rounded-lg border">
            <div className="flex items-center justify-between border-b px-3.5 py-2.5 text-[12px] text-muted-foreground">
              <span>Décompte</span>
              <span>exemple</span>
            </div>
            <dl className="space-y-1.5 px-3.5 py-3 text-[13px]">
              <Row label="Prix final" value={`${formatNumber(PRICE)} CHF`} />
              <Row label="Commission (1 %)" value={`${formatNumber(GROSS)} CHF`} commission />
              <Row label="Part E-Dome (12 %)" value={`− ${formatNumber(GROSS - apporteurNetChf(GROSS))} CHF`} />
            </dl>
            <div className="flex items-center justify-between gap-4 border-t bg-subtle/50 px-3.5 py-2.5 text-[13px]">
              <span className="font-medium text-foreground">Apporteur, net</span>
              <span className="font-semibold tabular-nums text-laiton">{formatNumber(apporteurNetChf(GROSS))} CHF</span>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}

function CardLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-medium text-leman">{children}</p>;
}

function Row({ label, value, commission = false }: { label: string; value: string; commission?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={commission ? "font-semibold tabular-nums text-laiton" : "tabular-nums text-foreground"}>{value}</dd>
    </div>
  );
}
