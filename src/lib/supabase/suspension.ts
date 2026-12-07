/** Le compte est-il suspendu par l'équipe (`banned_until` dans le futur) ? */
export function isSuspended(user: { banned_until?: string | null } | null | undefined, now = Date.now()): boolean {
  return !!user?.banned_until && new Date(user.banned_until).getTime() > now;
}
