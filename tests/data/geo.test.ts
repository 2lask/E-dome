import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  COORD_DECIMALS, GEOADMIN_MAP_ORIGIN, boundingBox, distanceKm, geocodeListing, geocodePlace, mapEmbedUrl, mapViewUrl,
  parseSearchResponse, pickHit, publicPoint, roundCoord, searchUrl, stripHouseNumber, wgs84ToLv95,
} from "@/lib/geo";
import { DEFAULT_FILTERS, explorerHref, hasActiveFilter, parseExplorerParams, serializeExplorerParams } from "@/lib/explorer-params";
import { alertLabel, normalizeAlertParams } from "@/lib/alerts";

/* ── Géolocalisation (PLAN-PRODUIT.md action 10, migration 017) ─────────────
   Les réponses de geo.admin.ch viennent de VRAIS appels, enregistrés le
   2026-12-03 dans tests/data/fixtures/ (aucune donnée inventée). */

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const NPA_2000 = fixture("geoadmin-npa-2000.json");
const NPA_3961 = fixture("geoadmin-npa-3961.json");
const RUE_SEYON = fixture("geoadmin-rue-seyon.json");
const COMMUNE = fixture("geoadmin-commune-neuchatel.json");
const VIDE = fixture("geoadmin-vide.json");

/** Un `fetch` hors ligne qui sert les fixtures selon `origins`, et note les URL. */
function fakeFetch(byOrigin: Record<string, unknown>, calls: string[] = []) {
  return async (url: string) => {
    calls.push(url);
    const origin = new URL(url).searchParams.get("origins") ?? "";
    return { ok: true, json: async () => byOrigin[origin] ?? VIDE };
  };
}

test("GEO1 · arrondi : 3 décimales, jamais plus fin ; précision conservée", () => {
  assert.equal(COORD_DECIMALS, 3);
  assert.equal(roundCoord(46.99075698852539), 46.991);
  assert.equal(roundCoord(6.929047107696533), 6.929);
  assert.equal(roundCoord(46.9995), 47);
  const p = publicPoint({ lat: 46.98853302001953, lng: 6.94844913482666, precision: "npa" });
  assert.deepEqual(p, { lat: 46.989, lng: 6.948, precision: "npa" });
  for (const v of [p.lat, p.lng]) assert.ok((String(v).split(".")[1] ?? "").length <= 3, String(v));
  /* Une maille de 0,001° : ≈ 111 m en latitude, ≈ 76 m en longitude à 47° N. */
  assert.ok(Math.abs(distanceKm({ lat: 47, lng: 7 }, { lat: 47.001, lng: 7 }) - 0.111) < 0.002);
  assert.ok(Math.abs(distanceKm({ lat: 47, lng: 7 }, { lat: 47, lng: 7.001 }) - 0.076) < 0.002);
});

test("GEO2 · la rue est cherchée SANS numéro de maison", () => {
  assert.equal(stripHouseNumber("Rue du Seyon 10"), "Rue du Seyon");
  assert.equal(stripHouseNumber("Rue du Seyon 10b"), "Rue du Seyon");
  assert.equal(stripHouseNumber("Chemin des Roulières 5, 2068 Hauterive"), "Chemin des Roulières");
  assert.equal(stripHouseNumber("Avenue de la Gare 12-14"), "Avenue de la Gare");
  assert.equal(stripHouseNumber("12 rue du Lac"), "rue du Lac");
  assert.equal(stripHouseNumber("Avenue du 1er-Mars"), "Avenue du 1er-Mars", "un nom de rue chiffré reste intact");
  assert.equal(stripHouseNumber("quartier de la gare"), "quartier de la gare");
  assert.equal(stripHouseNumber(""), "");
});

