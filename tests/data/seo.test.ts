import assert from "node:assert/strict";
import { test } from "node:test";

import {
  PRIVATE_PREFIXES, STATIC_PAGES, buildSitemap, clipText, displayCity, faqJsonLd, isIndexableEnv, isSitemapListing,
  listingDescription, listingJsonLd, listingTitle, nodeText, siteUrlFrom, jsonLdString, type SeoListing,
} from "@/lib/seo";

/* ── Référencement : titres, JSON-LD d'une annonce, plan du site ──────────── */

const BASE = "https://e-dome.ch";
const ID = "3770d811-33ca-4abe-967c-87aecd4b78c1";

const listing = (over: Partial<SeoListing> = {}): SeoListing => ({
  id: ID,
  title: "Bel appartement lumineux",
  description: "Au cœur de la ville, avec vue sur le lac et balcon.\n\nProche des transports.",
  type: "appartement",
  transactionType: "vente",
  price: 890_000,
  city: "Neuchâtel",
  images: ["https://x.supabase.co/storage/v1/object/public/property-images/a.jpg"],
  area: 95,
  bedrooms: 2,
  bathrooms: 1,
  createdAt: "2026-11-24T22:51:09.547Z",
  rooms: 3.5,
  postalCode: "2000",
  floor: 2,
  listingStatus: "disponible",
  analytics: null,
  ...over,
});

test("SEO1 · titre d'une fiche au format suisse", () => {
  assert.equal(listingTitle(listing()), "Appartement 3,5 pièces à vendre, 2000 Neuchâtel · CHF 890'000");
  assert.equal(
    listingTitle(listing({ transactionType: "location-lt", price: 1850, rooms: 2, postalCode: "1004", city: "Lausanne" })),
    "Appartement 2 pièces à louer, 1004 Lausanne · CHF 1'850 / mois",
  );
  assert.equal(
    listingTitle(listing({ transactionType: "location-lt", analytics: { reprise: true }, rooms: null, postalCode: null, price: 1400 })),
    "Appartement en reprise de bail, Neuchâtel · CHF 1'400 / mois",
  );
  /* Terrain : pas de pièces même si une valeur traîne ; ville saisie en minuscules capitalisée. */
  assert.equal(listingTitle(listing({ type: "terrain", rooms: 3, city: "boudry", postalCode: null, price: 0 })), "Terrain à vendre, Boudry");
  assert.equal(displayCity("la chaux-de-fonds"), "La Chaux-De-Fonds");
  assert.equal(displayCity("Le Locle"), "Le Locle", "une saisie capitalisée est laissée telle quelle");
});

test("SEO2 · description tirée de l'annonce, sans rien inventer, ~160 caractères", () => {
  const d = listingDescription(listing());
  assert.ok(d.startsWith("Appartement à vendre · 3,5 pièces · 95 m² · 2000 Neuchâtel · CHF 890'000. Au cœur de la ville"));
  assert.ok(d.length <= 161, `trop longue : ${d.length}`);
  assert.ok(!/\n/.test(d));
  const long = listingDescription(listing({ description: "mot ".repeat(200) }));
  assert.ok(long.length <= 161 && long.endsWith("…"));
  assert.equal(listingDescription(listing({ description: "  " })), "Appartement à vendre · 3,5 pièces · 95 m² · 2000 Neuchâtel · CHF 890'000");
  assert.equal(clipText("un deux trois quatre", 16), "un deux trois…", "coupé au dernier mot entier");
});

