/* ── Rattrapage du géocodage (PLAN-PRODUIT.md action 10, migration 017) ──────

   Géocode les biens EXISTANTS qui n'ont pas encore de coordonnées, avec le
   même code que la publication (src/lib/geo.ts : rue sans numéro, puis NPA,
   puis commune ; coordonnées arrondies à 3 décimales).

     node scripts/geocode-backfill.mjs            à blanc : affiche, n'écrit rien
     node scripts/geocode-backfill.mjs --apply    écrit lat, lng (+ geo_precision,
                                                  geocoded_at si la 017 est là)

   Lit .env.local (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) ;
   n'affiche JAMAIS de clé, ni la rue d'un bien (seulement NPA et localité).
   Un appel à geo.admin.ch toutes les 200 ms au plus : service public, on le
   ménage. */
import { readFileSync, existsSync } from "node:fs";
import { geocodeListing } from "../src/lib/geo.ts";

const APPLY = process.argv.includes("--apply");

const env = { ...process.env };
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.log("NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY absente de .env.local.");
  process.exit(1);
}
const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "edome-geocode-backfill" };

/* Biens sans coordonnées. `postal_code` (013) peut manquer : on relit alors
   sans, le NPA venant de `analytics.suisse.postalCode`. */
async function pending() {
  for (const cols of ["id,address,city,postal_code,analytics", "id,address,city,analytics"]) {
    const res = await fetch(`${url}/rest/v1/properties?select=${cols}&lat=is.null&order=created_at.asc&limit=1000`, { headers: H });
    if (res.ok) return res.json();
  }
  throw new Error("Lecture de properties impossible.");
}

async function patch(id, point) {
  const base = { lat: point.lat, lng: point.lng };
  const full = { ...base, geo_precision: point.precision, geocoded_at: new Date().toISOString() };
  let res = await fetch(`${url}/rest/v1/properties?id=eq.${id}`, { method: "PATCH", headers: H, body: JSON.stringify(full) });
  if (!res.ok) res = await fetch(`${url}/rest/v1/properties?id=eq.${id}`, { method: "PATCH", headers: H, body: JSON.stringify(base) });
  return res.ok;
}

const rows = await pending();
console.log(`${APPLY ? "ÉCRITURE" : "À BLANC (rien n'est écrit ; --apply pour écrire)"} — ${rows.length} bien${rows.length > 1 ? "s" : ""} sans coordonnées.\n`);

const tally = { rue: 0, npa: 0, localite: 0, echec: 0, ecrits: 0 };
for (const r of rows) {
  const npa = r.postal_code ?? r.analytics?.suisse?.postalCode ?? null;
  const point = await geocodeListing({ street: r.address, npa, city: r.city });
  const where = [npa, r.city].filter(Boolean).join(" ") || "(sans localité)";
  if (!point) {
    tally.echec++;
    console.log(`  ${r.id.slice(0, 8)}  ${where.padEnd(28)}  introuvable`);
  } else {
    tally[point.precision]++;
    let note = "";
    if (APPLY) {
      const ok = await patch(r.id, point);
      if (ok) tally.ecrits++;
      note = ok ? "  écrit" : "  ÉCHEC d'écriture";
    }
    console.log(`  ${r.id.slice(0, 8)}  ${where.padEnd(28)}  ${String(point.lat).padEnd(7)} ${String(point.lng).padEnd(7)}  ${point.precision}${note}`);
  }
  await new Promise((ok) => setTimeout(ok, 200));
}

console.log(`\nRue : ${tally.rue} · NPA : ${tally.npa} · commune : ${tally.localite} · introuvables : ${tally.echec}${APPLY ? ` · écrits : ${tally.ecrits}` : ""}`);