test("GEO3 · réponse réelle de geo.admin : champs lus (lat, lon, label, origin, detail)", () => {
  const npa = parseSearchResponse(NPA_2000);
  assert.equal(npa.length, 1);
  assert.equal(npa[0].origin, "zipcode");
  assert.equal(npa[0].label, "2000 - Neuchâtel", "balises <b> retirées");
  assert.equal(npa[0].detail, "2000");
  assert.ok(Math.abs(npa[0].lat - 46.988533) < 1e-5 && Math.abs(npa[0].lng - 6.948449) < 1e-5);

  const rue = parseSearchResponse(RUE_SEYON);
  assert.ok(rue.length >= 1);
  assert.equal(rue[0].origin, "address");
  assert.match(rue[0].label, /^Rue du Seyon 1 2000 Neuchâtel$/);
  assert.match(rue[0].detail, /^rue du seyon 1 2000 neuchatel/);

  assert.deepEqual(parseSearchResponse(VIDE), [], "réponse vide (fuzzy, sans résultat)");
  assert.deepEqual(parseSearchResponse(null), []);
  assert.deepEqual(parseSearchResponse({ results: [{ attrs: { lat: 48.85, lon: 2.35, origin: "address" } }] }), [], "hors de Suisse : écarté");
});

test("GEO4 · choix du résultat : même NPA, même localité ; sinon rien", () => {
  /* NPA partagé par plusieurs localités (3961 : Vissoie, St-Luc, Chandolin…). */
  const hits = parseSearchResponse(NPA_3961);
  assert.ok(hits.length > 1);
  assert.equal(pickHit(hits, "zipcode", { npa: "3961", city: "St-Luc" })?.label, "3961 - St-Luc");
  assert.equal(pickHit(hits, "zipcode", { npa: "3961", city: "Chandolin" })?.label, "3961 - Chandolin");
  assert.equal(pickHit(hits, "zipcode", { npa: "3961", city: "" })?.label, hits[0].label, "sans localité : le premier");
  /* Adresse : le NPA doit figurer dans le résultat. */
  const rue = parseSearchResponse(RUE_SEYON);
  assert.ok(pickHit(rue, "address", { npa: "2000", city: "Neuchâtel" }));
  assert.equal(pickHit(rue, "address", { npa: "1003", city: "Lausanne" }), null, "autre ville : refusé");
  /* Commune : le nom doit correspondre. */
  const communes = parseSearchResponse(COMMUNE);
  assert.equal(pickHit(communes, "gg25", { city: "Neuchâtel" })?.label, "Neuchâtel (NE)");
  assert.equal(pickHit(communes, "gg25", { city: "neuchatel" })?.label, "Neuchâtel (NE)", "sans accent");
  assert.equal(pickHit(communes, "gg25", { city: "Genève" }), null);
});

test("GEO5 · géocodage d'un bien : rue → NPA → commune, coordonnées arrondies", async () => {
  const calls: string[] = [];
  const f = fakeFetch({ address: RUE_SEYON, zipcode: NPA_2000, gg25: COMMUNE }, calls);
  const rue = await geocodeListing({ street: "Rue du Seyon 10", npa: "2000", city: "Neuchâtel" }, { fetchImpl: f });
  assert.deepEqual(rue, { lat: 46.991, lng: 6.929, precision: "rue" });
  const text = new URL(calls[0]).searchParams.get("searchText") ?? "";
  assert.equal(text, "Rue du Seyon 2000 Neuchâtel", "numéro de maison jamais envoyé");
  assert.equal(new URL(calls[0]).searchParams.get("sr"), "4326");
  assert.equal(new URL(calls[0]).searchParams.get("type"), "locations");

  /* Rue introuvable → centre du NPA. */
  const npa = await geocodeListing({ street: "Rue imaginaire", npa: "2000", city: "Neuchâtel" }, { fetchImpl: fakeFetch({ zipcode: NPA_2000 }) });
  assert.deepEqual(npa, { lat: 46.989, lng: 6.948, precision: "npa" });
  /* Sans NPA ni rue → centre de la commune. */
  const com = await geocodeListing({ city: "Neuchâtel" }, { fetchImpl: fakeFetch({ gg25: COMMUNE }) });
  assert.equal(com?.precision, "localite");
  /* Rien de sûr → null. */
  assert.equal(await geocodeListing({ city: "Atlantide" }, { fetchImpl: fakeFetch({}) }), null);
});

