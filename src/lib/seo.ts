import type { Metadata, MetadataRoute } from "next";
import type { MyProperty } from "./my-property";
import { formatNumber } from "./format";
import { formatLocality, formatRooms, isListingStatus, type ListingStatus } from "./swiss-listing";
import { CITIES, inCity, type City } from "./villes";

/* ── Référencement : une seule source pour les adresses, les titres, les
   données structurées (JSON-LD) et le plan du site ───────────────────────────

   Fonctions PURES (aucun appel réseau, aucun JSX) : testées par
   tests/data/seo.test.ts. Règles tenues ici, une fois pour toutes :

   · l'adresse exacte d'un bien n'est JAMAIS publiée : ni rue, ni numéro, ni
     coordonnées. Le JSON-LD s'arrête à la localité et au NPA ;
   · rien n'est inventé : pas de note, pas d'avis, pas de nombre
     d'utilisateurs, pas de statistique de marché. Un champ non renseigné par
     le vendeur est absent, jamais remplacé par une valeur par défaut ;
   · un bien vendu ou loué sort du plan du site (un bien retiré n'existe plus
     en base, il n'y est donc pas non plus). */

export const SITE_NAME = "E-Dome";

type Env = Record<string, string | undefined>;

/** L'adresse publique du site, sans barre finale. Le domaine déclaré
    (NEXT_PUBLIC_SITE_URL) d'abord ; sur Vercel, le domaine de production puis
    l'adresse du déploiement ; localhost en développement. */
export function siteUrlFrom(env: Env): string {
  const prod = env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
  const url = env.NEXT_PUBLIC_SITE_URL || env.NEXT_PUBLIC_BASE_URL || prod || (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : "") || "http://localhost:3002";
  return url.replace(/\/+$/, "");
}

export const SITE_URL = siteUrlFrom(process.env);

/** Le site peut-il être indexé ? Sur Vercel, seulement en production : une
    préversion indexée ferait concurrence au vrai site dans Google. Hors
    Vercel (développement, hébergement propre), oui. */
export function isIndexableEnv(env: Env): boolean {
  return env.VERCEL_ENV ? env.VERCEL_ENV === "production" : true;
}

export const absoluteUrl = (path: string, base = SITE_URL) => `${base}${path.startsWith("/") ? path : `/${path}`}`;

/* ── Metadata d'une page publique ───────────────────────────────────────────
   Le titre reçoit « · E-Dome » par le gabarit du layout racine ; Open Graph
   et Twitter le reçoivent ici (le gabarit ne s'applique qu'à <title>).
   Pas de clé `robots` : celle du layout racine (noindex en préversion)
   reste en vigueur. Image : celle du site (src/app/opengraph-image.tsx),
   déclarée ici parce qu'un `openGraph` de page remplace celui des segments
   parents (fusion superficielle). Un segment qui a son propre
   opengraph-image.tsx (fiche d'un bien, recherche) passe `ownImage: true` :
   sans quoi l'image déclarée ici masquerait la sienne. */
export const DEFAULT_OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "E-Dome — l'immobilier en Suisse romande, recommandé par votre réseau" };

export function pageMetadata(o: { title: string; description: string; path: string; absoluteTitle?: boolean; ownImage?: boolean }): Metadata {
  const full = o.absoluteTitle ? o.title : `${o.title} · ${SITE_NAME}`;
  const images = o.ownImage ? {} : { images: [DEFAULT_OG_IMAGE] };
  return {
    title: o.absoluteTitle ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: { canonical: o.path },
    openGraph: { title: full, description: o.description, url: o.path, siteName: SITE_NAME, locale: "fr_CH", type: "website", ...images },
    twitter: { card: "summary_large_image", title: full, description: o.description, ...images },
  };
}

/* ── Une annonce ────────────────────────────────────────────────────────── */

export type SeoListing = Pick<
  MyProperty,
  | "id" | "title" | "description" | "type" | "transactionType" | "price" | "city" | "images" | "area"
  | "bedrooms" | "bathrooms" | "createdAt" | "rooms" | "postalCode" | "floor" | "listingStatus" | "analytics"
>;

export const TYPE_NOUN: Record<string, string> = {
  appartement: "Appartement", villa: "Villa", maison: "Maison", chalet: "Chalet", studio: "Studio",
  penthouse: "Attique", terrain: "Terrain", commercial: "Surface commerciale", bureau: "Bureau", riad: "Riad",
};

/* Le type schema.org du bien : un logement (Accommodation et ses sous-types)
   porte pièces et surface ; un terrain ou un local, seulement un lieu. */
