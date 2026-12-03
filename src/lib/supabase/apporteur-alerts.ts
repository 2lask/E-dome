import "server-only";
import { createAdminClient } from "./admin";
import { notifyUser } from "../email/notify";
import { apporteursToAlert, type AlertKind, type AlertLead, type ApporteurToAlert } from "../trust";

/* ── Alerte « bien retiré ou vendu » (serveur uniquement) ────────────────────
   Appelé par les actions de property-actions, APRÈS le contrôle de propriété
   du bien (la session du propriétaire l'a lu ou modifié). La clé de service
   sert seulement à lire les leads apportés du bien (colonnes sans donnée de
   l'acheteur) et à écrire l'alerte de chaque apporteur.

   Module `server-only`, sans "use server" : ces fonctions ne sont PAS des
   actions appelables depuis le navigateur.

   Deux temps, parce que la suppression d'un bien efface ses leads (cascade) :
   1. `openApportLeads` lit les leads ouverts AVANT le changement ;
   2. `sendApporteurAlerts` écrit les alertes et programme les e-mails APRÈS
      le succès du changement.
   Sans la migration 014, l'alerte en base est ignorée sans erreur ; l'e-mail
   part si Resend est configuré, comme les autres notifications. */

const LEAD_COLS = "id, apporteur_id, link_id, status, created_at, commission_kind, commission_amount_chf, commission_rate_pct";

/** Les apporteurs à prévenir pour ce bien (leads ouverts), ou [] si rien. */
export async function openApportLeads(propertyId: string, sellerId: string): Promise<ApporteurToAlert[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("inquiries")
    .select(LEAD_COLS)
    .eq("property_id", propertyId)
    .not("apporteur_id", "is", null)
    .limit(1000);
  /* Base sans 009 (pas de colonne apporteur_id) : personne à prévenir. */
  if (error || !data) return [];
  return apporteursToAlert(data as unknown as AlertLead[], sellerId);
}

/** Écrit une alerte par apporteur et programme un e-mail. Ne lève jamais. */
export async function sendApporteurAlerts(
  targets: ApporteurToAlert[],
  property: { id: string; title: string },
  kind: AlertKind,
): Promise<void> {
  if (targets.length === 0) return;
  const title = (property.title || "Bien").trim().slice(0, 200) || "Bien";
  const admin = createAdminClient();
  if (admin) {
    try {
      /* Table absente (migration 014 non appliquée) : erreur ignorée. */
      await admin.from("apporteur_alerts").insert(
        targets.map((t) => ({ apporteur_id: t.apporteurId, property_id: property.id, property_title: title, kind, leads: t.leads })),
      );
    } catch {
      /* Rien : l'action du propriétaire ne doit jamais échouer pour ça. */
    }
  }
  for (const t of targets) {
    /* Bien supprimé : le lien n'existe plus, l'e-mail mène au tableau de bord. */
    notifyUser(t.apporteurId, { kind: "bien-indisponible", propertyTitle: title, reason: kind, linkId: kind === "retire" ? null : t.linkId });
  }
}
