import { z } from "zod";

/* ── Socle de confiance — fonctions pures, testées (tests/data/trust.test.ts) ─
   1. Signaler une annonce : raisons, schéma (le même pour le formulaire et la
      Server Action), limite anti-spam (5 par heure et par empreinte, jamais
      d'adresse IP).
   2. Alerte « bien retiré ou vendu » : quels apporteurs prévenir, à partir
      des leads d'un bien, et pour quel changement de statut.
   3. Les conseils de sécurité affichés sur la fiche.
   Aucun accès réseau ici : les actions serveur s'appuient sur ces fonctions. */

/* ── 1. Signalements ─────────────────────────────────────────────────────── */

export const REPORT_REASONS = ["arnaque", "fausse-annonce", "deja-vendu", "contenu-inapproprie", "prix-trompeur", "autre"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  arnaque: "Tentative d'arnaque (argent demandé à distance, faux propriétaire…)",
  "fausse-annonce": "Le bien n'existe pas ou les photos ne sont pas les siennes",
  "deja-vendu": "Déjà vendu ou déjà loué",
  "contenu-inapproprie": "Contenu inapproprié",
  "prix-trompeur": "Prix trompeur",
  autre: "Autre raison",
};

/** Libellé court, pour la console d'administration. */
export const REPORT_REASON_SHORT: Record<ReportReason, string> = {
  arnaque: "Arnaque",
  "fausse-annonce": "Fausse annonce",
  "deja-vendu": "Déjà vendu ou loué",
  "contenu-inapproprie": "Contenu inapproprié",
  "prix-trompeur": "Prix trompeur",
  autre: "Autre",
};

export const REPORT_STATUSES = ["ouvert", "traite", "rejete"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = { ouvert: "Ouvert", traite: "Traité", rejete: "Rejeté" };

export const REPORT_DETAILS_MAX = 1000;
/** Message de l'équipe au propriétaire d'une annonce retirée. */
export const WITHDRAW_NOTE_MAX = 500;
/** Anti-spam : au plus 5 signalements par empreinte et par heure. */
export const REPORT_RATE_LIMIT = 5;
export const REPORT_WINDOW_MS = 60 * 60 * 1000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const reportSchema = z.object({
  propertyId: z.string().regex(UUID_RE, "Annonce introuvable."),
  reason: z.enum(REPORT_REASONS, { message: "Choisissez une raison." }),
  details: z.string().trim().max(REPORT_DETAILS_MAX, `${REPORT_DETAILS_MAX} caractères au plus.`).default(""),
  /* Facultatif : une adresse vide n'est pas une erreur. */
  contactEmail: z
    .string()
    .trim()
    .max(254, "Adresse e-mail trop longue.")
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "Adresse e-mail invalide.")
    .default(""),
  /* Pot de miel : un humain ne le voit pas, un robot le remplit. */
  website: z.string().max(200).default(""),
});

export type ReportInput = z.input<typeof reportSchema>;
export type ReportValue = { propertyId: string; reason: ReportReason; details: string; contactEmail: string | null };

/** Valide un signalement. Renvoie la valeur normalisée ou un message lisible. */
export function validateReport(input: unknown): { ok: true; value: ReportValue } | { ok: false; error: string; bot?: true } {
  const r = reportSchema.safeParse(input);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Signalement invalide." };
  if (r.data.website.trim() !== "") return { ok: false, error: "Signalement refusé.", bot: true };
  const details = r.data.details.replace(/\r\n/g, "\n");
  /* « Autre » sans un mot d'explication ne permet aucun contrôle. */
  if (r.data.reason === "autre" && details.length < 5) return { ok: false, error: "Précisez la raison en quelques mots." };
  return {
    ok: true,
    value: { propertyId: r.data.propertyId.toLowerCase(), reason: r.data.reason, details, contactEmail: r.data.contactEmail.toLowerCase() || null },
  };
}

/** Vrai si l'empreinte a déjà atteint la limite sur la fenêtre glissante. */
export function isRateLimited(recent: (string | number | Date)[], now: number, limit = REPORT_RATE_LIMIT, windowMs = REPORT_WINDOW_MS): boolean {
  const since = now - windowMs;
  return recent.filter((t) => new Date(t).getTime() > since).length >= limit;
}

/* ── 2. Alerte « bien retiré ou vendu » ──────────────────────────────────── */

export type AlertKind = "retire" | "vendu" | "loue";

/** Un lead tel que lu en base, SANS donnée de l'acheteur. */
export interface AlertLead {
  id: string;
  apporteur_id: string | null;
  status: string;
  created_at: string;
  link_id?: string | null;
  commission_kind?: string | null;
  commission_amount_chf?: number | string | null;
  commission_rate_pct?: number | string | null;
}

