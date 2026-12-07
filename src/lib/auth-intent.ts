/* ── L'intention d'un visiteur, gardée à travers l'inscription ───────────────

   Un visiteur clique sur le cœur, « Prévenez-moi », « Recommander » ou
   « Publier le bien » : le compte lui est demandé À CE MOMENT, dans une boîte
   de dialogue (src/components/auth/inline-auth.tsx). Ce module, PUR (aucun
   accès au navigateur hors du stockage qu'on lui passe), décrit ce qu'il
   voulait faire pour le rejouer ensuite :

   · connexion ou inscription avec session immédiate : l'action est rejouée
     sur place, sans quitter la page ;
   · confirmation d'e-mail exigée (aucune session après signUp) : l'intention
     est gardée en sessionStorage ET portée par le chemin de retour
     (`/auth/callback?next=…`). L'URL est la source qui survit à l'ouverture
     du lien dans un autre onglet ; le stockage complète dans le même onglet.

   Garde-fou : un chemin de retour n'est jamais qu'un chemin RELATIF du site
   (`safeReturnPath`). */

export type AuthIntent =
  | { kind: "favori"; propertyId: string; returnTo: string }
  | { kind: "alerte"; returnTo: string }
  | { kind: "lien"; propertyId: string }
  | { kind: "publier" };

export type IntentKind = AuthIntent["kind"];

export const INTENT_STORAGE_KEY = "edome_auth_intent";
/** Au-delà, une intention oubliée ne se rejoue plus (le lien d'e-mail a pu être ouvert des jours plus tard). */
export const INTENT_TTL_MS = 24 * 60 * 60 * 1000;

const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const MAX_PATH = 2000;

/** Chemin de retour sûr : relatif au site, sinon `fallback`.
    Refuse `//hote` (protocole implicite), `/\hote` (les navigateurs lisent la
    barre inverse comme une barre), les caractères de contrôle et les chemins
    démesurés. */
export function safeReturnPath(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_PATH) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return fallback;
  return raw;
}

/** Ajoute (ou remplace) un paramètre dans un chemin relatif, en gardant l'ancre. */
function withParam(path: string, key: string, value: string): string {
  const url = new URL(safeReturnPath(path), "http://x");
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Le chemin où revenir après l'activation du compte, marqueur de rejeu compris. */
export function intentReturnPath(intent: AuthIntent): string {
  switch (intent.kind) {
    case "favori":
      return withParam(intent.returnTo, "favori", intent.propertyId);
    case "alerte":
      return withParam(intent.returnTo, "alerte", "1");
    case "lien":
      return `/explorer/${encodeURIComponent(intent.propertyId)}?lien=1#recommander`;
    case "publier":
      return "/publier?reprendre=1";
  }
}

/** Valide une intention venue d'ailleurs (stockage, URL). */
export function normalizeIntent(value: unknown): AuthIntent | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  switch (v.kind) {
    case "favori":
      if (typeof v.propertyId !== "string" || !ID_RE.test(v.propertyId)) return null;
      return { kind: "favori", propertyId: v.propertyId, returnTo: safeReturnPath(v.returnTo) };
    case "alerte":
      return { kind: "alerte", returnTo: safeReturnPath(v.returnTo, "/explorer") };
    case "lien":
      if (typeof v.propertyId !== "string" || !ID_RE.test(v.propertyId)) return null;
      return { kind: "lien", propertyId: v.propertyId };
    case "publier":
      return { kind: "publier" };
    default:
      return null;
  }
}

export function serializeIntent(intent: AuthIntent, now: number): string {
  return JSON.stringify({ v: 1, at: now, intent });
}

/** Relit une intention sérialisée ; null si illisible, invalide ou périmée. */
export function parseIntent(raw: string | null | undefined, now: number): AuthIntent | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const d = data as { v?: unknown; at?: unknown; intent?: unknown };
  if (d.v !== 1 || typeof d.at !== "number" || !Number.isFinite(d.at)) return null;
  if (d.at > now + 60_000 || now - d.at > INTENT_TTL_MS) return null;
  return normalizeIntent(d.intent);
}

