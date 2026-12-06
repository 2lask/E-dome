"use server";

import { z } from "zod";
import { createClient } from "./server";
import { notifyUser } from "../email/notify";
import { alreadyAlerted } from "./message-alerts";
import { coverOf } from "../my-property";
import { checkNewSlots, zurichLocalToIso, type SlotStatus, type VisitSlot } from "../visites";
import type { DemandeKind, DemandeStatus } from "../demandes";

/* ── Échanges dans une demande : fil de messages et créneaux (migration 016) ──
   Tout passe par la session de la personne : la RLS (`is_inquiry_party`)
   garantit que seuls le vendeur et l'acheteur connecté de la demande lisent
   et écrivent. L'apporteur n'y a jamais accès. Accepter et annuler un
   créneau passent par des fonctions de la base qui contrôlent qui fait quoi.
   Base sans 016 → `ready:false` : l'écran l'explique, rien ne plante. */

type Ok<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const NOT_READY = "Disponible après la mise à jour de la base (migration 016).";
const missing = (e: { code?: string } | null) =>
  !!e && ["42P01", "PGRST205", "42703", "PGRST200", "PGRST202", "42883"].includes(e.code ?? "");

export interface ThreadMessage { id: string; mine: boolean; body: string; createdAt: string; readAt: string | null }

export interface InquiryThread {
  /** Faux si la migration 016 n'est pas appliquée. */
  ready: boolean;
  me: string;
  role: "vendeur" | "acheteur";
  /** L'acheteur a un compte : sans compte, pas de fil (e-mail ou téléphone). */
  buyerHasAccount: boolean;
  messages: ThreadMessage[];
  slots: VisitSlot[];
}

async function me() {
  const supabase = await createClient();
  if (!supabase) return { supabase: null, user: null } as const;
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user } as const;
}

type Sb = NonNullable<Awaited<ReturnType<typeof createClient>>>;

/** La demande, lue sous la RLS : null si je n'en suis pas partie. */
async function inquiryOf(supabase: Sb, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const { data } = await supabase
    .from("inquiries")
    .select("id, seller_id, sender_id, status, property:properties!property_id ( title )")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const r = data as unknown as { id: string; seller_id: string; sender_id: string | null; status: DemandeStatus; property: { title: string } | { title: string }[] | null };
  const prop = Array.isArray(r.property) ? r.property[0] : r.property;
  return { ...r, title: prop?.title ?? "votre demande" };
}

type SlotRow = { id: string; starts_at: string; duration_min: number; status: SlotStatus; created_at: string };
const toSlot = (s: SlotRow): VisitSlot => ({ id: s.id, startsAt: s.starts_at, durationMin: s.duration_min, status: s.status, createdAt: s.created_at });

/* ── Lire le fil et les créneaux ────────────────────────────────────────── */

export async function getInquiryThread(inquiryId: string): Promise<Ok<{ thread: InquiryThread }>> {
  const { supabase, user } = await me();
  if (!supabase || !user) return { ok: false, error: "Reconnectez-vous." };
  const q = await inquiryOf(supabase, inquiryId);
  if (!q || (q.seller_id !== user.id && q.sender_id !== user.id)) return { ok: false, error: "Demande introuvable." };

  const base = { me: user.id, role: q.seller_id === user.id ? ("vendeur" as const) : ("acheteur" as const), buyerHasAccount: !!q.sender_id };
  if (!q.sender_id) return { ok: true, thread: { ...base, ready: true, messages: [], slots: [] } };

  const [m, s] = await Promise.all([
    supabase.from("inquiry_messages").select("id, sender_id, body, created_at, read_at").eq("inquiry_id", inquiryId).order("created_at", { ascending: true }).limit(500),
    supabase.from("visit_slots").select("id, starts_at, duration_min, status, created_at").eq("inquiry_id", inquiryId).order("starts_at", { ascending: true }).limit(50),
  ]);
  if (missing(m.error) || missing(s.error)) return { ok: true, thread: { ...base, ready: false, messages: [], slots: [] } };
  if (m.error || s.error) return { ok: false, error: "Échange indisponible. Réessayez." };

  type M = { id: string; sender_id: string; body: string; created_at: string; read_at: string | null };
  return {
    ok: true,
    thread: {
      ...base,
      ready: true,
      messages: ((m.data ?? []) as M[]).map((x) => ({ id: x.id, mine: x.sender_id === user.id, body: x.body, createdAt: x.created_at, readAt: x.read_at })),
      slots: ((s.data ?? []) as SlotRow[]).map(toSlot),
    },
  };
}

