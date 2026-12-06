"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "./server";
import { createAdminClient } from "./admin";
import { isAdminUser } from "./admin-guard";
import { allowAction } from "../action-rate-limit";
import { notifyAddress, notifyUser } from "../email/notify";
import { openApportLeads, sendApporteurAlerts } from "./apporteur-alerts";
import { VISITOR_COOKIE } from "../tracking";
import {
  REPORT_RATE_LIMIT, REPORT_REASONS, REPORT_STATUSES, WITHDRAW_NOTE_MAX, REPORT_WINDOW_MS, isRateLimited, validateReport,
  type AlertKind, type AlertLeadSnapshot, type ReportInput, type ReportReason, type ReportStatus,
} from "../trust";

/* ── Actions serveur : SOCLE DE CONFIANCE (migration 014) ────────────────────
   · Signaler une annonce : visiteurs compris. Validation (schéma partagé), pot
     de miel, anti-spam de 5 signalements par heure et par EMPREINTE (hachage
     SHA-256 du compte, ou de l'identifiant aléatoire du navigateur : jamais
     l'adresse IP). Écriture par la clé de service : la table n'a aucune
     politique pour les membres.
   · Console de l'équipe (/admin/confiance) : signalements et badge
     « Vérifiée par E-Dome ». Adresse dans EDOME_ADMIN_EMAILS, vérifiée ici À
     CHAQUE appel, comme /admin/demenagement et /admin/traction.
   · Alertes de l'apporteur (bien retiré ou vendu) : lues sous sa session.
   Sans la migration 014 : « indisponible », sans plantage. */

type Ok<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const missing = (e: { code?: string } | null) =>
  !!e && ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"].includes(e.code ?? "");
const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const UNAVAILABLE = "Le signalement est indisponible pour le moment.";

/* Réponse gardée une minute : la fiche ne paie pas une requête par vue. */
let readyCache: { value: boolean; until: number } | null = null;

/** Les tables de la migration 014 existent-elles ? (lecture légère, clé de service) */
export async function trustReady(): Promise<boolean> {
  if (readyCache && Date.now() < readyCache.until) return readyCache.value;
  const admin = createAdminClient();
  if (!admin) return false;
  /* Lecture normale (pas HEAD) : une table absente renvoie bien une erreur. */
  const { error } = await admin.from("listing_reports").select("id").limit(1);
  readyCache = { value: !error, until: Date.now() + 60_000 };
  return !error;
}

/* ── Signaler une annonce ────────────────────────────────────────────────── */

