// Normalisation des chemins et des messages (regroupement par signature, §5.2).

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** /explorer/3770d811-… → /explorer/[id] ; segments numériques → [n]. Sans requête ni ancre. */
export function normalizePath(input) {
  let p = String(input ?? "");
  try {
    if (/^https?:/i.test(p)) p = new URL(p).pathname;
  } catch {
    /* garde la chaîne telle quelle */
  }
  p = p.split(/[?#]/)[0] || "/";
  p = p.replace(UUID, "[id]").replace(/\/\d+(?=\/|$)/g, "/[n]");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p || "/";
}

/** Chemin + requête, sans hôte (pour le journal : jamais d'URL complète d'un tiers). */
export function pathOf(url) {
  try {
    const u = new URL(url);
    return `${u.pathname}${u.search}`.slice(0, 200);
  } catch {
    return String(url).slice(0, 200);
  }
}

export function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

/** Message normalisé : UUID, hachages, nombres et URLs neutralisés. */
export function normalizeMessage(msg) {
  return String(msg ?? "")
    .replace(/https?:\/\/[^\s)'"]+/g, (u) => {
      try {
        return `<${new URL(u).host}${normalizePath(u)}>`;
      } catch {
        return "<url>";
      }
    })
    .replace(UUID, "[id]")
    .replace(/\b[0-9a-f]{8,}\b/gi, "[h]")
    .replace(/\d+/g, "[n]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}