test("SEO3 · JSON-LD d'une annonce : prix en CHF, localité et NPA, JAMAIS l'adresse exacte", () => {
  const withAddress = { ...listing(), address: "Rue du Seyon 12", lat: 46.99312, lng: 6.93125 } as SeoListing;
  const ld = listingJsonLd(withAddress, BASE);
  const s = JSON.stringify(ld);
  assert.ok(!s.includes("Seyon") && !s.includes("12,") && !s.includes("46.99") && !s.includes("6.93"), "ni rue, ni numéro, ni coordonnées");
  assert.ok(!/streetAddress|geo|latitude|longitude/.test(s));
  assert.ok(!/aggregateRating|review|ratingValue/i.test(s), "aucune note ni avis");

  assert.equal(ld["@type"], "RealEstateListing");
  assert.equal(ld.url, `${BASE}/explorer/${ID}`);
  const offer = ld.offers as Record<string, unknown>;
  assert.equal(offer.priceCurrency, "CHF");
  assert.equal(offer.price, 890_000);
  assert.equal(offer.availability, "https://schema.org/InStock");
  const place = ld.mainEntity as Record<string, unknown>;
  assert.equal(place["@type"], "Apartment");
  assert.deepEqual(place.address, { "@type": "PostalAddress", addressLocality: "Neuchâtel", postalCode: "2000", addressRegion: "NE", addressCountry: "CH" });
  assert.equal(place.numberOfRooms, 3.5);
  assert.deepEqual(place.floorSize, { "@type": "QuantitativeValue", value: 95, unitCode: "MTK", unitText: "m²" });

  /* Location : prix mensuel en CHF ; maison ; champs non renseignés absents. */
  const rent = listingJsonLd(listing({ type: "villa", transactionType: "location-lt", price: 3200, rooms: null, area: 0, bedrooms: 0, bathrooms: 0, floor: null, postalCode: null, city: "Fribourg" }), BASE);
  const ro = rent.offers as Record<string, Record<string, unknown>>;
  assert.equal(ro.priceSpecification.unitCode, "MON");
  assert.equal(ro.priceSpecification.priceCurrency, "CHF");
  const rp = rent.mainEntity as Record<string, unknown>;
  assert.equal(rp["@type"], "SingleFamilyResidence");
  for (const k of ["numberOfRooms", "floorSize", "numberOfBedrooms", "floorLevel"]) assert.ok(!(k in rp), `${k} absent`);
  assert.ok(!("addressRegion" in (rp.address as object)), "canton inconnu : absent, pas deviné");
});

test("SEO4 · sérialisation sûre dans <script>", () => {
  const s = jsonLdString(faqJsonLd([{ q: "</script><script>alert(1)</script>", a: "ok" }]));
  assert.ok(!s.includes("</script>"));
  assert.deepEqual(JSON.parse(s).mainEntity[0].name, "</script><script>alert(1)</script>");
  const el = { props: { children: ["Oui, ", 12, " % — ", { props: { children: "voir Règlements" } }, false, null] } };
  assert.equal(nodeText(el), "Oui, 12 % — voir Règlements");
});