export async function markInquiryThreadRead(inquiryId: string): Promise<void> {
  const { supabase, user } = await me();
  if (!supabase || !user || !z.string().uuid().safeParse(inquiryId).success) return;
  await supabase.rpc("mark_inquiry_messages_read", { q: inquiryId });
}

/** Messages reçus non lus, par demande (pastilles des listes). Base sans 016 : vide. */
export async function unreadByInquiry(): Promise<Record<string, number>> {
  const { supabase, user } = await me();
  if (!supabase || !user) return {};
  const { data, error } = await supabase
    .from("inquiry_messages")
    .select("inquiry_id")
    .neq("sender_id", user.id)
    .is("read_at", null)
    .limit(2000);
  if (error) return {};
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as { inquiry_id: string }[]) out[r.inquiry_id] = (out[r.inquiry_id] ?? 0) + 1;
  return out;
}

/* ── Écrire ─────────────────────────────────────────────────────────────── */

export async function sendInquiryMessage(inquiryId: string, body: string): Promise<Ok<{ message: ThreadMessage }>> {
  const text = body.replace(/\r\n/g, "\n").trim();
  if (!text) return { ok: false, error: "Message vide." };
  if (text.length > 2000) return { ok: false, error: "2000 caractères au plus." };
  const { supabase, user } = await me();
  if (!supabase || !user) return { ok: false, error: "Reconnectez-vous." };
  const q = await inquiryOf(supabase, inquiryId);
  if (!q) return { ok: false, error: "Demande introuvable." };
  if (!q.sender_id) return { ok: false, error: "Cet acheteur n'a pas de compte : répondez-lui par e-mail ou téléphone." };

  const { data, error } = await supabase
    .from("inquiry_messages")
    .insert({ inquiry_id: inquiryId, sender_id: user.id, body: text })
    .select("id, body, created_at")
    .single();
  if (missing(error)) return { ok: false, error: NOT_READY };
  if (error || !data) return { ok: false, error: "Message non envoyé. Réessayez." };

  /* Écrire fait avancer le parcours côté vendeur : « Nouvelle » → « En cours ». */
  if (q.seller_id === user.id && q.status === "nouvelle") {
    await supabase.from("inquiries").update({ status: "en-cours" }).eq("id", inquiryId).eq("seller_id", user.id).eq("status", "nouvelle");
  }

  /* L'autre partie est prévenue par e-mail (si Resend est configuré), sans le contenu. */
  const toBuyer = q.seller_id === user.id;
  if (!(await alreadyAlerted(supabase, "inquiry_messages", "inquiry_id", inquiryId, user.id, data.id as string))) {
    notifyUser(toBuyer ? q.sender_id : q.seller_id, { kind: "message-demande", propertyTitle: q.title, toBuyer });
  }

  return { ok: true, message: { id: data.id as string, mine: true, body: data.body as string, createdAt: data.created_at as string, readAt: null } };
}

/* ── Créneaux de visite ─────────────────────────────────────────────────── */

const SlotInput = z.array(
  z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
    time: z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide."),
    durationMin: z.union([z.literal(30), z.literal(45), z.literal(60)]),
  }),
).min(1, "Ajoutez au moins un créneau.").max(3, "3 créneaux au plus.");

