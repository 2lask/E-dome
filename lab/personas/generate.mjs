// Générateur reproductible : même graine → même population (docs/LABO-IA.md §3.2).
// persona(i) = f(graine, i) ; chaque persona porte sa propre sous-graine.
import { createRng, hash32, hashJson, round2 } from "../core/rng.mjs";
import { CANTONS, PRENOMS, NOMS, METIERS, RECHERCHES, BUDGETS, fictivePhone, labEmail } from "./data-ch.mjs";
import { ROLES, ROLE_GOALS, AGE, HABITUDES, FRUSTRATIONS, ACCESSIBILITE, LANGUES, EXTREME_SHARE, EXTREMES, aisanceMean, mobileShare } from "./dimensions.mjs";

/** Quotas exacts par la méthode du plus fort reste. */
export function quotas(count, pairs) {
  const raw = pairs.map(([v, w]) => [v, w * count]);
  const out = raw.map(([v, x]) => [v, Math.floor(x)]);
  let left = count - out.reduce((s, [, n]) => s + n, 0);
  const order = raw.map(([, x], i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]][1]++;
  return out;
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const cohort = (age) => (age < 30 ? "jeune" : age < 62 ? "adulte" : "senior");

/** Un persona isolé (rôle imposé). Exporté pour le niveau 0 : visiteurs recommandés, ambassadeurs. */
export function makePersona(i, role, extreme, seed, campaign) {
  const pseed = hash32(`${seed}:persona:${i}`);
  const rng = createRng(pseed);
  const [am, asd] = AGE[role];
  const age = Math.round(Math.min(84, Math.max(18, rng.normal(am, asd))));
  const sexe = rng.chance(0.5) ? "f" : "m";
  const c = cohort(age);
  const canton = rng.weighted(CANTONS.map((k) => [k, k.weight]));
  let aisance = rng.betaMean(aisanceMean(age), 6);
  let patience = rng.betaMean(0.55, 5);
  let tolerance = rng.betaMean(0.5, 5);
  const mefiance = rng.betaMean(age > 55 ? 0.65 : 0.45, 5);
  const curiosite = rng.betaMean(role === "curieux" ? 0.75 : 0.45, 5);
  const litteratie = rng.betaMean(["vendeur", "bailleur", "apporteur"].includes(role) ? 0.65 : 0.4, 5);
  let device = rng.chance(mobileShare(age)) ? "mobile" : rng.chance(0.15) ? "tablette" : "bureau";
  let accessibilite = rng.weighted(ACCESSIBILITE);
  if (extreme === "patience_minimale") patience = round2(rng.float(0, 0.06));
  if (extreme === "aisance_minimale") aisance = round2(rng.float(0, 0.06));
  if (extreme === "clavier_seul") {
    accessibilite = "clavier_seul";
    device = "bureau";
  }
  const habitudes = rng.shuffle(HABITUDES).slice(0, rng.int(1, 2));
  if (aisance > 0.75 && !habitudes.includes("cherche_direct") && rng.chance(0.5)) habitudes[0] = "cherche_direct";
  const frustrations = rng.shuffle(FRUSTRATIONS).slice(0, rng.int(1, 3));
  const goals = ROLE_GOALS[role].slice(0, rng.chance(0.6) ? ROLE_GOALS[role].length : 1);
  const prenom = rng.pick(PRENOMS[sexe][c]);
  const nom = rng.pick(NOMS);
  const budget = BUDGETS[role] ? rng.pick(BUDGETS[role]) : null;
  return {
    id: `p-${String(i).padStart(4, "0")}`,
    index: i,
    seed: pseed,
    prenom,
    nom,
    age,
    sexe,
    canton: canton.code,
    localite: rng.pick(canton.localites),
    langue: rng.weighted(LANGUES),
    metier: rng.pick(METIERS[c]),
    role,
    goals,
    aisance: round2(clamp01(aisance)),
    patience: round2(clamp01(patience)),
    tolerance: round2(clamp01(tolerance)),
    mefiance: round2(clamp01(mefiance)),
    curiosite: round2(clamp01(curiosite)),
    litteratie: round2(clamp01(litteratie)),
    device,
    habitudes,
    frustrations,
    accessibilite,
    extreme: extreme ?? null,
    recherche: rng.pick(RECHERCHES[role]),
    budget,
    email: labEmail(campaign, i),
    telephone: fictivePhone(rng),
  };
}

/** Génère une population de `count` personas ; renvoie aussi son empreinte. */
export function generatePopulation({ seed = 42, count = 12, campaign = "c" } = {}) {
  const rng = createRng(hash32(`population:${seed}`));
  const roles = rng.shuffle(quotas(count, ROLES).flatMap(([r, n]) => Array(n).fill(r)));
  const nExtreme = count >= 10 ? Math.max(1, Math.round(count * EXTREME_SHARE)) : 0;
  const extremeIdx = new Set(rng.shuffle([...Array(count).keys()]).slice(0, nExtreme));
  const personas = roles.map((role, i) => makePersona(i, role, extremeIdx.has(i) ? EXTREMES[i % EXTREMES.length] : null, seed, campaign));
  // L'empreinte ignore le nom de campagne (qui ne sert qu'aux e-mails).
  const fingerprint = hashJson(personas.map(({ email, ...p }) => p));
  return { seed, count, personas, fingerprint };
}

/** Résumé d'une ligne (rapport, journal). */
export function describe(p) {
  return `${p.prenom} ${p.nom}, ${p.age} ans, ${p.localite} (${p.canton}) · ${p.role} · aisance ${p.aisance} · patience ${p.patience} · ${p.device}`;
}
