/* ── LA PART DU RÉSEAU — moteur pur (client-safe, testé) ─────────────────────

   Chaque mois, 20 % du revenu d'E-Dome (sa part sur les commissions réglées)
   forment une cagnotte, versée aux membres du classement selon une table
   fixe : le 1er reçoit le plus. Personne ne détient d'action ; chacun touche
   ce qu'il toucherait s'il possédait une part d'E-Dome qui dépend de son rang.
   Étude complète, choix et limites : docs/PROPRIETE-COMMUNAUTAIRE.md (V3).

   Tout ce qui décide d'un montant vit ICI, sans accès à la base :
   - la table de répartition (les paliers du fondateur, lissés sans saut) ;
   - le score (1 point = 1 CHF de revenu réel pour E-Dome) ;
   - l'ouverture progressive des places ;
   - le plafond anti-triche : les deux parties d'une affaire ne peuvent pas
     toucher, ensemble, plus que ce qu'elle a rapporté à E-Dome ; le surplus
     descend aux rangs suivants (tests/data/part-reseau-fraude.test.ts) ;
   - l'arrondi suisse à 5 centimes, le reste est reporté au mois suivant.

   Aucun versement n'est effectué par ce code : le programme démarre quand le
   règlement est validé (avocat, fiduciaire). */

/** Part du revenu d'E-Dome versée au classement. */
export const POOL_RATE = 0.2;
/** Classement maximal. */
export const MAX_RANKS = 1000;
/** Montant minimal d'un versement : en dessous, il s'ajoute au solde. */
export const MIN_PAYOUT_CHF = 20;

/** Les paliers voulus par le fondateur, en part de la cagnotte. */
export const TIERS = [
  { from: 1, to: 1, share: 0.25, label: "1re place" },
  { from: 2, to: 2, share: 0.1, label: "2e place" },
  { from: 3, to: 3, share: 0.05, label: "3e place" },
  { from: 4, to: 10, share: 0.15, label: "Top 10" },
  { from: 11, to: 100, share: 0.2, label: "Top 100" },
  { from: 101, to: 1000, share: 0.25, label: "Top 1000" },
] as const;

/* ── 1. La table : paliers exacts, sans saut ──────────────────────────────────
   Les trois premières places sont fixes. Dans chaque palier suivant, la part
   suit une loi de puissance qui part juste sous la dernière place du palier
   précédent : part(r) = fin_précédente × (r / (r0 − 1))^(−a). L'exposant `a`
   est trouvé par dichotomie pour que le total du palier soit EXACT. Résultat :
   chaque place gagnée rapporte quelque chose, aucune frontière artificielle. */

function buildShares(): number[] {
  const s: number[] = [0.25, 0.1, 0.05];
  for (const t of TIERS.slice(3)) {
    const prev = s[s.length - 1];
    const total = (a: number) => {
      let sum = 0;
      for (let r = t.from; r <= t.to; r++) sum += prev * Math.pow(r / (t.from - 1), -a);
      return sum;
    };
    let lo = -3;
    let hi = 8;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (total(mid) > t.share) lo = mid;
      else hi = mid;
    }
    const a = (lo + hi) / 2;
    for (let r = t.from; r <= t.to; r++) s.push(prev * Math.pow(r / (t.from - 1), -a));
  }
  return s;
}

/** Part de la cagnotte de chaque rang (index 0 = 1er), somme = 1. */
export const RANK_SHARES: readonly number[] = buildShares();

/** Le palier d'un rang (1-indexé). */
export function tierOf(rank: number) {
  return TIERS.find((t) => rank >= t.from && rank <= t.to) ?? null;
}

/* ── 2. Places ouvertes ───────────────────────────────────────────────────────
   Verser 0,18 CHF au 1000e n'a pas de sens : les places s'ouvrent avec la
   cagnotte. La part des places fermées (ou vides) est répartie entre les
   places occupées, proportionnellement à leur part. */
export function openPlaces(poolChf: number): number {
  if (poolChf < 5000) return 100;
  if (poolChf < 20000) return 250;
  return MAX_RANKS;
}

/* ── 3. Le score ──────────────────────────────────────────────────────────────
   1 point = 1 CHF de revenu réel pour E-Dome, à partir des règlements
   CONFIRMÉS (le vendeur a payé, l'apporteur a confirmé). L'apporteur reçoit
   100 % des points de la part E-Dome, le vendeur 50 % ; une vente conclue
   ajoute un bonus, jamais supérieur aux points de l'affaire elle-même : une
   vente fictive à 50 CHF n'achète pas la tête du classement. Trois mois comptent, pondérés 50/30/20 : un bon mois pèse,
   un coup isolé ne suffit pas. */