export async function proposeVisitSlots(inquiryId: string, raw: z.input<typeof SlotInput>): Promise<Ok<{ slots: VisitSlot[] }>> {
  const parsed = SlotInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Créneaux invalides." };
  const { supabase, user } = await me();
  if (!supabase || !user) return { ok: false, error: "Reconnectez-vous." };
  const q = await inquiryOf(supabase, inquiryId);
  if (!q || q.seller_id !== user.id) return { ok: false, error: "Demande introuvable." };
  if (!q.sender_id) return { ok: false, error: "Cet acheteur n'a pas de compte : convenez de la visite par e-mail ou téléphone." };
  if (q.status === "conclue" || q.status === "fermee") return { ok: false, error: "Cette demande est close." };

  const proposed: { startsAt: string; durationMin: number }[] = [];
  for (const s of parsed.data) {
    const iso = zurichLocalToIso(s.date, s.time);
    if (!iso) return { ok: false, error: "Date ou heure invalide." };
    proposed.push({ startsAt: iso, durationMin: s.durationMin });
  }

  const { data: existing, error: exErr } = await supabase.from("visit_slots").select("status, starts_at").eq("inquiry_id", inquiryId);
  if (missing(exErr)) return { ok: false, error: NOT_READY };
  if (exErr) return { ok: false, error: "Créneaux indisponibles. Réessayez." };
  const rule = checkNewSlots(((existing ?? []) as { status: SlotStatus; starts_at: string }[]).map((r) => ({ status: r.status, startsAt: r.starts_at })), proposed);
  if (!rule.ok) return rule;

  const { data, error } = await supabase
    .from("visit_slots")
    .insert(proposed.map((p) => ({ inquiry_id: inquiryId, starts_at: p.startsAt, duration_min: p.durationMin, proposed_by: user.id })))
    .select("id, starts_at, duration_min, status, created_at");
  if (missing(error)) return { ok: false, error: NOT_READY };
  if (error?.message?.includes("3 creneaux")) return { ok: false, error: "3 créneaux en attente au plus : annulez-en un d'abord." };
  if (error || !data) return { ok: false, error: "Créneaux non enregistrés. Réessayez." };

  notifyUser(q.sender_id, { kind: "creneaux-visite", propertyTitle: q.title, event: "propose", toBuyer: true });
  return { ok: true, slots: (data as SlotRow[]).map(toSlot) };
}

async function slotInquiry(supabase: Sb, slotId: string) {
  if (!z.string().uuid().safeParse(slotId).success) return null;
  const { data } = await supabase.from("visit_slots").select("inquiry_id").eq("id", slotId).maybeSingle();
  return data ? inquiryOf(supabase, (data as { inquiry_id: string }).inquiry_id) : null;
}

export async function acceptVisitSlot(slotId: string): Promise<Ok> {
  const { supabase, user } = await me();
  if (!supabase || !user) return { ok: false, error: "Reconnectez-vous." };
  const q = await slotInquiry(supabase, slotId);
  if (!q || q.sender_id !== user.id) return { ok: false, error: "Créneau introuvable." };
  const { error } = await supabase.rpc("accept_visit_slot", { s: slotId });
  if (missing(error)) return { ok: false, error: NOT_READY };
  if (error?.message?.includes("plus disponible")) return { ok: false, error: "Ce créneau n'est plus disponible." };
  if (error?.message?.includes("close")) return { ok: false, error: "Cette demande est close." };
  if (error) return { ok: false, error: "Le créneau n'a pas pu être confirmé. Réessayez." };
  notifyUser(q.seller_id, { kind: "creneaux-visite", propertyTitle: q.title, event: "accepte", toBuyer: false });
  return { ok: true };
}

export async function cancelVisitSlot(slotId: string): Promise<Ok> {
  const { supabase, user } = await me();
  if (!supabase || !user) return { ok: false, error: "Reconnectez-vous." };
  const q = await slotInquiry(supabase, slotId);
  if (!q) return { ok: false, error: "Créneau introuvable." };
  const { data: before } = await supabase.from("visit_slots").select("status").eq("id", slotId).maybeSingle();
  const { error } = await supabase.rpc("cancel_visit_slot", { s: slotId });
  if (missing(error)) return { ok: false, error: NOT_READY };
  if (error?.message?.includes("deja decide")) return { ok: false, error: "Ce créneau est déjà décidé." };
  if (error) return { ok: false, error: "L'annulation a échoué. Réessayez." };
  /* On prévient l'autre partie d'une visite CONFIRMÉE annulée, ou de
     l'annulation par l'acheteur d'un créneau proposé. */
  const wasAccepted = (before as { status?: string } | null)?.status === "accepte";
  const iAmSeller = q.seller_id === user.id;
  if (wasAccepted || !iAmSeller) {
    notifyUser(iAmSeller ? q.sender_id : q.seller_id, { kind: "creneaux-visite", propertyTitle: q.title, event: "annule", toBuyer: iAmSeller });
  }
  return { ok: true };
}

/* ── Côté acheteur : les demandes que j'ai envoyées ─────────────────────── */

