import Link from "next/link";
import { ArrowRight, Link2, Send } from "lucide-react";
import { Section, SectionHeading } from "@/components/marketing/blocks";
import { Reveal } from "@/components/marketing/reveal";
import { cn } from "@/lib/utils";

/* ── Comment ça marche : trois rôles, une seule boucle ───────────────────────

   Vendeur, apporteur, acheteur. Un seul cadre, trois colonnes séparées par un
   filet ; chacune porte un numéro, un titre, une phrase, un fragment
   d'interface STATIQUE (marqué « exemple » quand il contient une donnée) et
   la porte d'entrée correspondante. Apparition au défilement, échelonnée. */

const ARROW = "h-4 w-4 transition-transform duration-150 motion-reduce:transition-none";

export function RolesSection() {
  return (
    <Section labelledBy="roles-titre">
      <SectionHeading
        id="roles-titre"
        eyebrow="Comment ça marche"
        title="Trois rôles, une seule boucle."
        lead="Le vendeur publie, le réseau recommande, l'acheteur écrit directement au propriétaire. Chaque étape laisse une trace datée."
      />

      <ol className="mt-12 grid overflow-hidden rounded-[20px] border bg-card shadow-xs md:mt-16 lg:grid-cols-3">
        <Role
          n={1}
          who="Vendeur"
          title="Vous publiez, gratuitement."
          text="Photos, vidéo, informations clés. Et, si vous le voulez, la commission offerte à qui amènera l'acheteur."
          href="/vendre"
          cta="Vendre avec E-Dome"
        >
          <Fragment label="Commission d'apport">
            <div className="inline-flex rounded-lg bg-subtle p-1 text-[12.5px]" aria-hidden>
              <span className="rounded-md px-3 py-1.5 text-muted-foreground">Montant fixe</span>
              <span className="rounded-md bg-card px-3 py-1.5 font-medium text-foreground shadow-xs">% du prix</span>
            </div>
            <p className="mt-3 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-muted-foreground">Taux choisi</span>
              <span className="num font-semibold text-foreground">1&nbsp;%</span>
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">Facultative · fixée par vous · affichée sur l&apos;annonce</p>
          </Fragment>
        </Role>

        <Role
          n={2}
          who="Apporteur"
          title="Vous recommandez, avec votre lien."
          text="Vous connaissez quelqu'un qui cherche ? Envoyez votre lien personnel : la demande vous est attribuée."
          href="/apporteurs"
          cta="Devenir apporteur"
          delay={0.08}
        >
          <Fragment label="Votre lien">
            <p className="flex min-w-0 items-center gap-2 rounded-md border bg-card px-2.5 py-2 font-mono text-[11.5px] text-foreground">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-leman" aria-hidden />
              <span className="min-w-0 truncate">
                e-dome.ch/b/attique?ref=<span className="font-semibold">k7p2qx</span>
              </span>
            </p>
            <p className="mt-3 flex flex-wrap gap-1.5" aria-hidden>
              {["WhatsApp", "SMS", "E-mail"].map((c) => (
                <span key={c} className="rounded-md border px-2 py-1 text-[12px] text-secondary-text">{c}</span>
              ))}
            </p>
            <p className="mt-2.5 text-[12px] text-muted-foreground">Visites et demandes attribuées pendant 60&nbsp;jours.</p>
          </Fragment>
        </Role>

        <Role
          n={3}
          who="Acheteur ou locataire"
          title="Vous trouvez, sans frais d'agence."
          text="Des biens proposés par leurs propriétaires. Votre message arrive chez eux, sans intermédiaire."
          href="/explorer"
          cta="Explorer les biens"
          delay={0.16}
        >
          <Fragment label="Message au propriétaire">
            <p className="rounded-lg rounded-bl-sm bg-subtle px-3 py-2.5 text-[13px] leading-snug text-foreground">
              Bonjour, l&apos;attique est-il encore disponible ? Une visite samedi serait possible ?
            </p>
            <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <Send className="h-3.5 w-3.5" aria-hidden />
              Envoyé directement au propriétaire
            </p>
          </Fragment>
        </Role>
      </ol>
    </Section>
  );
}

function Role({
  n,
  who,
  title,
  text,
  href,
  cta,
  delay = 0,
  children,
}: {
  n: number;
  who: string;
  title: string;
  text: string;
  href: string;
  cta: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <Reveal as="li" delay={delay} className={cn("flex min-w-0 flex-col p-6 sm:p-8", n > 1 && "border-t lg:border-l lg:border-t-0")}>
      <p className="flex items-center gap-3 text-[13px] text-muted-foreground">
        <span aria-hidden className="num flex h-6 w-6 items-center justify-center rounded-full border border-border-strong text-[12px] font-semibold text-foreground">
          {n}
        </span>
        {who}
      </p>
      <h3 className="mt-6 text-[20px] font-semibold leading-snug tracking-[-0.022em] text-foreground">
        <span className="sr-only">Étape {n} : </span>
        {title}
      </h3>
      <p className="mt-2.5 text-[15px] leading-relaxed text-secondary-text">{text}</p>
      <div className="mt-auto pt-8">{children}</div>
      <Link
        href={href}
        className="group/l mt-6 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md text-[14px] font-medium text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9"
      >
        {cta}
        <ArrowRight className={`${ARROW} group-hover/l:translate-x-0.5`} aria-hidden />
      </Link>
    </Reveal>
  );
}

function Fragment({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-paper p-4">
      <div className="mb-3 flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        <span>{label}</span>
        <span>Exemple</span>
      </div>
      {children}
    </div>
  );
}