export async function reportListing(input: Partial<Record<keyof ReportInput, string>>): Promise<Ok | { ok: false; error: string; unavailable: true }> {
  const v = validateReport(input);
  /* Robot (pot de miel rempli) : on répond comme si tout allait bien. */
  if (!v.ok) return v.bot ? { ok: true } : { ok: false, error: v.error };

  const admin = createAdminClient();
  if (!admin) return { ok: false, error: UNAVAILABLE, unavailable: true };

  /* Limite par empreinte d'IP, en plus de celle par visiteur ci-dessous : sans
     cookie, chaque appel passait pour un nouveau visiteur. */
  if (!(await allowAction("signalement", 10, 3600000))) return { ok: false, error: "Trop de signalements en peu de temps. Réessayez dans une heure." };

  /* Qui signale : le compte s'il y en a un, sinon l'identifiant aléatoire du
     navigateur (cookie ed_vid, créé ici s'il manque). Seule l'empreinte est
     comparée et stockée. */
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  let key: string;
  if (user) key = sha256(`edome-report:u:${user.id}`);
  else {
    const jar = await cookies();
    let vid = jar.get(VISITOR_COOKIE)?.value ?? "";
    if (!/^[0-9a-f-]{36}$/.test(vid)) {
      vid = crypto.randomUUID();
      jar.set(VISITOR_COOKIE, vid, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 365 * 86400, path: "/" });
    }
    key = sha256(`edome-report:v:${vid}`);
  }

  const { data: prop } = await admin.from("properties").select("id, host_id").eq("id", v.value.propertyId).maybeSingle();
  if (!prop) return { ok: false, error: "Cette annonce n'existe plus." };
  if (user && prop.host_id === user.id) return { ok: false, error: "C'est votre annonce : modifiez-la ou retirez-la depuis Mes biens." };

  const since = new Date(Date.now() - REPORT_WINDOW_MS).toISOString();
  const recent = await admin.from("listing_reports").select("created_at").eq("reporter_key", key).gte("created_at", since).limit(REPORT_RATE_LIMIT);
  if (recent.error) return missing(recent.error) ? { ok: false, error: UNAVAILABLE, unavailable: true } : { ok: false, error: "Signalement non envoyé. Réessayez." };
  if (isRateLimited(((recent.data ?? []) as { created_at: string }[]).map((r) => r.created_at), Date.now())) {
    return { ok: false, error: "Vous avez déjà envoyé plusieurs signalements. Réessayez dans une heure." };
  }

  const { error } = await admin.from("listing_reports").insert({
    property_id: v.value.propertyId,
    reporter_id: user?.id ?? null,
    reporter_key: key,
    reason: v.value.reason,
    details: v.value.details,
    contact_email: v.value.contactEmail,
  });
  if (error) {
    if (missing(error)) return { ok: false, error: UNAVAILABLE, unavailable: true };
    /* Le déclencheur anti-spam de la base a pu refuser (course entre deux envois). */
    return { ok: false, error: /limite/.test(error.message ?? "") ? "Vous avez déjà envoyé plusieurs signalements. Réessayez dans une heure." : "Signalement non envoyé. Réessayez." };
  }
  return { ok: true };
}

/* ── Console de l'équipe ─────────────────────────────────────────────────── */

async function adminOrNull() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !isAdminUser(user)) return null;
  const admin = createAdminClient();
  return admin ? { admin, userId: user.id } : null;
}

export interface AdminReport {
  id: string;
  propertyId: string;
  propertyTitle: string | null;
  propertyCity: string | null;
  reason: ReportReason;
  details: string;
  contactEmail: string | null;
  fromMember: boolean;
  withdrawal: Withdrawal | null;
  status: ReportStatus;
  createdAt: string;
  handledAt: string | null;
}

export interface ReviewProperty {
  id: string;
  title: string;
  city: string;
  price: number;
  transactionType: string;
  createdAt: string;
  hostName: string;
  verifiedAt: string | null;
  openReports: number;
  withdrawal: Withdrawal | null;
}

/** Annonce retirée du site par l'équipe (migration 023). */
export interface Withdrawal {
  reason: ReportReason;
  note: string;
  suspended: boolean;
  at: string;
}

export interface TrustConsole {
  allowed: boolean;
  /** Migration 014 appliquée. */
  ready: boolean;
  /** Migration 023 appliquée : une annonce peut être retirée. */
  canWithdraw: boolean;
  reports: AdminReport[];
  properties: ReviewProperty[];
}

const WITHDRAWAL_COLS = "property_id, reason, note, account_suspended, withdrawn_at";
function withdrawalMap(rows: unknown): Map<string, Withdrawal> {
  type W = { property_id: string; reason: ReportReason; note: string; account_suspended: boolean; withdrawn_at: string };
  return new Map(((rows ?? []) as W[]).map((w) => [w.property_id, { reason: w.reason, note: w.note, suspended: w.account_suspended, at: w.withdrawn_at }]));
}

