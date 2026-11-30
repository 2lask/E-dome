import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Coins, Compass, Home, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { PageHero, Section, SectionHeading } from "@/components/marketing/blocks";
import { listPublicProperties } from "@/lib/supabase/property-actions";
import { ListingCard } from "@/components/listing/listing-card";
import { ShareButton } from "@/components/listing/share-button";
import { formatNumber } from "@/lib/format";
import { CITIES, cityBySlug, inCity } from "@/lib/villes";

/* ── /ville/[slug] — tout l'immobilier d'une ville de lancement ──────────────
   Une page à trouver (« logement Neuchâtel ») et à partager dans les groupes
   locaux. Recentrée sur le lancement : biens à vendre et à louer, ceux avec
   commission, et trois portes (trouver, vendre, recommander). */

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = cityBySlug((await params).slug);
  if (!c) return { title: "Ville introuvable" };
  return {
    title: `Immobilier à ${c.name} : biens à vendre et à louer sans agence`,
    description: `Biens à vendre et à louer à ${c.name} et environs, en direct des propriétaires, sans frais d'agence. Recommandez un bien et touchez la commission.`,
    alternates: { canonical: `/ville/${c.slug}` },
  };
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

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHero
        eyebrow={`${city.name} · ${city.canton}`}
        title={<>L&apos;immobilier à {city.name}, par votre réseau.</>}
        lead={<p>
          Des biens à vendre et à louer en direct de leurs propriétaires, sans frais d&apos;agence — à {city.name} et dans
          les communes voisines. Vous connaissez quelqu&apos;un qui cherche ? Recommandez et touchez la commission.
        </p>}
        aside={<ShareButton path={`/ville/${city.slug}`} title={`Immobilier à ${city.name} — E-Dome`}
          text={`Biens à vendre et à louer à ${city.name}, en direct des propriétaires`} />}
      >
        {!empty && (
          <StatGrid className="mt-8">
            <StatCard label={here.length > 1 ? "Annonces" : "Annonce"} value={formatNumber(here.length)} />
            <StatCard label="À vendre" value={formatNumber(sales.length)} />
            <StatCard label="À louer" value={formatNumber(rentals.length)} />
            <StatCard label="Avec commission" value={formatNumber(withCommission.length)} />
          </StatGrid>
        )}
      </PageHero>

      {empty && (
        <section className="mt-10 rounded-xl border border-dashed bg-card p-6 sm:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.01em] md:text-[20px]">Soyez parmi les premiers à {city.name}</h2>
              <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-secondary-text md:text-sm">
                E-Dome démarre ici. Publiez votre bien gratuitement et proposez une commission : tout le réseau peut vous amener l&apos;acheteur.
              </p>
            </div>
            <Button asChild size="lg" className="shrink-0">
              <Link href="/auth/inscription?redirect=/publier">Publier mon bien <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </Button>
          </div>
        </section>
      )}

      <Section first={!empty} className={empty ? "mt-10" : ""} label={`E-Dome à ${city.name}`}>
        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          <Door href={`/explorer?q=${encodeURIComponent(city.name)}`} icon={<Compass className="h-4 w-4" aria-hidden />} title={`Trouver à ${city.name}`} text="Les biens en direct des propriétaires." />
          <Door href="/vendre" icon={<Home className="h-4 w-4" aria-hidden />} title={`Vendre à ${city.name}`} text="Publication gratuite, réseau d'apporteurs." />
          <Door href="/apporteurs" icon={<Coins className="h-4 w-4" aria-hidden />} title="Recommander et gagner" text="Votre lien, la commission à la vente." />
        </div>
      </Section>

      {sales.length > 0 && <Block title={`À vendre à ${city.name}`} href="/explorer" count={sales.length}><Grid items={sales} /></Block>}
      {rentals.length > 0 && <Block title={`À louer à ${city.name}`} href="/explorer" count={rentals.length}><Grid items={rentals} /></Block>}

      <Section labelledBy="recommander">
        <div className="flex flex-col gap-6 rounded-xl border bg-card p-6 sm:p-8 md:flex-row md:items-center md:justify-between md:p-10">
          <SectionHeading id="recommander" eyebrow="Recommander" title={<>Vous connaissez du monde à {city.name} ? Votre réseau vaut de l&apos;argent.</>} />
          <Button asChild size="lg" className="shrink-0">
            <Link href="/apporteurs">Devenir apporteur <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </Button>
        </div>
      </Section>

      <nav aria-labelledby="autres-villes" className="border-t pb-4 pt-10">
        <h2 id="autres-villes" className="eyebrow">Autres villes</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {CITIES.filter((c) => c.slug !== city.slug).map((c) => (
            <li key={c.slug}>
              <Link href={`/ville/${c.slug}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border bg-card px-3.5 text-[14px] text-secondary-text transition-colors duration-150 hover:border-border-strong hover:text-foreground md:min-h-10 md:text-[13px]">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />Logement à {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function Door({ href, icon, title, text }: { href: string; icon: React.ReactNode; title: string; text: string }) {
  return (
    <Link href={href} className="group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-6">
      <span className="text-muted-foreground">{icon}</span>
      <span className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</span>
      <span className="mt-1 flex-1 text-[14px] leading-relaxed text-muted-foreground">{text}</span>
      <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-leman">
        Ouvrir <ArrowRight className="h-4 w-4" aria-hidden />
      </span>
    </Link>
  );
}

function Block({ title, href, count, children }: { title: string; href: string; count: number; children: React.ReactNode }) {
  return (
    <section className="border-t py-12 md:py-16">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <h2 className="flex items-baseline gap-2.5 text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] md:text-[28px]">
          {title}
          <span className="text-[15px] font-normal tabular-nums text-muted-foreground">{formatNumber(count)}</span>
        </h2>
        <Link href={href} className="inline-flex min-h-11 items-center gap-1 text-[14px] font-medium text-leman underline-offset-4 hover:underline">Tout voir <ArrowRight className="h-4 w-4" aria-hidden /></Link>
      </div>
      {children}
    </section>
  );
}

function Grid({ items }: { items: Parameters<typeof ListingCard>[0]["p"][] }) {
  return <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{items.slice(0, 6).map((p) => <ListingCard key={p.id} p={p} />)}</div>;
}
