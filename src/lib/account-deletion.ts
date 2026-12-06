/* ── Suppression du compte : la décision (pure, testée) ──────────────────────
   Droit à l'effacement (LPD), sans effacer les droits d'un tiers :
   - BLOQUÉ tant qu'une somme est en jeu (règlement ouvert ou contesté, facture
     E-Dome à payer) ou qu'un contact amené par un apporteur est en cours ;
   - ANONYMISÉ si une commission a été réglée : le règlement appartient aussi à
     l'autre partie (et à la comptabilité), il reste, sans vos données ;
   - SUPPRIMÉ entièrement sinon. */

export interface AccountFacts {
  isAdmin: boolean;
  openSettlements: number;
  openInvoices: number;
  openApportLeads: number;
  settledDeals: number;
  payouts: number;
}

export type DeletionPlan =
  | { mode: "bloque"; reasons: { text: string; href: string }[] }
  | { mode: "anonymiser" }
  | { mode: "supprimer" };

const n = (x: number, one: string, many: string) => `${x} ${x > 1 ? many : one}`;

export function planDeletion(f: AccountFacts): DeletionPlan {
  const reasons: { text: string; href: string }[] = [];
  if (f.isAdmin) reasons.push({ text: "Ce compte administre E-Dome.", href: "/contact" });
  if (f.openSettlements > 0) reasons.push({ text: `${n(f.openSettlements, "règlement n'est pas terminé", "règlements ne sont pas terminés")}.`, href: "/reglements" });
  if (f.openInvoices > 0) reasons.push({ text: `${n(f.openInvoices, "facture E-Dome est à payer", "factures E-Dome sont à payer")}.`, href: "/factures" });
  if (f.openApportLeads > 0) reasons.push({ text: `${n(f.openApportLeads, "contact amené par un apporteur est en cours", "contacts amenés par un apporteur sont en cours")} sur vos biens.`, href: "/demandes" });
  if (reasons.length) return { mode: "bloque", reasons };
  return f.settledDeals > 0 || f.payouts > 0 ? { mode: "anonymiser" } : { mode: "supprimer" };
}

/** Le mot à recopier pour confirmer. */
export const DELETION_WORD = "SUPPRIMER";