export async function loadTrustConsole(): Promise<TrustConsole> {
  const ctx = await adminOrNull();
  if (!ctx) return { allowed: false, ready: false, canWithdraw: false, reports: [], properties: [] };
  const { admin } = ctx;

  const goneRes = await admin.from("listing_withdrawals").select(WITHDRAWAL_COLS).limit(1000);
  const gone = withdrawalMap(goneRes.data);

  const reportsRes = await admin
    .from("listing_reports")
    .select("id, property_id, reporter_id, reason, details, contact_email, status, created_at, handled_at, property:properties!property_id ( title, city )")
    .order("created_at", { ascending: false })
    .limit(200);
  const ready = !missing(reportsRes.error) && !reportsRes.error;

  type RR = {
    id: string; property_id: string; reporter_id: string | null; reason: ReportReason; details: string; contact_email: string | null;
    status: ReportStatus; created_at: string; handled_at: string | null; property: { title: string; city: string } | { title: string; city: string }[] | null;
  };
  const reports: AdminReport[] = ready
    ? ((reportsRes.data ?? []) as unknown as RR[]).map((r) => {
        const p = Array.isArray(r.property) ? r.property[0] : r.property;
        return {
          id: r.id, propertyId: r.property_id, propertyTitle: p?.title ?? null, propertyCity: p?.city ?? null, reason: r.reason,
          details: r.details ?? "", contactEmail: r.contact_email, fromMember: !!r.reporter_id, withdrawal: gone.get(r.property_id) ?? null, status: r.status,
          createdAt: r.created_at, handledAt: r.handled_at,
        };
      })
    : [];

  /* Les biens récents, pour la vérification manuelle (verified_at si 014). */
  const base = "id, title, city, price, transaction_type, created_at, host:profiles!host_id ( first_name, last_name )";
  const readProps = (cols: string) => admin.from("properties").select(cols).order("created_at", { ascending: false }).limit(60);
  let propsRes = await readProps(ready ? `${base}, verified_at` : base);
  if (propsRes.error && ready) propsRes = await readProps(base);
  type PR = {
    id: string; title: string; city: string; price: number; transaction_type: string; created_at: string; verified_at?: string | null;
    host: { first_name: string; last_name: string } | { first_name: string; last_name: string }[] | null;
  };
  const open = new Map<string, number>();
  for (const r of reports) if (r.status === "ouvert") open.set(r.propertyId, (open.get(r.propertyId) ?? 0) + 1);
  const properties: ReviewProperty[] = ((propsRes.data ?? []) as unknown as PR[]).map((p) => {
    const h = Array.isArray(p.host) ? p.host[0] : p.host;
    return {
      id: p.id, title: p.title, city: p.city, price: Number(p.price), transactionType: p.transaction_type, createdAt: p.created_at,
      hostName: h ? `${h.first_name} ${h.last_name}`.trim() || "Propriétaire" : "Propriétaire",
      verifiedAt: p.verified_at ?? null, openReports: open.get(p.id) ?? 0, withdrawal: gone.get(p.id) ?? null,
    };
  });

  return { allowed: true, ready, canWithdraw: !goneRes.error, reports, properties };
}

export async function setReportStatus(id: string, status: ReportStatus): Promise<Ok> {
  if (!isUuid(id) || !(REPORT_STATUSES as readonly string[]).includes(status)) return { ok: false, error: "Requête invalide." };
  const ctx = await adminOrNull();
  if (!ctx) return { ok: false, error: "Accès réservé." };
  const reopened = status === "ouvert";
  const { data, error } = await ctx.admin
    .from("listing_reports")
    .update({ status, handled_at: reopened ? null : new Date().toISOString(), handled_by: reopened ? null : ctx.userId })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: missing(error) ? "Migration 014 à appliquer." : "Non enregistré." };
  if (!data) return { ok: false, error: "Signalement introuvable." };
  revalidatePath("/admin/confiance");
  return { ok: true };
}

/** Pose (ou retire) le badge « Vérifiée par E-Dome ». Équipe seulement. */
export async function setPropertyVerified(id: string, verified: boolean): Promise<Ok> {
  if (!isUuid(id)) return { ok: false, error: "Requête invalide." };
  const ctx = await adminOrNull();
  if (!ctx) return { ok: false, error: "Accès réservé." };
  const { data, error } = await ctx.admin
    .from("properties")
    .update(verified ? { verified_at: new Date().toISOString(), verified_by: ctx.userId } : { verified_at: null, verified_by: null })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: missing(error) ? "Migration 014 à appliquer." : "Non enregistré." };
  if (!data) return { ok: false, error: "Annonce introuvable." };
  revalidatePath("/admin/confiance");
  revalidatePath(`/explorer/${id}`);
  return { ok: true };
}

