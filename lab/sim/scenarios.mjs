// Niveau 0 — lecture, héritage et validation des scénarios (lab/sim/scenarios/*.json).
//
// Format :
//   { "id": "lancement-pret", "label": "…", "description": "…",
//     "extends": "aujourdhui",            // facultatif : hérite des paramètres d'un autre scénario
//     "comparer": true,                    // fait partie de lab:sim:compare
//     "ordre": 2,                          // ordre d'affichage
//     "params": { … },                     // seulement des clés connues de model/assumptions.mjs
//     "leviers": [ { "id": "…", "label": "…", "params": { … } } ] }   // variantes à un facteur
//
// Fusion : les objets « migrations », « forceIntention », « probaContactAdequat »,
// « reponseProprietaire », « retourHabitude » sont fusionnés clé par clé ; « annonces »
// et tout le reste sont REMPLACÉS (une liste d'annonces n'additionne pas celle du parent).
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PARAMS, defaultParams } from "./model/assumptions.mjs";

export const SCENARIO_DIR = join(dirname(fileURLToPath(import.meta.url)), "scenarios");
const MERGED = new Set(["migrations", "forceIntention", "probaContactAdequat", "reponseProprietaire", "retourHabitude"]);
const TOP_KEYS = new Set(["id", "label", "description", "extends", "comparer", "ordre", "params", "leviers", "_doc"]);
const MIGRATIONS = ["014", "015", "016", "017"];

export class ScenarioError extends Error {}

const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
function deepMerge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) && isObj(a[k]) ? deepMerge(a[k], v) : v;
  return out;
}

/** Applique des paramètres partiels sur une base (règles de fusion ci-dessus). */
export function applyParams(base, partial) {
  const out = JSON.parse(JSON.stringify(base));
  for (const [k, v] of Object.entries(partial ?? {})) {
    if (!(k in PARAMS)) throw new ScenarioError(`paramètre inconnu : « ${k} »`);
    out[k] = MERGED.has(k) && isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : JSON.parse(JSON.stringify(v));
  }
  return out;
}

/** Contrôle des valeurs résolues. Renvoie la liste des erreurs. */
export function validateParams(p) {
  const errs = [];
  const prob = (k, v) => {
    if (typeof v !== "number" || !(v >= 0 && v <= 1)) errs.push(`${k} doit être une probabilité entre 0 et 1`);
  };
  if (!Number.isInteger(p.jours) || p.jours < 1) errs.push("jours doit être un entier ≥ 1");
  if (!["bloquante", "non_bloquante"].includes(p.confirmationEmail)) errs.push("confirmationEmail : « bloquante » ou « non_bloquante »");
  if (!isObj(p.annonces)) errs.push("annonces doit être un objet { canton: { vente: n, location: n } }");
  else
    for (const [c, byTx] of Object.entries(p.annonces)) {
      if (!/^[A-Z]{2}$/.test(c)) errs.push(`annonces : canton invalide « ${c} »`);
      for (const [tx, n] of Object.entries(byTx ?? {})) {
        if (!["vente", "location"].includes(tx)) errs.push(`annonces.${c} : type invalide « ${tx} »`);
        if (!Number.isInteger(n) || n < 0) errs.push(`annonces.${c}.${tx} doit être un entier ≥ 0`);
      }
    }
  for (const m of Object.keys(p.migrations ?? {})) if (!MIGRATIONS.includes(m)) errs.push(`migration inconnue « ${m} »`);
  for (const m of MIGRATIONS) if (typeof p.migrations?.[m] !== "boolean") errs.push(`migrations.${m} doit valoir true ou false`);
  if (!Number.isInteger(p.ambassadeurs) || p.ambassadeurs < 0) errs.push("ambassadeurs doit être un entier ≥ 0");
  if (typeof p.nouvellesAnnoncesParJour !== "number" || p.nouvellesAnnoncesParJour < 0) errs.push("nouvellesAnnoncesParJour doit être ≥ 0");
  if (p.regionsNouvellesAnnonces !== "toutes" && !(Array.isArray(p.regionsNouvellesAnnonces) && p.regionsNouvellesAnnonces.length)) errs.push("regionsNouvellesAnnonces : « toutes » ou liste de cantons");
  if (p.plafondEmailsParHeure !== null && !(Number.isInteger(p.plafondEmailsParHeure) && p.plafondEmailsParHeure >= 0)) errs.push("plafondEmailsParHeure : null ou entier ≥ 0");
  for (const k of ["probaPartage", "tauxClic", "pertinenceRecommandation", "attractionAnnonce", "tauxAdequation", "rechercheHorsCanton", "probaContactInadequat", "ouvertureFicheInadequate", "probaPrevenezMoi", "probaAlerteAvecResultats", "probaFavori", "reussiteFormulaireInscription", "probaConfirmation", "repriseApresConfirmation", "repriseSansConfirmation", "reussitePublication", "probaOuvertureAlerte", "sortieApresDecouverte", "retourApresFrustration", "explorationLibre"]) prob(k, p[k]);
  for (const k of ["partagesParApporteur", "partagesParAmbassadeur", "porteeParPartage", "delaiConfirmationHeures", "frustrationRechercheVide", "lissageRole", "lissageGraphe"]) if (typeof p[k] !== "number" || p[k] < 0) errs.push(`${k} doit être un nombre ≥ 0`);
  for (const k of ["inscriptionPossible", "mimiqueNiveau1", "retours", "reseau"]) if (typeof p[k] !== "boolean") errs.push(`${k} doit valoir true ou false`);
  return errs;
}

