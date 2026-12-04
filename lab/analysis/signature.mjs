// Signature et gravité d'un problème (docs/LABO-IA.md §5.2).
import { normalizePath, normalizeMessage } from "../core/paths.mjs";
import { DESIGN_RULES, designSeverity } from "./design-rules.mjs";

/** Types d'événements qui constituent un problème potentiel. */
export const PROBLEM_TYPES = new Set([
  "console_error", "page_error", "http_error", "request_failed", "element_missing",
  "loop_detected", "stall", "slow_page", "missing_h1", "dead_link", "abandon", "design_issue",
]);

export const SEVERITIES = ["bloquant", "majeur", "mineur", "cosmetique", "coherence"];
export const SEVERITY_LABELS = { bloquant: "Bloquant", majeur: "Majeur", mineur: "Mineur", cosmetique: "Cosmétique", coherence: "Cohérence" };

export const TYPE_LABELS = {
  console_error: "Erreur console",
  page_error: "Exception JavaScript",
  http_error: "Réponse HTTP en erreur",
  request_failed: "Requête échouée",
  element_missing: "Élément introuvable",
  loop_detected: "Boucle de navigation",
  stall: "Action sans effet",
  slow_page: "Page lente",
  missing_h1: "Page sans titre h1",
  dead_link: "Lien mort",
  abandon: "Abandon",
  ...Object.fromEntries(Object.entries(DESIGN_RULES).map(([k, r]) => [`design_${k}`, r.label])),
};

/** Constat de l'audit design (type design_*) ? */
export const isDesignType = (type) => String(type ?? "").startsWith("design_");

/** Un événement est-il un problème (et non un effet du labo lui-même) ? */
export function isProblem(evt) {
  if (evt.type === "session_end") return evt.data?.result === "abandon";
  if (!PROBLEM_TYPES.has(evt.type)) return false;
  if (evt.data?.labInduced || evt.data?.ignored) return false;
  return true;
}

function target(evt) {
  const d = evt.data ?? {};
  switch (evt.type) {
    case "console_error":
    case "page_error":
      return normalizeMessage(d.message);
    case "http_error":
      return `${d.status} ${normalizePath(d.path)}`;
    case "request_failed":
      return `${normalizeMessage(d.error)} ${normalizePath(d.path)}`;
    case "element_missing":
      return normalizeMessage(`${d.kind ?? ""} ${d.name ?? ""}`);
    case "dead_link":
      return `${d.status} ${normalizePath(d.href)}`;
    case "slow_page":
    case "missing_h1":
    case "loop_detected":
      return "";
    case "stall":
      return normalizeMessage(d.name);
    case "session_end":
      return d.reason ?? "";
    case "design_issue":
      return String(d.key ?? d.selector ?? "").slice(0, 200);
    default:
      return "";
  }
}

export function problemType(evt) {
  if (evt.type === "design_issue") return `design_${evt.data?.rule ?? "inconnu"}`;
  return evt.type === "session_end" ? "abandon" : evt.type;
}

/** signature = type + page normalisée + cible ou message normalisé. */
export function signatureOf(evt) {
  const page = evt.type === "dead_link" ? normalizePath(evt.data?.foundOn ?? evt.page) : normalizePath(evt.page ?? "");
  return `${problemType(evt)}|${page}|${target(evt)}`;
}

/** Gravité de base d'un événement ; l'agrégat peut l'aggraver (abandon fréquent). */
export function severityOf(evt) {
  const d = evt.data ?? {};
  if (evt.type === "design_issue") return d.severity ?? designSeverity(d.rule, d);
  switch (problemType(evt)) {
    case "page_error":
      return "bloquant";
    case "http_error":
      return d.status >= 500 ? "bloquant" : "majeur";
    case "dead_link":
      return d.status >= 500 ? "bloquant" : "majeur";
    case "loop_detected":
    case "element_missing":
      return "majeur";
    case "abandon":
      return "majeur";
    case "stall":
    case "console_error":
    case "request_failed":
    case "slow_page":
    case "missing_h1":
      return "mineur";
    default:
      return "mineur";
  }
}
