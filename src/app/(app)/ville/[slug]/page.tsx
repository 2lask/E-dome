import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CtaBand, PageHero, Section, SectionHeading } from "@/components/marketing/blocks";
import { listPublicProperties } from "@/lib/supabase/property-actions";
import { ListingCard } from "@/components/listing/listing-card";
import { ShareButton } from "@/components/listing/share-button";
import { formatNumber } from "@/lib/format";
import { CITIES, cityBySlug, inCity } from "@/lib/villes";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, itemListJsonLd, pageMetadata } from "@/lib/seo";

/* ── /ville/[slug] — tout l'immobilier d'une ville de lancement ──────────────
   Une page à trouver (« logement Neuchâtel ») et à partager dans les groupes
   locaux. Recentrée sur le lancement : biens à vendre et à louer, ceux avec
   commission, et trois portes (trouver, vendre, recommander). */

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = cityBySlug((await params).slug);
  if (!c) return { title: "Ville introuvable", robots: { index: false, follow: true } };
  /* Les communes rattachées sont citées (les trois premières) : c'est ce que
     tape la personne qui cherche, et elles sont réellement couvertes. */
  return pageMetadata({
    title: `Immobilier à ${c.name} : biens à vendre et à louer sans agence`,
    description: `Biens à vendre et à louer à ${c.name} (${c.canton}) et environs — ${c.nearby.slice(0, 3).join(", ")}… — en direct des propriétaires, sans frais d'agence. Recommandez un bien et touchez la commission.`,
    path: `/ville/${c.slug}`,
  });
}