test("GEO6 · jamais bloquant : erreur réseau, HTTP 500 ou délai → null, sans exception", async () => {
  const boom = async () => { throw new Error("réseau"); };
  assert.equal(await geocodeListing({ npa: "2000", city: "Neuchâtel" }, { fetchImpl: boom }), null);
  const http500 = async () => ({ ok: false, json: async () => ({}) });
  assert.equal(await geocodeListing({ npa: "2000", city: "Neuchâtel" }, { fetchImpl: http500 }), null);
  const slow = (_u: string, init?: { signal?: AbortSignal }) =>
    new Promise<never>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("abandon"))));
  const t0 = Date.now();
  assert.equal(await geocodeListing({ npa: "2000", city: "Neuchâtel" }, { fetchImpl: slow, timeoutMs: 50 }), null);
  assert.ok(Date.now() - t0 < 1000, "le délai est respecté");
});

test("GEO7 · zone de l'Explorer : NPA, « NPA localité » ou commune", async () => {
  const f = fakeFetch({ zipcode: NPA_2000, gg25: COMMUNE });
  assert.deepEqual(await geocodePlace("2000", { fetchImpl: f }), { lat: 46.989, lng: 6.948, label: "2000" });
  assert.equal((await geocodePlace("2000 Neuchâtel", { fetchImpl: f }))?.label, "2000 Neuchâtel");
  assert.equal((await geocodePlace("Neuchâtel", { fetchImpl: f }))?.lat, 47.021);
  assert.equal(await geocodePlace(" ", { fetchImpl: f }), null);
  assert.match(searchUrl("2000", "zipcode"), /^https:\/\/api3\.geo\.admin\.ch\/rest\/services\/api\/SearchServer\?type=locations&sr=4326&origins=zipcode/);
});

test("GEO8 · boîte englobante d'un rayon : le cercle est dedans, les bords à la bonne distance", () => {
  const c = { lat: 46.989, lng: 6.948 };
  for (const km of [5, 10, 20]) {
    const b = boundingBox(c.lat, c.lng, km);
    assert.ok(b.minLat < c.lat && c.lat < b.maxLat && b.minLng < c.lng && c.lng < b.maxLng);
    /* Milieux des bords : à `km` du centre (±1 %). */
    assert.ok(Math.abs(distanceKm(c, { lat: b.maxLat, lng: c.lng }) - km) / km < 0.01, `nord ${km}`);
    assert.ok(Math.abs(distanceKm(c, { lat: c.lat, lng: b.maxLng }) - km) / km < 0.01, `est ${km}`);
  }
  /* Neuchâtel ↔ Hauterive (≈ 3 km) : dans 5 km ; Neuchâtel ↔ Lausanne : hors de 20 km. */
  const b5 = boundingBox(c.lat, c.lng, 5);
  const hauterive = { lat: 47.008, lng: 6.976 };
  assert.ok(hauterive.lat <= b5.maxLat && hauterive.lng <= b5.maxLng);
  const b20 = boundingBox(c.lat, c.lng, 20);
  assert.ok(46.529 < b20.minLat, "Lausanne hors de la boîte de 20 km");
});