/* ── Retirer une annonce (migration 023) ─────────────────────────────────────
   L'annonce disparaît pour tous, par la base (RLS), sauf pour son
   propriétaire. Réversible. En cas d'arnaque ou de fausse annonce, les
   personnes qui lui ont écrit sont prévenues : c'est elles qui risquent de
   payer. La suspension du compte passe par l'authentification (bannissement)
   et retire toutes ses annonces. */

const DANGEROUS: readonly ReportReason[] = ["arnaque", "fausse-annonce"];

export async function withdrawListing(input: { id: string; reason: string; note: string; suspend: boolean }): Promise<Ok> {
  const reason = input.reason as ReportReason;
  if (!isUuid(input.id) || !REPORT_REASONS.includes(reason)) return { ok: false, error: "Choisissez un motif." };
  const ctx = await adminOrNull();
  if (!ctx) return { ok: false, error: "Accès réservé." };
  const { admin } = ctx;
  const { data: prop } = await admin.from("properties").select("id, title, host_id").eq("id", input.id).maybeSingle();
  if (!prop) return { ok: false, error: "Annonce introuvable." };
  const hostId = prop.host_id as string;
  const suspend = input.suspend === true;

  if (suspend) {
    const { data: host } = await admin.auth.admin.getUserById(hostId);
    if (hostId === ctx.userId || isAdminUser(host?.user)) return { ok: false, error: "Un compte de l'équipe ne peut pas être suspendu." };
  }

  const targets = suspend
    ? (((await admin.from("properties").select("id, title").eq("host_id", hostId).limit(1000)).data ?? []) as { id: string; title: string }[])
    : [{ id: prop.id as string, title: prop.title as string }];
  const note = String(input.note ?? "").replace(/\r\n/g, "\n").trim().slice(0, WITHDRAW_NOTE_MAX);
  const row = (p: { id: string }) => ({ property_id: p.id, reason, note, account_suspended: suspend, withdrawn_by: ctx.userId });
  let { error } = await admin.from("listing_withdrawals").upsert(row({ id: input.id }), { onConflict: "property_id" });
  /* Ses autres annonces : celles déjà retirées pour une autre raison gardent
     leur décision (une réactivation du compte ne les remettra pas en ligne). */
  const others = targets.filter((p) => p.id !== input.id).map(row);
  if (!error && others.length) ({ error } = await admin.from("listing_withdrawals").upsert(others, { onConflict: "property_id", ignoreDuplicates: true }));
  if (error) return { ok: false, error: missing(error) ? "Migration 023 à appliquer." : "L'annonce n'a pas pu être retirée." };

  if (suspend) {
    const { error: ban } = await admin.auth.admin.updateUserById(hostId, { ban_duration: "87600h" });
    if (ban) return { ok: false, error: "Annonces retirées, mais le compte n'a pas pu être suspendu. Réessayez." };
  }

  const ids = targets.map((p) => p.id);
  await admin.from("listing_reports").update({ status: "traite", handled_at: new Date().toISOString(), handled_by: ctx.userId }).in("property_id", ids).eq("status", "ouvert");
  notifyUser(hostId, { kind: "annonce-retiree", propertyTitle: prop.title as string, reason, toBuyer: false });
  for (const p of targets) {
    try { await sendApporteurAlerts(await openApportLeads(p.id, hostId), p, "retire"); } catch { /* le retrait est fait */ }
  }
  if (DANGEROUS.includes(reason)) {
    const { data: asks } = await admin.from("inquiries").select("sender_id, sender_email, property_id").in("property_id", ids).limit(500);
    const titles = new Map(targets.map((p) => [p.id, p.title]));
    const seen = new Set<string>();
    for (const a of (asks ?? []) as { sender_id: string | null; sender_email: string | null; property_id: string }[]) {
      const who = a.sender_id ?? (a.sender_email ?? "").toLowerCase();
      if (!who || seen.has(who)) continue;
      seen.add(who);
      const notice = { kind: "annonce-retiree", propertyTitle: titles.get(a.property_id) ?? "", reason, toBuyer: true } as const;
      if (a.sender_id) notifyUser(a.sender_id, notice); else notifyAddress(a.sender_email, notice);
    }
  }
  revalidatePath("/admin/confiance");
  return { ok: true };
}

