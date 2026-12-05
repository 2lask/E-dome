import "server-only";
import { after } from "next/server";
import { createAdminClient } from "../supabase/admin";
import { adminEmails } from "../supabase/admin-guard";
import { buildEmail, type Notice } from "./templates";

/* ── Envoi des notifications (serveur uniquement) ────────────────────────────
   Fournisseur : Resend, par son API HTTP (aucune dépendance). Variables :
     RESEND_API_KEY      clé d'envoi (jamais préfixée NEXT_PUBLIC_)
     EDOME_EMAIL_FROM    expéditeur vérifié, ex. « E-Dome <notifications@…> »
     NEXT_PUBLIC_SITE_URL adresse publique du site (liens des e-mails)
   Sans ces variables : rien n'est envoyé et rien ne casse.

   L'envoi se fait APRÈS la réponse (`after`) : une panne du fournisseur ne
   ralentit ni ne fait échouer une action. L'adresse du destinataire est lue
   dans l'authentification (clé de service) — jamais transmise par le
   navigateur. Préférence : `user_metadata.email_notifications === false`
   coupe tout (réglage dans /parametres/notifications). */

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EDOME_EMAIL_FROM && process.env.NEXT_PUBLIC_SITE_URL);
}

async function send(to: string[], notice: Notice): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EDOME_EMAIL_FROM;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!key || !from || !site || to.length === 0) return false;
  const email = buildEmail(notice, site);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      /* `headers` : champ documenté de l'API Resend (« Custom headers to add
         to the email »). Seules les alertes de recherche en portent
         (List-Unsubscribe) ; les e-mails transactionnels n'en ont pas. */
      body: JSON.stringify({
        from, to, subject: email.subject, html: email.html, text: email.text,
        ...(email.headers ? { headers: email.headers } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    /* Journal minimal : le type d'événement et le statut, jamais l'adresse. */
    if (!res.ok) console.warn(`[notify] ${notice.kind} : échec ${res.status}`);
    return res.ok;
  } catch {
    console.warn(`[notify] ${notice.kind} : fournisseur injoignable`);
    return false;
  }
}

async function deliver(userId: string, notice: Notice): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data, error } = await admin.auth.admin.getUserById(userId);
  const user = data?.user;
  if (error || !user?.email) return false;
  if (user.user_metadata?.email_notifications === false) return false;
  return send([user.email], notice);
}

/** Envoie TOUT DE SUITE (tâches planifiées, qui attendent le résultat) :
    vrai si le fournisseur a accepté l'e-mail. Faux sans Resend configuré,
    sans adresse, ou si la personne a coupé les e-mails. Ne lève jamais. */
export async function deliverNow(userId: string | null | undefined, notice: Notice): Promise<boolean> {
  if (!userId || !isEmailConfigured()) return false;
  try {
    return await deliver(userId, notice);
  } catch {
    return false;
  }
}

/** Programme une notification pour un membre, après la réponse. Ne lève jamais. */
export function notifyUser(userId: string | null | undefined, notice: Notice): void {
  if (!userId || !isEmailConfigured()) return;
  try {
    after(async () => { await deliver(userId, notice); });
  } catch {
    /* Hors contexte de requête (tests) : on n'envoie rien. */
  }
}

/** Écrit à une ADRESSE (personne sans compte), après la réponse. Réservé
    aux accusés de réception, avec limite de fréquence côté appelant. */
export function notifyAddress(email: string | null | undefined, notice: Notice): void {
  const to = (email ?? "").trim();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !isEmailConfigured()) return;
  try {
    after(async () => { await send([to], notice); });
  } catch {
    /* Hors contexte de requête : rien. */
  }
}

/** Prévient l'équipe E-Dome (EDOME_ADMIN_EMAILS), après la réponse. */
export function notifyAdmins(notice: Notice): void {
  const to = adminEmails();
  if (to.length === 0 || !isEmailConfigured()) return;
  try {
    after(async () => { await send(to, notice); });
  } catch {
    /* Hors contexte de requête : rien. */
  }
}
