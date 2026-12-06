import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "./admin";
import { fetchAll } from "./fetch-all";
import {
  POOL_RATE, computeScores, distribute, fraudSignals, monthKey, monthLabel, monthStart, publicName, revenueOfMonth, shiftMonth,
  type Distribution, type FraudSignal, type MemberScore, type ScoreSettlement,
} from "@/lib/part-reseau";

/* ── LA PART DU RÉSEAU — lecture des vraies données (serveur) ────────────────

   Le classement agrège les règlements de TOUS les membres : il est donc lu
   avec la clé de service, côté serveur, et n'expose que des agrégats (rang,
   points, montant estimé) et un nom court « Léa M. » — jamais un e-mail, un
   montant de commission individuel ou une contrepartie.

   Dégradation : sans Supabase (démo) ou sans la migration 008, `ready` est
   faux et la page explique le programme sans chiffres inventés. Sans la
   migration 018 : pas d'historique ni de report, le direct fonctionne. */

const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];

export interface BoardEntry {
  userId: string;
  rank: number;
  name: string;
  points: number;
  amountChf: number;
  capped: boolean;
}

export interface Board {
  ready: boolean;
  month: string;
  monthLabel: string;
  revenueChf: number;
  carryInChf: number;
  poolChf: number;
  places: number;
  ranked: number;
  entries: BoardEntry[];
  dist: Distribution;
  closesAt: string;
  computedAt: string;
  /** Historique (migration 018) : mois clôturés, du plus récent au plus ancien. */
  history: Array<{ month: string; label: string; poolChf: number; ranked: number; myAmountChf: number | null; status: string }>;
  historyReady: boolean;
  /** Revenu réellement encaissé (factures payées) plutôt qu'estimé. */
  collected: boolean;
}

const EMPTY_DIST: Distribution = { poolChf: 0, places: 0, allocations: [], carryOverChf: 0 };

async function loadSettlements(admin: NonNullable<ReturnType<typeof createAdminClient>>, since: Date) {
  const { data, error } = await fetchAll((from, to) => admin
    .from("settlements")
    .select("id, payer_id, payee_id, fee_chf, source_kind, confirmed_at, created_at")
    .eq("status", "confirmed")
    .gte("confirmed_at", since.toISOString())
    .order("id")
    .range(from, to));
  if (error) return { ok: false as const, missing: MISSING.includes(error.code ?? "") };
  const list: ScoreSettlement[] = (data ?? []).map((r) => ({
    id: r.id as string,
    payerId: r.payer_id as string,
    payeeId: r.payee_id as string,
    feeChf: Number(r.fee_chf) || 0,
    sourceKind: (r.source_kind as string) ?? "introduction",
    confirmedAt: (r.confirmed_at as string | null) ?? (r.created_at as string),
  }));
  return { ok: true as const, list: list.filter((s) => new Date(s.confirmedAt) >= since) };
}

/** Le report entrant d'un mois et le déjà-touché sur les 11 mois précédents. */
async function loadCarry(admin: NonNullable<ReturnType<typeof createAdminClient>>, key: string) {
  const prev = await admin.from("pool_periods").select("carry_over_chf").eq("month", shiftMonth(key, -1)).maybeSingle();
  if (prev.error) return { ready: false, carryIn: 0, paid: {} as Record<string, number> };
  const { data, error } = await fetchAll((from, to) => admin
    .from("pool_payouts")
    .select("user_id, amount_chf, status")
    .gte("month", shiftMonth(key, -11))
    .lt("month", key)
    .neq("status", "annule")
    .order("id")
    .range(from, to));
  // Sans le déjà-touché, le plafond serait faux : on refuse de calculer.
  if (error) throw new Error("Part du réseau : montants déjà attribués illisibles.");
  const paid: Record<string, number> = {};
  for (const r of data ?? []) paid[r.user_id as string] = (paid[r.user_id as string] ?? 0) + (Number(r.amount_chf) || 0);
  return { ready: true, carryIn: Number(prev.data?.carry_over_chf) || 0, paid };
}