/** Lit les fichiers bruts du dossier. */
export function readScenarioFiles(dir = SCENARIO_DIR) {
  if (!existsSync(dir)) throw new ScenarioError(`dossier de scénarios introuvable : ${dir}`);
  const raw = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    let data;
    try {
      data = JSON.parse(readFileSync(join(dir, f), "utf8"));
    } catch (e) {
      throw new ScenarioError(`${f} : JSON invalide (${e.message})`);
    }
    if (!data.id || typeof data.id !== "string") throw new ScenarioError(`${f} : « id » manquant`);
    if (`${data.id}.json` !== f) throw new ScenarioError(`${f} : l'id « ${data.id} » doit correspondre au nom du fichier`);
    for (const k of Object.keys(data)) if (!TOP_KEYS.has(k)) throw new ScenarioError(`${f} : clé inconnue « ${k} »`);
    raw[data.id] = data;
  }
  return raw;
}

/** Résout un scénario (héritage + défauts) et le valide. */
export function resolveScenario(id, raw, seen = []) {
  const s = raw[id];
  if (!s) throw new ScenarioError(`scénario inconnu : « ${id} » (disponibles : ${Object.keys(raw).join(", ")})`);
  if (seen.includes(id)) throw new ScenarioError(`héritage circulaire : ${[...seen, id].join(" → ")}`);
  const base = s.extends ? resolveScenario(s.extends, raw, [...seen, id]).params : defaultParams();
  const params = applyParams(base, s.params);
  const errs = validateParams(params);
  if (errs.length) throw new ScenarioError(`${id} : ${errs.join(" ; ")}`);
  const overridden = s.extends ? [...new Set([...resolveScenario(s.extends, raw, [...seen, id]).overridden, ...Object.keys(s.params ?? {})])] : Object.keys(s.params ?? {});
  const leviers = (s.leviers ?? []).map((l) => {
    if (!l.id || !l.label || !isObj(l.params)) throw new ScenarioError(`${id} : levier invalide (id, label, params)`);
    const lp = applyParams(params, l.params);
    const le = validateParams(lp);
    if (le.length) throw new ScenarioError(`${id} / levier ${l.id} : ${le.join(" ; ")}`);
    return { id: l.id, label: l.label, change: l.params, params: lp };
  });
  return { id, label: s.label ?? id, description: s.description ?? "", comparer: !!s.comparer, ordre: s.ordre ?? 99, extends: s.extends ?? null, params, overridden, leviers };
}

export function loadScenarios(dir = SCENARIO_DIR) {
  const raw = readScenarioFiles(dir);
  return Object.keys(raw)
    .map((id) => resolveScenario(id, raw))
    .sort((a, b) => a.ordre - b.ordre || (a.id < b.id ? -1 : 1));
}