test("GEO9 · carte : URL d'intégration officielle (route #/embed, LV95, cercle)", () => {
  /* WGS84 → LV95 : comparé à la réponse réelle de geo.admin en sr=2056 pour
     le NPA 2000 (E 2562710.75, N 1204280.5). */
  const lv = wgs84ToLv95(46.98853302001953, 6.94844913482666);
  assert.ok(Math.abs(lv.e - 2562710.75) <= 1 && Math.abs(lv.n - 1204280.5) <= 1, JSON.stringify(lv));

  const url = mapEmbedUrl({ lat: 46.991, lng: 6.929, precision: "rue" });
  assert.ok(url.startsWith(`${GEOADMIN_MAP_ORIGIN}/#/embed?`));
  const qs = new URLSearchParams(url.split("?")[1]);
  assert.equal(qs.get("lang"), "fr");
  assert.equal(qs.get("z"), "8", "zoom de quartier pour une rue");
  assert.equal(qs.get("bgLayer"), "ch.swisstopo.pixelkarte-farbe");
  const [e, n] = (qs.get("center") ?? "").split(",").map(Number);
  assert.ok(e > 2_450_000 && e < 2_900_000 && n > 1_050_000 && n < 1_350_000, "centre en LV95");
  assert.equal(qs.get("crosshair"), `circle,${e},${n}`);
  assert.equal(new URLSearchParams(mapEmbedUrl({ lat: 46.989, lng: 6.948, precision: "npa" }).split("?")[1]).get("z"), "7");
  assert.equal(new URLSearchParams(mapEmbedUrl({ lat: 46.989, lng: 6.948 }).split("?")[1]).get("z"), "8", "précision inconnue : quartier");
  assert.ok(mapViewUrl({ lat: 46.991, lng: 6.929 }).startsWith(`${GEOADMIN_MAP_ORIGIN}/#/map?`));
});

test("GEO10 · Explorer : paramètres autour et rayon (défauts omis, valeurs absurdes ignorées)", () => {
  assert.equal(DEFAULT_FILTERS.autour, "");
  assert.equal(DEFAULT_FILTERS.rayon, 10);
  assert.deepEqual(parseExplorerParams({}), DEFAULT_FILTERS);
  const f = parseExplorerParams({ autour: "  2000  ", rayon: "5" });
  assert.equal(f.autour, "2000");
  assert.equal(f.rayon, 5);
  assert.equal(parseExplorerParams({ autour: "Lausanne", rayon: "7" }).rayon, 10, "rayon hors liste → 10");
  assert.equal(parseExplorerParams({ autour: "Lausanne", rayon: "abc" }).rayon, 10);
  assert.equal(parseExplorerParams({ autour: "x".repeat(200) }).autour.length, 80);
  assert.equal(serializeExplorerParams({ autour: "Lausanne", rayon: 20 }), "autour=Lausanne&rayon=20");
  assert.equal(serializeExplorerParams({ autour: "Lausanne", rayon: 10 }), "autour=Lausanne", "rayon par défaut omis");
  assert.equal(serializeExplorerParams({ rayon: 20 }), "", "rayon seul : ignoré");
  assert.equal(explorerHref({ tx: "vente", autour: "2000 Neuchâtel", rayon: 5 }), "/explorer?tx=vente&autour=2000+Neuch%C3%A2tel&rayon=5");
  /* Aller-retour, et paramètres existants intacts. */
  const round = parseExplorerParams(new URLSearchParams(serializeExplorerParams({ q: "attique", tx: "location", max: 2500, autour: "1003", rayon: 20, page: 2 })));
  assert.deepEqual(round, { ...DEFAULT_FILTERS, q: "attique", tx: "location", max: 2500, autour: "1003", rayon: 20, page: 2 });
  assert.equal(hasActiveFilter(parseExplorerParams({ autour: "Bulle" })), true);
  assert.equal(hasActiveFilter(parseExplorerParams({ rayon: "20" })), false);
});

test("GEO11 · alertes : la zone fait partie de la recherche enregistrée", () => {
  assert.deepEqual(normalizeAlertParams({ autour: "Bulle", rayon: "20" }), { autour: "Bulle", rayon: "20" });
  assert.equal(alertLabel({ tx: "vente", autour: "Bulle", rayon: 20 }), "Vente · 20 km autour de Bulle");
});