/**
 * Revenu ENCAISSÉ du mois : les factures E-Dome payées (migration 019), dès
 * que la facturation est active (coordonnées EDOME_PAYOUT_IBAN… présentes).
 * Sinon `null` : on retombe sur l'estimation (parts E-Dome des règlements
 * confirmés), et la page le dit.
 */
async function paidRevenue(admin: NonNullable<ReturnType<typeof createAdminClient>>, key: string): Promise<number | null> {
  const e = process.env;
  if (!e.EDOME_PAYOUT_IBAN || !e.EDOME_PAYOUT_HOLDER || !e.EDOME_BILLING_POSTCODE || !e.EDOME_BILLING_TOWN) return null;
  const { data, error } = await fetchAll((from, to) => admin
    .from("edome_invoices")
    .select("amount_chf")
    .eq("status", "payee")
    .gte("paid_at", monthStart(key).toISOString())
    .lt("paid_at", monthStart(shiftMonth(key, 1)).toISOString())
    .order("id")
    .range(from, to));
  if (error) return null;
  return Math.round((data ?? []).reduce((t, r) => t + (Number(r.amount_chf) || 0), 0) * 100) / 100;
}

/** Calcul complet d'un mois (direct ou clôture). */
export async function computeMonth(key: string): Promise<{
  ready: boolean; revenueChf: number; carryInChf: number; dist: Distribution; scores: MemberScore[]; historyReady: boolean;
  /** Vrai : revenu réellement encaissé (factures payées) ; faux : estimation. */
  collected: boolean;
  /** Les affaires qui comptent dans ce classement. */
  counted: ScoreSettlement[];
}> {
  const admin = createAdminClient();
  if (!admin) return { ready: false, revenueChf: 0, carryInChf: 0, dist: EMPTY_DIST, scores: [], historyReady: false, collected: false, counted: [] };
  const [res, carry, paid] = await Promise.all([
    /* 3 mois de marge : une facture se paie après la confirmation. */
    loadSettlements(admin, monthStart(shiftMonth(key, -14))), loadCarry(admin, key), paidRevenue(admin, key),
  ]);
  if (!res.ok) return { ready: false, revenueChf: 0, carryInChf: 0, dist: EMPTY_DIST, scores: [], historyReady: false, collected: false, counted: [] };
  const revenue = paid ?? revenueOfMonth(res.list, key);
  /* Facturation active : seuls les règlements dont la facture E-Dome est
     PAYÉE rapportent des points. Sinon, deux complices pourraient confirmer
     un règlement fictif sans jamais payer les 12 % et capter la cagnotte.
     Ils comptent au mois du PAIEMENT, comme le revenu : datés de leur
     confirmation, ceux payés après la clôture (30 jours d'échéance) auraient
     perdu leur meilleur mois. */
  let counted = res.list;
  if (paid !== null) {
    const { data: inv, error: invErr } = await fetchAll((from, to) => admin
      .from("edome_invoices").select("settlement_id, paid_at").eq("status", "payee").not("settlement_id", "is", null).order("id").range(from, to));
    if (invErr) throw new Error("Part du réseau : factures payées illisibles.");
    const paidAt = new Map((inv ?? []).map((r) => [r.settlement_id as string, r.paid_at as string | null]));
    counted = res.list.flatMap((s) => { const at = s.id && paidAt.get(s.id); return at ? [{ ...s, confirmedAt: at }] : []; });
  }
  const scores = computeScores(counted, key);
  const pool = Math.round((revenue * POOL_RATE + carry.carryIn) * 100) / 100;
  return { ready: true, revenueChf: revenue, carryInChf: carry.carryIn, dist: distribute(pool, scores, carry.paid), scores, historyReady: carry.ready, collected: paid !== null, counted };
}

