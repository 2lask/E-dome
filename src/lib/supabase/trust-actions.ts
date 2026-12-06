"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "./server";
import { createAdminClient } from "./admin";
import { isAdminUser } from "./admin-guard";
import { allowAction } from "../action-rate-limit";
import { VISITOR_COOKIE } from "../tracking";
import {
  REPORT_RATE_LIMIT, REPORT_STATUSES, REPORT_WINDOW_MS, isRateLimited, validateReport,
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
}

export interface TrustConsole {
  allowed: boolean;
  /** Migration 014 appliquée. */
  ready: boolean;
  reports: AdminReport[];
  properties: ReviewProperty[];
}

export async function loadTrustConsole(): Promise<TrustConsole> {
  const ctx = await adminOrNull();
  if (!ctx) return { allowed: false, ready: false, reports: [], properties: [] };
  const { admin } = ctx;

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
          details: r.details ?? "", contactEmail: r.contact_email, fromMember: !!r.reporter_id, status: r.status,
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
      verifiedAt: p.verified_at ?? null, openReports: open.get(p.id) ?? 0,
    };
  });

  return { allowed: true, ready, reports, properties };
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