/** Ce qu'on garde d'un lead dans l'alerte : date et conditions figées. */
export interface AlertLeadSnapshot {
  created_at: string;
  status: string;
  commission_kind: "fixe" | "pourcentage" | null;
  commission_amount_chf: number | null;
  commission_rate_pct: number | null;
}

export interface ApporteurToAlert {
  apporteurId: string;
  linkId: string | null;
  leads: AlertLeadSnapshot[];
}

/** Un lead est « ouvert » tant qu'il n'est ni conclu ni fermé. */
export const isOpenLead = (status: string) => status !== "conclue" && status !== "fermee";

const num = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/** Les apporteurs à prévenir : ceux qui ont au moins un lead OUVERT sur le
    bien. Un par apporteur (leads regroupés, du plus ancien au plus récent).
    Le vendeur n'est jamais son propre apporteur. */
export function apporteursToAlert(leads: AlertLead[], sellerId: string): ApporteurToAlert[] {
  const by = new Map<string, ApporteurToAlert>();
  for (const l of leads) {
    if (!l.apporteur_id || l.apporteur_id === sellerId || !isOpenLead(l.status)) continue;
    const entry = by.get(l.apporteur_id) ?? { apporteurId: l.apporteur_id, linkId: null, leads: [] };
    if (!entry.linkId && l.link_id) entry.linkId = l.link_id;
    entry.leads.push({
      created_at: l.created_at,
      status: l.status,
      commission_kind: l.commission_kind === "pourcentage" ? "pourcentage" : l.commission_kind === "fixe" ? "fixe" : null,
      commission_amount_chf: num(l.commission_amount_chf),
      commission_rate_pct: num(l.commission_rate_pct),
    });
    by.set(l.apporteur_id, entry);
  }
  for (const e of by.values()) e.leads.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return [...by.values()];
}

/** Le changement de statut qui déclenche une alerte : passage À « vendu » ou
    « loué » depuis un autre statut. Rien sinon (remise en vente comprise). */
export function alertKindForStatus(previous: string | null | undefined, next: string | null | undefined): AlertKind | null {
  if (next !== "vendu" && next !== "loue") return null;
  if (previous === next) return null;
  return next;
}

export const ALERT_KIND_LABEL: Record<AlertKind, string> = {
  retire: "Annonce retirée",
  vendu: "Indiqué vendu",
  loue: "Indiqué loué",
};

/* ── 3. Conseils de sécurité (fiche d'un bien) ───────────────────────────── */

export interface SafetyTip { title: string; text: string }

/** Trois ou quatre conseils vrais et généraux, selon le type d'annonce. */
export function safetyTips(transactionType: string): SafetyTip[] {
  const visit: SafetyTip = {
    title: "Visitez avant de payer",
    text: "Ne versez jamais de garantie, d'acompte ni de « frais de réservation » avant d'avoir visité le bien et rencontré le propriétaire ou la régie.",
  };
  const abroad: SafetyTip = {
    title: "Méfiez-vous d'un propriétaire « à l'étranger »",
    text: "Un bailleur ou un vendeur qui ne peut pas faire visiter et propose d'envoyer les clés contre un paiement est un scénario d'arnaque classique.",
  };
  const report: SafetyTip = {
    title: "Un doute ? Signalez l'annonce",
    text: "Utilisez le lien « Signaler cette annonce » ci-dessous, et ne versez rien tant que le doute demeure.",
  };
  if (transactionType === "vente") {
    return [
      visit,
      { title: "La vente se signe chez le notaire", text: "En Suisse, la vente d'un immeuble n'est valable que par acte authentique, signé devant notaire. Ne versez rien au vendeur sur la seule foi d'une annonce." },
      abroad,
      report,
    ];
  }
  /* Courte durée : on ne visite pas avant de réserver un séjour, et l'art.
     257e CO ne vise pas la location de vacances. */
  if (transactionType === "location-ct") {
    return [
      { title: "Refusez les paiements irrécupérables", text: "Ne payez jamais par service de transfert d'espèces, cartes prépayées ou cryptomonnaie : ces sommes ne se récupèrent pas." },
      abroad,
      report,
    ];
  }
  return [
    visit,
    { title: "La garantie va sur un compte bloqué", text: "Pour un logement, la garantie de loyer se dépose sur un compte bancaire au nom du locataire (art. 257e CO), jamais en espèces ni sur un compte privé." },
    abroad,
    report,
  ];
}

/** « AAAA-MM-JJ » d'un horodatage, à l'heure de Zurich (pas d'UTC décalé). */
export function zurichDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
}