/* Le mois en direct, partagé 15 secondes : l'accueil, Gagner et le classement
   le demandent à chaque visite, et chaque écran ouvert se rafraîchit seul.
   La clôture et la console appellent `computeMonth`, jamais cette copie. */
const LIVE_MS = 15_000;
let live: { key: string; at: number; value: ReturnType<typeof computeMonth> } | null = null;
function liveMonth(key: string) {
  if (live && live.key === key && Date.now() - live.at < LIVE_MS) return live.value;
  const entry = { key, at: Date.now(), value: computeMonth(key) };
  live = entry;
  const drop = () => { if (live === entry) live = null; };
  entry.value.then((m) => { if (!m.ready) drop(); }, drop);
  return entry.value;
}
/** Un règlement vient d'être confirmé, ou une facture pointée : on recompte. */
export function refreshLiveMonth(): void { live = null; }

/** Noms courts (« Léa M. ») pour une liste d'identifiants. */
export async function loadPublicNames(ids: string[]): Promise<Record<string, string>> {
  const admin = createAdminClient();
  if (!admin || ids.length === 0) return {};
  const { data } = await admin.from("profiles").select("id, first_name, last_name").in("id", ids.slice(0, 1000));
  const out: Record<string, string> = {};
  for (const p of data ?? []) out[p.id as string] = publicName(p.first_name as string, p.last_name as string);
  return out;
}

/**
 * Le tableau du mois en cours, en direct.
 * `showNames` : les noms courts ne sont montrés qu'aux membres connectés.
 * `viewerId` : pour l'historique personnel.
 */
export async function loadLiveBoard(opts: { viewerId: string | null; showNames: boolean; limit?: number }): Promise<Board> {
  const now = new Date();
  const key = monthKey(now);
  const m = await liveMonth(key);
  const limit = opts.limit ?? 100;
  const top = m.dist.allocations.slice(0, limit);
  const ids = new Set(top.map((a) => a.userId));
  if (opts.viewerId) ids.add(opts.viewerId);
  const names = opts.showNames ? await loadPublicNames([...ids]) : {};
  const entries: BoardEntry[] = top.map((a) => ({
    userId: a.userId,
    rank: a.rank,
    name: opts.showNames ? names[a.userId] ?? "Membre" : `Membre n° ${a.rank}`,
    points: a.points,
    amountChf: a.amountChf,
    capped: a.capped,
  }));

  let history: Board["history"] = [];
  if (m.historyReady) {
    const admin = createAdminClient()!;
    const { data: periods } = await admin
      .from("pool_periods")
      .select("month, pool_chf, ranked, status")
      .order("month", { ascending: false })
      .limit(12);
    const mine: Record<string, number> = {};
    if (opts.viewerId) {
      const { data } = await admin.from("pool_payouts").select("month, amount_chf").eq("user_id", opts.viewerId).limit(24);
      for (const r of data ?? []) mine[r.month as string] = Number(r.amount_chf) || 0;
    }
    history = (periods ?? []).map((p) => ({
      month: p.month as string,
      label: monthLabel(p.month as string),
      poolChf: Number(p.pool_chf) || 0,
      ranked: Number(p.ranked) || 0,
      myAmountChf: opts.viewerId ? mine[p.month as string] ?? null : null,
      status: p.status as string,
    }));
  }

  return {
    ready: m.ready,
    month: key,
    monthLabel: monthLabel(key),
    revenueChf: m.revenueChf,
    carryInChf: m.carryInChf,
    poolChf: m.dist.poolChf,
    places: m.dist.places,
    ranked: m.scores.filter((s) => s.points > 0).length,
    entries,
    dist: m.dist,
    closesAt: monthStart(shiftMonth(key, 1)).toISOString(),
    computedAt: now.toISOString(),
    history,
    historyReady: m.historyReady,
    collected: m.collected,
  };
}