const SCHEMA_TYPE: Record<string, string> = {
  appartement: "Apartment", studio: "Apartment", penthouse: "Apartment",
  villa: "SingleFamilyResidence", maison: "SingleFamilyResidence", chalet: "House", riad: "House",
  terrain: "Place", commercial: "Place", bureau: "Place",
};

const isReprise = (p: Pick<SeoListing, "transactionType" | "analytics">) =>
  p.transactionType === "location-lt" && (p.analytics as Record<string, unknown> | null | undefined)?.reprise === true;

/** « neuchâtel » saisi en minuscules → « Neuchâtel » ; une saisie déjà
    capitalisée est laissée telle quelle. */
export function displayCity(city: string): string {
  const c = city.trim().replace(/\s+/g, " ");
  return c && c === c.toLowerCase() ? c.replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toUpperCase()) : c;
}

const chf = (n: number) => `CHF ${formatNumber(n)}`;
const UNIT: Record<string, string> = { vente: "", "location-lt": " / mois", "location-ct": " / nuit" };

function dealPhrase(p: Pick<SeoListing, "transactionType" | "analytics">): string {
  if (isReprise(p)) return "en reprise de bail";
  return p.transactionType === "vente" ? "à vendre" : p.transactionType === "location-ct" ? "à louer à la nuit" : "à louer";
}

/** Le titre d'une fiche, sans la marque (ajoutée par le gabarit) :
    « Appartement 3,5 pièces à vendre, 2000 Neuchâtel · CHF 890'000 ». */
export function listingTitle(p: SeoListing): string {
  const rooms = p.rooms && SCHEMA_TYPE[p.type] !== "Place" ? ` ${formatRooms(p.rooms)}` : "";
  const what = `${TYPE_NOUN[p.type] ?? "Bien"}${rooms} ${dealPhrase(p)}`;
  const where = formatLocality(p.postalCode, displayCity(p.city));
  const price = p.price > 0 ? ` · ${chf(p.price)}${UNIT[p.transactionType] ?? ""}` : "";
  return `${what}${where ? `, ${where}` : ""}${price}`;
}