/** Remet l'annonce en ligne. Compte suspendu avec elle : il est réactivé, et
    toutes ses annonces retirées par cette suspension reviennent. */
export async function reinstateListing(id: string): Promise<Ok> {
  if (!isUuid(id)) return { ok: false, error: "Requête invalide." };
  const ctx = await adminOrNull();
  if (!ctx) return { ok: false, error: "Accès réservé." };
  const { admin } = ctx;
  const { data: w, error } = await admin.from("listing_withdrawals").select("account_suspended, property:properties!property_id ( host_id )").eq("property_id", id).maybeSingle();
  if (error || !w) return { ok: false, error: "Cette annonce n'est pas retirée." };
  let ids = [id];
  if (w.account_suspended) {
    const p = w.property as unknown as { host_id: string } | { host_id: string }[];
    const hostId = (Array.isArray(p) ? p[0] : p).host_id;
    const { error: ban } = await admin.auth.admin.updateUserById(hostId, { ban_duration: "none" });
    if (ban) return { ok: false, error: "Le compte n'a pas pu être réactivé. Réessayez." };
    const { data: all } = await admin.from("properties").select("id").eq("host_id", hostId).limit(1000);
    ids = ((all ?? []) as { id: string }[]).map((x) => x.id);
  }
  let q = admin.from("listing_withdrawals").delete().in("property_id", ids);
  if (w.account_suspended) q = q.eq("account_suspended", true);
  const { error: del } = await q;
  if (del) return { ok: false, error: "Non enregistré. Réessayez." };
  revalidatePath("/admin/confiance");
  return { ok: true };
}

/** Mes annonces retirées par l'équipe, avec le motif. {} sans la migration 023. */
export async function myWithdrawals(): Promise<Record<string, Withdrawal>> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return {};
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};
  const { data, error } = await admin
    .from("listing_withdrawals")
    .select(`${WITHDRAWAL_COLS}, property:properties!property_id!inner ( host_id )`)
    .eq("property.host_id", user.id)
    .limit(200);
  return error ? {} : Object.fromEntries(withdrawalMap(data));
}

/* ── Alertes de l'apporteur ──────────────────────────────────────────────── */

export interface ApporteurAlert {
  id: string;
  propertyId: string | null;
  propertyTitle: string;
  kind: AlertKind;
  leads: AlertLeadSnapshot[];
  createdAt: string;
  read: boolean;
}

/** Mes alertes des 90 derniers jours (RLS : les miennes). [] sans 014. */
export async function listMyApporteurAlerts(): Promise<ApporteurAlert[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("apporteur_alerts")
    .select("id, property_id, property_title, kind, leads, created_at, read_at")
    .eq("apporteur_id", user.id)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error || !data) return [];
  type AR = { id: string; property_id: string | null; property_title: string; kind: AlertKind; leads: unknown; created_at: string; read_at: string | null };
  return (data as AR[]).map((a) => ({
    id: a.id, propertyId: a.property_id, propertyTitle: a.property_title, kind: a.kind,
    leads: Array.isArray(a.leads) ? (a.leads as AlertLeadSnapshot[]) : [], createdAt: a.created_at, read: !!a.read_at,
  }));
}

export async function markMyApporteurAlertsRead(): Promise<Ok> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Service indisponible." };
  const { error } = await supabase.rpc("mark_my_apporteur_alerts_read");
  if (error) return { ok: false, error: "Non enregistré." };
  revalidatePath("/tableau-de-bord");
  return { ok: true };
}