export const POINTS = {
  apporteurPerChf: 1,
  vendeurPerChf: 0.5,
  venteBonusApporteur: 200,
  venteBonusVendeur: 100,
} as const;
/* Le plafond se PARTAGE, comme les points (2 pour 1). Compté en entier pour
   chacun, deux complices payaient 100 CHF à E-Dome et pouvaient en reprendre
   200 à la cagnotte. */
export const CAP_SPLIT = { apporteur: 2 / 3, vendeur: 1 / 3 } as const;
/** Poids du mois en cours, du précédent, de celui d'avant. */
export const MONTH_WEIGHTS = [0.5, 0.3, 0.2] as const;

export interface ScoreSettlement {
  /** Identifiant du règlement (pour ne compter que les factures payées). */
  id?: string;
  payerId: string; // le vendeur
  payeeId: string; // l'apporteur
  feeChf: number; // la part d'E-Dome
  sourceKind: string; // 'introduction' | 'answer' | 'vente'
  /** ISO. Facturation active : la date où la facture E-Dome a été payée. */
  confirmedAt: string;
}

export interface MemberScore {
  userId: string;
  points: number;
  /** Sa part du revenu E-Dome généré sur 12 mois (base du plafond). */
  ownFees12m: number;
  /** Revenu E-Dome généré dans le mois en cours. */
  feesThisMonth: number;
}

/* ── Mois civils, heure de Zurich ─────────────────────────────────────────── */

const ZURICH = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Zurich", timeZoneName: "shortOffset" });