/** Ce qu'il faut rejouer en arrivant sur une page : le marqueur de l'URL
    (retour de l'e-mail, éventuellement dans un autre onglet) prime ; à
    défaut, l'intention gardée si elle concerne cette page. */
export function resolveReplay(
  { pathname, search }: { pathname: string; search: string },
  stored: AuthIntent | null,
): AuthIntent | null {
  const q = new URLSearchParams(search);
  const favori = q.get("favori");
  if (favori && ID_RE.test(favori)) return { kind: "favori", propertyId: favori, returnTo: pathname };
  const fiche = pathname.match(/^\/explorer\/([A-Za-z0-9-]{1,64})$/);
  if (fiche && q.get("lien") === "1") return { kind: "lien", propertyId: fiche[1] };
  if (pathname === "/explorer" && q.get("alerte") === "1") return { kind: "alerte", returnTo: `${pathname}${search}` };
  if (pathname === "/publier" && q.get("reprendre") === "1") return { kind: "publier" };
  if (!stored) return null;
  if (stored.kind === "publier" && pathname === "/publier") return stored;
  if (stored.kind === "lien" && fiche?.[1] === stored.propertyId) return stored;
  if ((stored.kind === "favori" || stored.kind === "alerte") && new URL(stored.returnTo, "http://x").pathname === pathname) return stored;
  return null;
}

/** La recherche de l'URL sans le marqueur de rejeu (on ne rejoue qu'une fois). */
export function stripReplayMarker(search: string, kind: IntentKind): string {
  const q = new URLSearchParams(search);
  q.delete(kind === "favori" ? "favori" : kind === "alerte" ? "alerte" : kind === "lien" ? "lien" : "reprendre");
  const s = q.toString();
  return s ? `?${s}` : "";
}

type IntentStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Garde l'intention (sessionStorage) ; silencieux si le stockage est indisponible. */
export function rememberIntent(storage: IntentStorage | null | undefined, intent: AuthIntent, now: number): void {
  try {
    storage?.setItem(INTENT_STORAGE_KEY, serializeIntent(intent, now));
  } catch {
    /* navigation privée, quota : l'URL de retour suffit */
  }
}

/** Relit l'intention gardée, sans la retirer. */
export function readIntent(storage: IntentStorage | null | undefined, now: number): AuthIntent | null {
  try {
    return parseIntent(storage?.getItem(INTENT_STORAGE_KEY), now);
  } catch {
    return null;
  }
}

/** Retire l'intention gardée, une fois rejouée. */
export function forgetIntent(storage: IntentStorage | null | undefined): void {
  try {
    storage?.removeItem(INTENT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** sessionStorage du navigateur, ou null (rendu serveur, accès refusé). */
export function browserSession(): IntentStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/* ── Liens d'e-mail (confirmation, mot de passe, changement d'adresse) ───────
   Les modèles de supabase/email-templates/ mènent à /auth/lien avec un jeton à
   usage unique. Le lien marche depuis n'importe quel appareil, contrairement à
   /auth/callback?code=…, lié au navigateur qui l'a demandé. */

export const EMAIL_LINK_TYPES = ["email", "recovery", "email_change", "invite"] as const;
export type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

export interface EmailLink { tokenHash: string; type: EmailLinkType; next: string }

/** Lit le lien. `next` peut être un chemin, ou l'adresse complète de
    /auth/callback que Supabase recopie : on n'en garde que le chemin final. */
export function parseEmailLink(p: { token_hash?: unknown; type?: unknown; next?: unknown }): EmailLink | null {
  if (typeof p.token_hash !== "string" || !/^[A-Za-z0-9_-]{16,200}$/.test(p.token_hash)) return null;
  const type = EMAIL_LINK_TYPES.find((t) => t === p.type);
  if (!type) return null;
  if (type === "recovery") return { tokenHash: p.token_hash, type, next: "/auth/nouveau-mot-de-passe" };
  let next: unknown = p.next;
  if (typeof next === "string" && /^https?:\/\//.test(next)) {
    try { next = new URL(next).searchParams.get("next"); } catch { next = null; }
  }
  return { tokenHash: p.token_hash, type, next: safeReturnPath(next, type === "email_change" ? "/parametres?section=compte" : "/") };
}
