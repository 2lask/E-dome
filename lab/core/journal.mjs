// Journal JSONL du labo (schéma docs/LABO-IA.md §5.1). Ajout seul, horodatage ISO,
// seq croissant par session, aucune valeur secrète.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const EVENT_TYPES = new Set([
  "campaign_start", "campaign_end", "agent_spawn", "session_start", "session_end",
  "navigate", "observe", "decision", "action", "form_fill", "form_submit",
  "console_error", "page_error", "http_error", "request_failed", "blocked_request",
  "element_missing", "loop_detected", "stall", "slow_page", "missing_h1", "dead_link",
  "frustration", "goal_progress", "oracle", "feedback", "llm_usage", "cleanup", "safety_stop", "screenshot",
  "design_audit", "design_issue", "signup_dialog",
]);

const SECRET_KEY = /pass(word)?|token|secret|api[_-]?key|authorization|cookie|service[_-]?role/i;
const SECRET_VALUE = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9_-]{16,}|re_[A-Za-z0-9]{16,}/g;

/** Retire toute clé ou valeur ressemblant à un secret. */
export function redact(value) {
  if (typeof value === "string") return value.replace(SECRET_VALUE, "[masqué]");
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = SECRET_KEY.test(k) ? "[masqué]" : redact(v);
    return out;
  }
  return value;
}

/** Vérifie qu'un événement respecte le schéma ; renvoie la liste des erreurs. */
export function validateEvent(e) {
  const errs = [];
  if (!e || typeof e !== "object") return ["pas un objet"];
  if (e.v !== 1) errs.push("v doit valoir 1");
  if (typeof e.ts !== "string" || Number.isNaN(Date.parse(e.ts))) errs.push("ts invalide");
  if (typeof e.campaign !== "string" || !e.campaign) errs.push("campaign manquant");
  if (![0, 1, 2, 3].includes(e.level)) errs.push("level invalide");
  if (!EVENT_TYPES.has(e.type)) errs.push(`type inconnu : ${e.type}`);
  if (typeof e.seq !== "number" || e.seq < 0) errs.push("seq invalide");
  if (e.data !== undefined && (typeof e.data !== "object" || e.data === null)) errs.push("data doit être un objet");
  return errs;
}

/**
 * Journal JSONL. Options du niveau 0 (simulation) :
 *  - clock : fonction qui renvoie la date de l'événement (temps simulé, déterministe) ;
 *  - buffered : les lignes restent en mémoire jusqu'à flush() (des dizaines de milliers
 *    d'événements en une seule écriture).
 */
export function createJournal(file, { campaign, level = 1, clock = null, buffered = false } = {}) {
  mkdirSync(dirname(file), { recursive: true });
  let count = 0;
  const buffer = [];
  const seqs = new Map();
  const write = (agent, session, type, page, data = {}) => {
    const key = session ?? "campaign";
    const seq = seqs.get(key) ?? 0;
    seqs.set(key, seq + 1);
    const evt = { v: 1, ts: (clock ? clock() : new Date()).toISOString(), campaign, level, agent: agent ?? null, session: session ?? null, seq, type, page: page ?? null, data: redact(data) };
    const errs = validateEvent(evt);
    if (errs.length) throw new Error(`Événement invalide (${type}) : ${errs.join(", ")}`);
    if (buffered) buffer.push(JSON.stringify(evt));
    else appendFileSync(file, `${JSON.stringify(evt)}\n`);
    count++;
    return evt;
  };
  return {
    file,
    write,
    campaignEvent: (type, data) => write("labo", null, type, null, data),
    session: (agent, session) => (type, page, data) => write(agent, session, type, page, data),
    /** Écrit les lignes en attente (mode buffered) ; sans effet sinon. */
    flush() {
      if (buffer.length) appendFileSync(file, `${buffer.join("\n")}\n`);
      buffer.length = 0;
    },
    get count() {
      return count;
    },
  };
}