export interface SentDemande {
  id: string;
  kind: DemandeKind;
  status: DemandeStatus;
  message: string;
  preferredDate: string | null;
  createdAt: string;
  property: { id: string; title: string; city: string; cover: string; transactionType: string };
  /** Mon dossier de location est-il joint (lien personnel, migration 005) ? */
  dossierAttached: boolean;
  /** Prénom et initiale du propriétaire. */
  sellerName: string;
  unread: number;
  /** Créneaux en attente de mon choix, et visite confirmée à venir. */
  openSlots: number;
  nextVisit: { startsAt: string; durationMin: number } | null;
}

export async function listMySentDemandes(): Promise<{ demandes: SentDemande[]; threadReady: boolean }> {
  const { supabase, user } = await me();
  if (!supabase || !user) return { demandes: [], threadReady: true };
  const { data, error } = await supabase
    .from("inquiries")
    .select("id, kind, status, message, preferred_date, created_at, property:properties!property_id ( id, title, city, type, transaction_type, images ), seller:profiles!seller_id ( first_name, last_name )")
    .eq("sender_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return { demandes: [], threadReady: true };

  type Prof = { first_name: string | null; last_name: string | null } | null;
  type Row = {
    id: string; kind: DemandeKind; status: DemandeStatus; message: string; preferred_date: string | null; created_at: string;
    property: { id: string; title: string; city: string; type: string; transaction_type: string | null; images: string[] | null } | null; seller: Prof;
  };
  const rows = (data ?? []) as unknown as Row[];
  const ids = rows.map((r) => r.id);

  const unread: Record<string, number> = {};
  const slots = new Map<string, SlotRow[]>();
  const withDossier = new Set<string>();
  let threadReady = true;
  if (ids.length) {
    /* Jeton du dossier joint : requête à part, une base sans 005 ne casse pas la liste. */
    const { data: t, error: tErr } = await supabase.from("inquiries").select("id, dossier_token").in("id", ids);
    if (!tErr) for (const r of (t ?? []) as { id: string; dossier_token: string | null }[]) if (r.dossier_token) withDossier.add(r.id);
    const [m, s] = await Promise.all([
      supabase.from("inquiry_messages").select("inquiry_id").in("inquiry_id", ids).neq("sender_id", user.id).is("read_at", null).limit(2000),
      supabase.from("visit_slots").select("id, inquiry_id, starts_at, duration_min, status, created_at").in("inquiry_id", ids).limit(1000),
    ]);
    if (missing(m.error) || missing(s.error)) threadReady = false;
    for (const r of (m.error ? [] : m.data ?? []) as { inquiry_id: string }[]) unread[r.inquiry_id] = (unread[r.inquiry_id] ?? 0) + 1;
    for (const r of (s.error ? [] : s.data ?? []) as (SlotRow & { inquiry_id: string })[]) slots.set(r.inquiry_id, [...(slots.get(r.inquiry_id) ?? []), r]);
  }

  const now = Date.now();
  const shortName = (p: Prof) => {
    const f = (p?.first_name ?? "").trim();
    const l = (p?.last_name ?? "").trim();
    return f ? `${f}${l ? ` ${l[0]}.` : ""}` : "Le propriétaire";
  };

  return {
    threadReady,
    demandes: rows.map((r) => {
      const list = slots.get(r.id) ?? [];
      const accepted = list
        .filter((s) => s.status === "accepte" && new Date(s.starts_at).getTime() > now)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
      return {
        id: r.id,
        kind: r.kind,
        status: r.status,
        message: r.message,
        preferredDate: r.preferred_date,
        createdAt: r.created_at,
        property: {
          id: r.property?.id ?? "",
          title: r.property?.title ?? "Bien supprimé",
          city: r.property?.city ?? "",
          cover: coverOf({ images: r.property?.images ?? [] }),
          transactionType: r.property?.transaction_type ?? "",
        },
        dossierAttached: withDossier.has(r.id),
        sellerName: shortName(r.seller),
        unread: unread[r.id] ?? 0,
        openSlots: list.filter((s) => s.status === "propose" && new Date(s.starts_at).getTime() > now).length,
        nextVisit: accepted ? { startsAt: accepted.starts_at, durationMin: accepted.duration_min } : null,
      };
    }),
  };
}