/** Coupe au dernier mot entier, avec une ellipse. */
export function clipText(s: string, n: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > n * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:·–-]+$/, "")}…`;
}

/** La description d'une fiche : les faits déclarés, puis le début du texte
    de l'annonce. Rien d'autre. Environ 160 caractères. */
export function listingDescription(p: SeoListing): string {
  const facts = [
    `${TYPE_NOUN[p.type] ?? "Bien"} ${dealPhrase(p)}`,
    p.rooms && SCHEMA_TYPE[p.type] !== "Place" ? formatRooms(p.rooms) : null,
    p.area > 0 ? `${formatNumber(p.area)} m²` : null,
    formatLocality(p.postalCode, displayCity(p.city)) || null,
    p.price > 0 ? `${chf(p.price)}${UNIT[p.transactionType] ?? ""}` : null,
  ].filter(Boolean).join(" · ");
  const text = (p.description ?? "").replace(/\s+/g, " ").trim();
  if (!text) return facts;
  const room = 160 - facts.length - 2;
  return room > 40 ? `${facts}. ${clipText(text, room)}` : clipText(`${facts}. ${text}`, 160);
}

/** La ville de lancement d'une localité (pour le canton et le fil d'Ariane). */
export const cityOf = (locality: string): City | null => CITIES.find((c) => inCity(locality, c)) ?? null;

type Json = Record<string, unknown>;

/** Le JSON-LD d'une fiche. schema.org : `RealEstateListing` (une page qui
    décrit une ou plusieurs offres immobilières, sous-type de WebPage) ;
    le bien en `mainEntity` (Apartment, SingleFamilyResidence, House ou
    Place) et l'offre en `offers` (prix en CHF). Adresse : localité, NPA,
    canton, pays. Jamais la rue ni les coordonnées. */
export function listingJsonLd(p: SeoListing, base = SITE_URL): Json {
  const url = absoluteUrl(`/explorer/${p.id}`, base);
  const schemaType = SCHEMA_TYPE[p.type] ?? "Accommodation";
  const dwelling = schemaType !== "Place";
  const city = cityOf(p.city);
  const address: Json = {
    "@type": "PostalAddress",
    addressLocality: displayCity(p.city),
    ...(p.postalCode ? { postalCode: p.postalCode } : {}),
    ...(city ? { addressRegion: city.canton } : {}),
    addressCountry: "CH",
  };
  const place: Json = {
    "@type": schemaType,
    name: p.title,
    address,
    ...(p.area > 0 ? { floorSize: { "@type": "QuantitativeValue", value: p.area, unitCode: "MTK", unitText: "m²" } } : {}),
    ...(dwelling && p.rooms ? { numberOfRooms: p.rooms } : {}),
    ...(dwelling && p.bedrooms > 0 ? { numberOfBedrooms: p.bedrooms } : {}),
    ...(dwelling && p.bathrooms > 0 ? { numberOfBathroomsTotal: p.bathrooms } : {}),
    ...(dwelling && p.floor != null ? { floorLevel: String(p.floor) } : {}),
  };
  const status: ListingStatus = p.listingStatus ?? "disponible";
  const availability =
    status === "disponible" ? "https://schema.org/InStock"
      : status === "reserve" ? "https://schema.org/LimitedAvailability"
        : status === "vendu" ? "https://schema.org/SoldOut" : "https://schema.org/OutOfStock";
  const sale = p.transactionType === "vente";
  const offer: Json = {
    "@type": "Offer",
    url,
    price: p.price,
    priceCurrency: "CHF",
    availability,
    businessFunction: sale ? "http://purl.org/goodrelations/v1#Sell" : "http://purl.org/goodrelations/v1#LeaseOut",
    ...(sale ? {} : {
      priceSpecification: {
        "@type": "UnitPriceSpecification", price: p.price, priceCurrency: "CHF",
        unitCode: p.transactionType === "location-ct" ? "DAY" : "MON",
      },
    }),
  };
  const images = (p.images ?? []).filter((s) => /^https?:\/\//.test(s)).slice(0, 6);
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    "@id": url,
    url,
    name: listingTitle(p),
    ...(p.description?.trim() ? { description: clipText(p.description, 500) } : {}),
    ...(isValidDate(p.createdAt) ? { datePosted: new Date(p.createdAt).toISOString() } : {}),
    ...(images.length ? { image: images } : {}),
    inLanguage: "fr-CH",
    mainEntity: place,
    offers: offer,
  };
}

const isValidDate = (s: string | null | undefined) => !!s && !Number.isNaN(new Date(s).getTime());

export function breadcrumbJsonLd(items: { name: string; path: string }[], base = SITE_URL): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path, base) })),
  };
}

export function organizationJsonLd(base = SITE_URL): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${base}/#organization`,
    name: SITE_NAME,
    url: `${base}/`,
    logo: absoluteUrl("/icons/icon-512x512.png", base),
    areaServed: { "@type": "Country", name: "Suisse" },
  };
}