test("SEO5 · plan du site : exclusions (vendus, loués, privés) et repli sans base", () => {
  const ok = { id: ID, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-20T00:00:00Z", sold_to: null };
  const rows = [
    ok,
    { id: "11111111-1111-4111-8111-111111111111", created_at: "2026-11-01T00:00:00Z", sold_to: "22222222-2222-4222-8222-222222222222" },
    { id: "33333333-3333-4333-8333-333333333333", created_at: "2026-11-01T00:00:00Z", listing_status: "vendu" },
    { id: "44444444-4444-4444-8444-444444444444", created_at: "2026-11-01T00:00:00Z", listing_status: "loue" },
    /* Avant la migration 013 : statut rangé dans analytics.suisse. */
    { id: "55555555-5555-4555-8555-555555555555", created_at: "2026-11-01T00:00:00Z", analytics: { suisse: { listingStatus: "vendu" } } },
    { id: "66666666-6666-4666-8666-666666666666", created_at: "2026-11-02T00:00:00Z", listing_status: "reserve" },
    { id: "pas-un-uuid", created_at: "2026-11-01T00:00:00Z" },
  ];
  assert.deepEqual(rows.filter(isSitemapListing).map((r) => r.id), [ID, "66666666-6666-4666-8666-666666666666"]);

  const map = buildSitemap({
    base: BASE, listings: rows,
    searches: [{ id: "77777777-7777-4777-8777-777777777777", created_at: "2026-11-03T00:00:00Z", active: true }, { id: "88888888-8888-4888-8888-888888888888", created_at: "2026-11-03T00:00:00Z", active: false }],
    agencies: [{ slug: "regie-du-lac", created_at: "2026-11-04T00:00:00Z" }],
  });
  const urls = map.map((e) => e.url);
  assert.equal(new Set(urls).size, urls.length, "aucun doublon");
  assert.ok(urls.includes(`${BASE}/explorer/${ID}`));
  assert.equal(map.find((e) => e.url === `${BASE}/explorer/${ID}`)?.lastModified?.toString(), new Date("2026-11-20T00:00:00Z").toString(), "dernière modification");
  for (const bad of ["1111", "3333", "4444", "5555", "8888", "pas-un-uuid"]) assert.ok(!urls.some((u) => u.includes(bad)), `${bad} exclu`);
  assert.ok(urls.includes(`${BASE}/ville/neuchatel`) && urls.includes(`${BASE}/ville/lausanne`));
  assert.ok(urls.includes(`${BASE}/recherches/77777777-7777-4777-8777-777777777777`));
  assert.ok(urls.includes(`${BASE}/agences/regie-du-lac`));
  for (const u of urls) {
    const path = u.slice(BASE.length);
    assert.ok(!PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`) || path === p.replace(/\/$/, "")), `page privée : ${path}`);
    for (const parked of ["/feed", "/boutique", "/live", "/formations", "/services", "/reseau", "/demo", "/paiement", "/recherche/", "/dashboard"]) {
      assert.ok(!path.startsWith(parked), `pôle parqué : ${path}`);
    }
    assert.ok(!path.includes("?"), "aucune adresse à paramètres");
  }

  assert.ok(urls.includes(`${BASE}/recherches`) && urls.includes(`${BASE}/agences`), "listées quand elles ont du contenu");

  /* Base indisponible (ou vide) : les pages fixes seules, sans date inventée,
     et ni /recherches ni /agences tant qu'elles sont vides. */
  const empty = buildSitemap({ base: BASE, listings: [], searches: [], agencies: [] });
  assert.equal(empty.length, STATIC_PAGES.filter((s) => !s.requires).length);
  assert.ok(empty.every((e) => e.lastModified === undefined));
  assert.ok(!empty.some((e) => /\/(recherches|agences)/.test(e.url)), "pages vides exclues");
  const onlyClosed = buildSitemap({ base: BASE, listings: [], searches: [{ id: "88888888-8888-4888-8888-888888888888", created_at: "2026-11-03T00:00:00Z", active: false }], agencies: [] });
  assert.ok(!onlyClosed.some((e) => e.url.includes("/recherches")), "une recherche close ne suffit pas");
});

test("SEO6 · adresse du site et préversion jamais indexable", () => {
  assert.equal(siteUrlFrom({ NEXT_PUBLIC_SITE_URL: "https://e-dome.ch/" }), "https://e-dome.ch");
  assert.equal(siteUrlFrom({ VERCEL_ENV: "preview", VERCEL_URL: "plateforme-abc.vercel.app" }), "https://plateforme-abc.vercel.app");
  assert.equal(siteUrlFrom({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "e-dome.ch", VERCEL_URL: "x.vercel.app" }), "https://e-dome.ch");
  assert.equal(siteUrlFrom({}), "http://localhost:3002");
  assert.equal(isIndexableEnv({ VERCEL_ENV: "production" }), true);
  assert.equal(isIndexableEnv({ VERCEL_ENV: "preview" }), false);
  assert.equal(isIndexableEnv({ VERCEL_ENV: "development" }), false);
  assert.equal(isIndexableEnv({}), true);
});