/** Décalage de Zurich (minutes) à un instant donné : +60 l'hiver, +120 l'été. */
function zurichOffsetMin(at: Date): number {
  const part = ZURICH.formatToParts(at).find((p) => p.type === "timeZoneName")?.value;
  const m = part?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return 60;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** Clé du mois à Zurich : « 2026-12 ». */
export function monthKey(at: Date): string {
  const d = new Date(at.getTime() + zurichOffsetMin(at) * 60000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Clé du mois en cours à Zurich. */
export function currentMonthKey(): string {
  return monthKey(new Date(Date.now()));
}

/** Décale une clé de mois : shiftMonth("2026-01", -1) → "2025-12". */
export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/** Instant (UTC) où commence le mois `key` à Zurich. */
export function monthStart(key: string): Date {
  const [y, m] = key.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
  // Minuit à Zurich = minuit UTC moins le décalage du moment.
  return new Date(guess.getTime() - zurichOffsetMin(guess) * 60000);
}

/** Libellé français : « décembre 2026 ». */
export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const names = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  return `${names[m - 1]} ${y}`;
}

/** Scores du mois `key` (classement de ce mois-là). */
export function computeScores(settlements: ScoreSettlement[], key: string): MemberScore[] {
  const months = MONTH_WEIGHTS.map((_, i) => shiftMonth(key, -i));
  const capStart = shiftMonth(key, -11);
  const map = new Map<string, MemberScore>();
  const get = (id: string) => {
    let m = map.get(id);
    if (!m) map.set(id, (m = { userId: id, points: 0, ownFees12m: 0, feesThisMonth: 0 }));
    return m;
  };
  for (const s of settlements) {
    const fee = Math.max(0, Number(s.feeChf) || 0);
    const mk = monthKey(new Date(s.confirmedAt));
    if (mk > key || mk < capStart) continue;
    const isSale = s.sourceKind === "vente";
    const parties: Array<[string, number, number, number]> = [
      [s.payeeId, POINTS.apporteurPerChf, isSale ? POINTS.venteBonusApporteur : 0, CAP_SPLIT.apporteur],
      [s.payerId, POINTS.vendeurPerChf, isSale ? POINTS.venteBonusVendeur : 0, CAP_SPLIT.vendeur],
    ];
    // Un même compte des deux côtés (auto-apport) ne marque aucun point.
    if (s.payeeId === s.payerId) continue;
    for (const [id, perChf, bonus, capShare] of parties) {
      const m = get(id);
      m.ownFees12m += fee * capShare;
      if (mk === key) m.feesThisMonth += fee;
      const w = months.indexOf(mk);
      if (w >= 0) m.points += MONTH_WEIGHTS[w] * (fee * perChf + Math.min(bonus, fee * perChf));
    }
  }
  return [...map.values()].map((m) => ({ ...m, points: round2(m.points), ownFees12m: round2(m.ownFees12m), feesThisMonth: round2(m.feesThisMonth) }));
}

/** Revenu E-Dome du mois `key` (somme des parts sur les règlements confirmés). */
export function revenueOfMonth(settlements: ScoreSettlement[], key: string): number {
  let t = 0;
  for (const s of settlements) if (monthKey(new Date(s.confirmedAt)) === key) t += Math.max(0, Number(s.feeChf) || 0);
  return round2(t);
}

/* ── 4. La répartition ───────────────────────────────────────────────────── */

export interface Allocation {
  userId: string;
  rank: number;
  points: number;
  /** Part de la cagnotte (0–1) après ex aequo, places et plafond. */
  share: number;
  amountChf: number;
  /** Le plafond anti-triche a limité ce montant. */
  capped: boolean;
}

export interface Distribution {
  poolChf: number;
  places: number;
  allocations: Allocation[];
  /** Ce qui n'a pas pu être versé (plafonds, arrondis) : ajouté au mois suivant. */
  carryOverChf: number;
}

/**
 * Répartit `poolChf` entre les membres classés.
 * - Classement par points décroissants ; les ex aequo se partagent la moyenne
 *   des parts de leurs places.
 * - Seuls les membres avec des points > 0 sont classés.
 * - `paidLast11m` (facultatif) : déjà touché sur les 11 mois précédents, pour
 *   le plafond glissant sur 12 mois.
 */
export function distribute(
  poolChf: number,
  scores: MemberScore[],
  paidLast11m: Record<string, number> = {},
): Distribution {
  const pool = Math.max(0, poolChf);
  const ranked = scores.filter((s) => s.points > 0).sort((a, b) => b.points - a.points || a.userId.localeCompare(b.userId));
  const places = Math.min(openPlaces(pool), ranked.length, MAX_RANKS);
  const inPlaces = ranked.slice(0, places);

  // Rangs avec ex aequo (même nombre de points → même rang, part moyenne).
  const raw: number[] = new Array(inPlaces.length).fill(0);
  const rankOf: number[] = new Array(inPlaces.length).fill(0);
  for (let i = 0; i < inPlaces.length; ) {
    let j = i;
    while (j + 1 < inPlaces.length && inPlaces[j + 1].points === inPlaces[i].points) j++;
    let sum = 0;
    for (let k = i; k <= j; k++) sum += RANK_SHARES[k];
    for (let k = i; k <= j; k++) {
      raw[k] = sum / (j - i + 1);
      rankOf[k] = i + 1;
    }
    i = j + 1;
  }
  const rawTotal = raw.reduce((t, x) => t + x, 0);
  const weight = raw.map((x) => (rawTotal > 0 ? x / rawTotal : 0));

  // Plafond : jamais plus que ce que son activité a rapporté (12 mois glissants).
  const cap = inPlaces.map((s) => Math.max(0, s.ownFees12m - (paidLast11m[s.userId] ?? 0)));
  const amount = weight.map((w) => w * pool);
  const capped = new Array(inPlaces.length).fill(false);
  for (let guard = 0; guard < 50; guard++) {
    let surplus = 0;
    for (let k = 0; k < amount.length; k++) {
      if (amount[k] > cap[k] + 1e-9) {
        surplus += amount[k] - cap[k];
        amount[k] = cap[k];
        capped[k] = true;
      }
    }
    if (surplus < 1e-9) break;
    const free = weight.reduce((t, w, k) => (capped[k] ? t : t + w), 0);
    if (free <= 0) break; // tout le monde est plafonné : le reste est reporté
    for (let k = 0; k < amount.length; k++) if (!capped[k]) amount[k] += (surplus * weight[k]) / free;
  }

  // Arrondi suisse à 5 centimes, vers le bas : on ne verse jamais plus que la cagnotte.
  const rounded = amount.map((a) => Math.floor(a * 20 + 1e-9) / 20);
  const paid = rounded.reduce((t, a) => t + a, 0);
  const allocations: Allocation[] = inPlaces.map((s, k) => ({
    userId: s.userId,
    rank: rankOf[k],
    points: s.points,
    share: pool > 0 ? rounded[k] / pool : weight[k],
    amountChf: rounded[k],
    capped: capped[k],
  }));
  return { poolChf: round2(pool), places, allocations, carryOverChf: round2(Math.max(0, pool - paid)) };
}

/* ── 5. Le côté « jeu » : ce qu'il faut pour monter ──────────────────────── */

export interface NextStep {
  /** Rang visé (celui juste au-dessus). */
  targetRank: number;
  /** Points manquants pour le dépasser (arrondi au point supérieur). */
  pointsNeeded: number;
  /** Ce que la place visée rapporte ce mois, à cagnotte égale. */
  amountAtTarget: number;
}

/** Que faut-il pour gagner une place ? `null` si 1er ou non classé. */
export function nextStep(dist: Distribution, userId: string): NextStep | null {
  const me = dist.allocations.find((a) => a.userId === userId);
  if (!me || me.rank === 1) return null;
  const above = [...dist.allocations].reverse().find((a) => a.points > me.points);
  if (!above) return null;
  return {
    targetRank: above.rank,
    pointsNeeded: Math.max(1, Math.ceil(above.points - me.points + 0.01)),
    amountAtTarget: above.amountChf,
  };
}

/** Points à gagner pour entrer au classement payé quand on n'y est pas. */
export function pointsToEnter(dist: Distribution): number {
  const last = dist.allocations[dist.allocations.length - 1];
  return last && dist.allocations.length >= openPlaces(dist.poolChf) ? Math.ceil(last.points + 0.01) : 1;
}

/** Montant indicatif d'un rang pour une cagnotte donnée, places pleines (simulateur). */
export function amountForRank(poolChf: number, rank: number): number {
  const places = Math.min(openPlaces(poolChf), MAX_RANKS);
  if (rank < 1 || rank > places) return 0;
  let total = 0;
  for (let i = 0; i < places; i++) total += RANK_SHARES[i];
  return Math.floor(((RANK_SHARES[rank - 1] / total) * poolChf) * 20) / 20;
}

/** Nom affiché : « Léa M. » — jamais le nom complet. */
export function publicName(first: string | null | undefined, last: string | null | undefined): string {
  const f = (first ?? "").trim();
  const l = (last ?? "").trim();
  if (!f && !l) return "Membre";
  return l ? `${f || "Membre"} ${l[0].toUpperCase()}.` : f;
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/* ── 6. Ce qu'un humain doit regarder avant de verser ────────────────────────
   Le plafond rend la triche inutile ; il ne la rend pas invisible. Ces signaux
   ne décident rien et n'excluent personne : ils disent où regarder. */

export interface FraudSignal {
  kind: "coordonnees" | "croisees" | "partenaire-unique";
  members: string[];
  detail: string;
}

/** `coords` : par membre, ses coordonnées de versement (IBAN, TWINT) normalisées. */
export function fraudSignals(settlements: ScoreSettlement[], key: string, coords: Record<string, string[]> = {}): FraudSignal[] {
  const since = shiftMonth(key, -11);
  const list = settlements.filter((s) => {
    const m = monthKey(new Date(s.confirmedAt));
    return s.payerId !== s.payeeId && m >= since && m <= key;
  });
  const out: FraudSignal[] = [];

  const owners = new Map<string, Set<string>>();
  for (const [id, values] of Object.entries(coords)) for (const v of values) if (v) owners.set(v, (owners.get(v) ?? new Set()).add(id));
  const groups = new Set<string>();
  for (const ids of owners.values()) if (ids.size > 1) groups.add([...ids].sort().join(" "));
  for (const g of groups) out.push({ kind: "coordonnees", members: g.split(" "), detail: "Même IBAN ou même numéro TWINT sur plusieurs comptes." });

  const directed = new Set(list.map((s) => `${s.payerId} ${s.payeeId}`));
  const seen = new Set<string>();
  for (const d of directed) {
    const [a, b] = d.split(" ");
    const pair = [a, b].sort().join(" ");
    if (directed.has(`${b} ${a}`) && !seen.has(pair)) {
      seen.add(pair);
      out.push({ kind: "croisees", members: [a, b].sort(), detail: "Chacun a payé une commission à l'autre." });
    }
  }

  const deals = new Map<string, string[]>();
  for (const s of list) deals.set(s.payeeId, [...(deals.get(s.payeeId) ?? []), s.payerId]);
  for (const [payee, payers] of deals) {
    if (payers.length >= 3 && new Set(payers).size === 1) {
      out.push({ kind: "partenaire-unique", members: [payee, payers[0]], detail: `${payers.length} commissions, toutes payées par la même personne.` });
    }
  }
  return out;
}