export function websiteJsonLd(base = SITE_URL): Json {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${base}/#website`,
    name: SITE_NAME,
    url: `${base}/`,
    inLanguage: "fr-CH",
    publisher: { "@id": `${base}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${base}/explorer?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function faqJsonLd(items: { q: string; a: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } })),
  };
}

/** Liste d'annonces réelles (page de ville). */
export function itemListJsonLd(name: string, ids: string[], base = SITE_URL): Json {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: ids.length,
    itemListElement: ids.map((id, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(`/explorer/${id}`, base) })),
  };
}

/** Le texte brut d'un nœud React (réponses de la FAQ écrites en JSX), sans
    importer React : chaînes, nombres, tableaux et `props.children`. */
export function nodeText(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (typeof node === "object" && "props" in (node as object)) {
    return nodeText(((node as { props?: { children?: unknown } }).props ?? {}).children);
  }
  return "";
}

/** Sérialisation sûre dans un <script> (guide JSON-LD de Next : `<` échappé). */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/* ── Plan du site ───────────────────────────────────────────────────────── */

export interface SitemapListingRow {
  id: string;
  created_at: string;
  updated_at?: string | null;
  sold_to?: string | null;
  listing_status?: string | null;
  analytics?: Record<string, unknown> | null;
}

/** Le statut d'une ligne : la colonne (migration 013), sinon la valeur rangée
    dans `analytics.suisse`, sinon « disponible ». */
export function rowStatus(r: SitemapListingRow): ListingStatus {
  if (isListingStatus(r.listing_status)) return r.listing_status;
  const sw = (r.analytics as { suisse?: { listingStatus?: unknown } } | null | undefined)?.suisse;
  return isListingStatus(sw?.listingStatus) ? sw.listingStatus : "disponible";
}

/** Un bien entre au plan du site s'il est encore proposé : sans acheteur
    enregistré, ni vendu ni loué. Réservé : il reste en ligne, il y entre. */
export const isSitemapListing = (r: SitemapListingRow) =>
  !r.sold_to && /^[0-9a-f-]{36}$/i.test(r.id) && rowStatus(r) !== "vendu" && rowStatus(r) !== "loue";

/** Les pages publiques indexables. Jamais : espaces membres, administration,
    authentification, pôles parqués (next.config.ts), liens privés. */
/* `requires` : la page n'entre au plan du site que si elle a du contenu
   public (au lancement : aucune agence inscrite, aucune recherche ; ces
   pages vides ne sont pas mises en avant). */
export const STATIC_PAGES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; live?: boolean; requires?: "searches" | "agencies" }[] = [
  { path: "/", priority: 1, changeFrequency: "daily", live: true },
  { path: "/explorer", priority: 0.9, changeFrequency: "daily", live: true },
  ...CITIES.map((c) => ({ path: `/ville/${c.slug}`, priority: 0.9, changeFrequency: "daily" as const, live: true })),
  { path: "/recherches", priority: 0.6, changeFrequency: "daily", requires: "searches" },
  { path: "/vendre", priority: 0.7, changeFrequency: "monthly" },
  { path: "/apporteurs", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tarifs", priority: 0.6, changeFrequency: "monthly" },
  { path: "/a-propos", priority: 0.5, changeFrequency: "monthly" },
  { path: "/aide", priority: 0.5, changeFrequency: "monthly" },
  { path: "/agences", priority: 0.5, changeFrequency: "weekly", requires: "agencies" },
  { path: "/demenagement", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.3, changeFrequency: "yearly" },
  { path: "/conditions", priority: 0.2, changeFrequency: "yearly" },
  { path: "/confidentialite", priority: 0.2, changeFrequency: "yearly" },
];

/** Préfixes jamais publiés dans le plan du site (garde-fou testé). */
export const PRIVATE_PREFIXES = [
  "/admin", "/api", "/auth", "/merci", "/bienvenue", "/demandes", "/mes-biens", "/mes-demandes", "/publier",
  "/parametres", "/reglements", "/dossier", "/favoris", "/alertes", "/messages", "/tableau-de-bord", "/profil",
  "/agence/", "/recherches/nouvelle", "/apporteurs/accord", "/dashboard", "/notifications",
];

export function buildSitemap(o: {
  base: string;
  listings: SitemapListingRow[];
  searches: { id: string; created_at: string; active?: boolean | null }[];
  agencies: { slug: string; created_at: string }[];
}): MetadataRoute.Sitemap {
  const listings = o.listings.filter(isSitemapListing);
  const lastOf = (r: SitemapListingRow) => new Date(isValidDate(r.updated_at) ? r.updated_at! : r.created_at);
  /* Les pages qui listent des biens changent quand un bien change : leur date
     est celle du bien le plus récemment modifié. Les autres n'en portent pas
     (une date fausse ferait ignorer toutes les autres par Google). */
  const latest = listings.reduce<Date | null>((d, r) => {
    const t = lastOf(r);
    return Number.isNaN(t.getTime()) || (d && d >= t) ? d : t;
  }, null);
  const searches = o.searches.filter((s) => s.active !== false && /^[0-9a-f-]{36}$/i.test(s.id));
  const agencies = o.agencies.filter((a) => /^[a-z0-9-]+$/.test(a.slug));
  const has = { searches: searches.length > 0, agencies: agencies.length > 0 };
  const entries: MetadataRoute.Sitemap = STATIC_PAGES.filter((s) => !s.requires || has[s.requires]).map((s) => ({
    url: absoluteUrl(s.path, o.base),
    ...(s.live && latest ? { lastModified: latest } : {}),
    changeFrequency: s.changeFrequency,
    priority: s.priority,
  }));
  for (const r of listings) {
    const d = lastOf(r);
    entries.push({ url: absoluteUrl(`/explorer/${r.id}`, o.base), ...(Number.isNaN(d.getTime()) ? {} : { lastModified: d }), changeFrequency: "weekly", priority: 0.6 });
  }
  for (const s of searches) {
    entries.push({ url: absoluteUrl(`/recherches/${s.id}`, o.base), lastModified: new Date(s.created_at), changeFrequency: "weekly", priority: 0.5 });
  }
  for (const a of agencies) {
    entries.push({ url: absoluteUrl(`/agences/${a.slug}`, o.base), lastModified: new Date(a.created_at), changeFrequency: "weekly", priority: 0.4 });
  }
  return entries;
}