export default async function CityPage({ params }: { params: Promise<{ slug: string }> }) {
  const city = cityBySlug((await params).slug);
  if (!city) notFound();

  const props = await listPublicProperties(200);
  const here = props.filter((p) => inCity(p.city, city));
  const rentals = here.filter((p) => p.transactionType === "location-lt");
  const sales = here.filter((p) => p.transactionType === "vente");
  const withCommission = here.filter((p) => p.activePrimeChf);
  const empty = here.length === 0;

  const stats = [
    { l: here.length > 1 ? "Annonces" : "Annonce", v: here.length },
    { l: "À vendre", v: sales.length },
    { l: "À louer", v: rentals.length },
    { l: "Avec commission", v: withCommission.length },
  ];

  /* Données structurées : fil d'Ariane et liste des biens RÉELS de la page
     (ceux affichés). Aucune statistique, aucun texte ajouté. */
  const shown = [...sales.slice(0, 6), ...rentals.slice(0, 6)].map((p) => p.id);
  const structured = [
    breadcrumbJsonLd([{ name: "Accueil", path: "/" }, { name: `Immobilier à ${city.name}`, path: `/ville/${city.slug}` }]),
    ...(shown.length ? [itemListJsonLd(`Biens à vendre et à louer à ${city.name}`, shown)] : []),
  ];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <JsonLd data={structured} />
      <PageHero
        eyebrow={`${city.name} · ${city.canton}`}
        title={<>L&apos;immobilier à {city.name}, par votre réseau.</>}
        lead={<p>
          Des biens à vendre et à louer en direct de leurs propriétaires, sans frais d&apos;agence — à {city.name} et dans
          les communes voisines. Vous connaissez quelqu&apos;un qui cherche ? Recommandez et touchez la commission.
        </p>}
        aside={<ShareButton path={`/ville/${city.slug}`} title={`Immobilier à ${city.name} — E-Dome`}
          text={`Biens à vendre et à louer à ${city.name}, en direct des propriétaires`} className="max-md:h-11 max-md:px-4" />}
      >
        {!empty && (
          <dl className="mt-12 grid max-w-2xl grid-cols-2 gap-y-6 border-t pt-6 sm:grid-cols-4">
            {stats.map((s, i) => (
              <div key={s.l} className={i % 2 === 1 ? "min-w-0 border-l pl-4 sm:pl-5" : i > 0 ? "min-w-0 sm:border-l sm:pl-5" : "min-w-0"}>
                <dt className="text-[13px] text-muted-foreground">{s.l}</dt>
                <dd className="num mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] text-foreground">{formatNumber(s.v)}</dd>
              </div>
            ))}
          </dl>
        )}
      </PageHero>

      {empty && (
        <section aria-labelledby="premiers" className="py-16 md:py-24">
          <SectionHeading
            id="premiers"
            title={`Soyez parmi les premiers à ${city.name}`}
            lead="E-Dome démarre ici. Publiez votre bien gratuitement et proposez une commission : tout le réseau peut vous amener l'acheteur."
            action={
              <Button asChild size="lg" className="h-12 px-6">
                <Link href="/publier">Publier mon bien</Link>
              </Button>
            }
          />
        </section>
      )}

      {sales.length > 0 && <Block id="a-vendre" title={`À vendre à ${city.name}`} href="/explorer" count={sales.length}><Grid items={sales} /></Block>}
      {rentals.length > 0 && <Block id="a-louer" title={`À louer à ${city.name}`} href="/explorer" count={rentals.length}><Grid items={rentals} /></Block>}

      <Section labelledBy="portes" first={false}>
        <SectionHeading id="portes" title={`E-Dome à ${city.name}`} />
        <ul className="mt-10 grid gap-x-10 gap-y-2 md:mt-12 md:grid-cols-3">
          <Door href={`/explorer?q=${encodeURIComponent(city.name)}`} who="Acheteurs et locataires" title={`Trouver à ${city.name}`} text="Les biens en direct des propriétaires." cta="Explorer les biens" />
          <Door href="/vendre" who="Propriétaires" title={`Vendre à ${city.name}`} text="Publication gratuite, réseau d'apporteurs." cta="Vendre avec E-Dome" />
          <Door href="/apporteurs" who="Tout le monde" title="Recommander et gagner" text="Votre lien, la commission à la vente." cta="Devenir apporteur" />
        </ul>
      </Section>

      <CtaBand title={<>Vous connaissez du monde à {city.name}&nbsp;? Votre réseau vaut de l&apos;argent.</>}>
        <Button asChild size="lg" className="group/cta">
          <Link href="/apporteurs">Devenir apporteur <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></Link>
        </Button>
      </CtaBand>

      <nav aria-labelledby="autres-villes" className="mt-12 border-t pb-4 pt-8">
        <h2 id="autres-villes" className="text-[14px] font-medium text-foreground">Autres villes</h2>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          {CITIES.filter((c) => c.slug !== city.slug).map((c) => (
            <li key={c.slug}>
              <Link href={`/ville/${c.slug}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] text-secondary-text underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />Logement à {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/* Porte d'entrée : colonne ouverte par un filet de 2 px, tout le bloc est un
   lien ; au survol le filet passe à l'encre (DESIGN.md v2 §3.5). */
function Door({ href, who, title, text, cta }: { href: string; who: string; title: string; text: string; cta: string }) {
  return (
    <li className="min-w-0">
      <Link href={href} className="group/door flex h-full flex-col border-t-2 border-border pb-6 pt-5 transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
        <span className="text-[13px] text-muted-foreground">{who}</span>
        <span className="mt-2 font-[family-name:var(--font-display)] text-[24px] font-medium leading-tight tracking-[-0.015em] text-foreground">{title}</span>
        <span className="mt-2.5 flex-1 text-[15px] leading-relaxed text-secondary-text">{text}</span>
        <span className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-leman md:min-h-0">
          {cta}
          <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/door:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

function Block({ id, title, href, count, children }: { id: string; title: string; href: string; count: number; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t py-16 first-of-type:border-t-0 md:py-24">
      <SectionHeading
        id={id}
        title={<>{title} <span className="num ml-1 font-sans text-[17px] font-normal tracking-normal text-muted-foreground">{formatNumber(count)}</span></>}
        action={
          <Button asChild variant="outline" className="group/all">
            <Link href={href}>Tout voir <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/all:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></Link>
          </Button>
        }
      />
      <div className="mt-10 md:mt-12">{children}</div>
    </section>
  );
}

function Grid({ items }: { items: Parameters<typeof ListingCard>[0]["p"][] }) {
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.slice(0, 6).map((p) => <li key={p.id} className="min-w-0"><ListingCard p={p} /></li>)}
    </ul>
  );
}