/** Les signaux à contrôler avant un versement (équipe seulement). Les
    coordonnées sont comparées ici et ne sortent jamais de cette fonction. */
export async function loadFraudSignals(counted: ScoreSettlement[], key: string): Promise<FraudSignal[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const ids = [...new Set(counted.flatMap((s) => [s.payerId, s.payeeId]))];
  const coords: Record<string, string[]> = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await admin.from("payout_profiles").select("user_id, iban, twint_phone").in("user_id", ids.slice(i, i + 200));
    if (error) throw new Error("Part du réseau : coordonnées de versement illisibles.");
    for (const r of data ?? []) {
      coords[r.user_id as string] = [r.iban, r.twint_phone].map((v) => String(v ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase()).filter(Boolean);
    }
  }
  return fraudSignals(counted, key, coords);
}

/** Empreinte du classement figé (publiée, pour prouver qu'il n'a pas bougé). */
export function rankingHash(month: string, dist: Distribution): string {
  const canon = JSON.stringify({
    month,
    pool: dist.poolChf,
    rows: dist.allocations.map((a) => [a.userId, a.rank, a.points, a.amountChf, a.capped]),
  });
  return createHash("sha256").update(canon).digest("hex");
}

/**
 * Clôture d'un mois (cron, le 1er) : fige la cagnotte et les montants.
 * Idempotent : un mois déjà clôturé n'est jamais recalculé.
 */
export async function closeMonth(key: string): Promise<{ ok: boolean; raison: string; ranked?: number; poolChf?: number }> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, raison: "Clé de service absente." };
  const exists = await admin.from("pool_periods").select("month").eq("month", key).maybeSingle();
  if (exists.error) return { ok: true, raison: MISSING.includes(exists.error.code ?? "") ? "Migration 018 non appliquée." : "Lecture impossible." };
  if (exists.data) return { ok: true, raison: `Mois ${key} déjà clôturé.` };

  const m = await computeMonth(key);
  if (!m.ready) return { ok: true, raison: "Règlements indisponibles (migration 008)." };
  const hash = rankingHash(key, m.dist);
  const ins = await admin.from("pool_periods").insert({
    month: key,
    revenue_chf: m.revenueChf,
    carry_in_chf: m.carryInChf,
    pool_chf: m.dist.poolChf,
    places: m.dist.places,
    ranked: m.dist.allocations.length,
    carry_over_chf: m.dist.carryOverChf,
    ranking_hash: hash,
  });
  if (ins.error) return { ok: false, raison: "Écriture du mois impossible." };
  if (m.dist.allocations.length > 0) {
    const rows = m.dist.allocations.map((a) => ({
      month: key, user_id: a.userId, rank: a.rank, points: a.points, amount_chf: a.amountChf, capped: a.capped,
    }));
    const pay = await admin.from("pool_payouts").insert(rows);
    if (pay.error) {
      await admin.from("pool_periods").delete().eq("month", key);
      return { ok: false, raison: "Écriture des montants impossible : clôture annulée." };
    }
  }
  return { ok: true, raison: `Mois ${key} clôturé.`, ranked: m.dist.allocations.length, poolChf: m.dist.poolChf };
}

/** Résumé léger pour l'accueil et la page Gagner (sans noms). */
export async function loadPoolSummary(viewerId: string | null): Promise<{
  ready: boolean; monthLabel: string; poolChf: number; rank: number | null; amountChf: number | null; ranked: number;
}> {
  const key = monthKey(new Date());
  const m = await liveMonth(key);
  const me = viewerId ? m.dist.allocations.find((a) => a.userId === viewerId) ?? null : null;
  return {
    ready: m.ready,
    monthLabel: monthLabel(key),
    poolChf: m.dist.poolChf,
    rank: me?.rank ?? null,
    amountChf: me?.amountChf ?? null,
    ranked: m.dist.allocations.length,
  };
}
