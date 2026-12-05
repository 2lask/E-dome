import "server-only";

/* ── Qui est administrateur ? ────────────────────────────────────────────────
   DEUX conditions, toutes deux hors de portée de l'utilisateur :
   1. son adresse figure dans EDOME_ADMIN_EMAILS (variable serveur) ;
   2. son compte porte `app_metadata.edome_admin = true` — un champ que seule
      la clé de service peut écrire (scripts/grant-admin.mjs).
   L'adresse seule ne suffit plus : sans confirmation d'e-mail, quelqu'un
   pourrait créer un compte au nom d'une adresse d'équipe avant elle.
   Rien n'est écrit en dur dans le code. */

export function adminEmails(): string[] {
  return (process.env.EDOME_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && adminEmails().includes(email.toLowerCase());
}

/** Le contrôle complet, à partir d'un utilisateur Supabase (`auth.getUser()`). */
export function isAdminUser(user: { email?: string | null; app_metadata?: Record<string, unknown> | null } | null | undefined): boolean {
  return !!user && isAdminEmail(user.email) && user.app_metadata?.edome_admin === true;
}
