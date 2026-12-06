import "server-only";
import { isEmailConfigured } from "../email/notify";
import type { createClient } from "./server";

/* ── Un seul e-mail par salve de messages ────────────────────────────────────
   Cinq messages d'affilée ne font pas cinq e-mails : tant que l'autre partie
   n'a pas lu un message envoyé dans les deux dernières heures, elle est déjà
   prévenue. Dès qu'elle lit, le message suivant l'alerte de nouveau. */

const QUIET_MS = 2 * 3_600_000;

export async function alreadyAlerted(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  table: "link_messages" | "inquiry_messages",
  column: "link_id" | "inquiry_id",
  threadId: string,
  senderId: string,
  messageId: string,
): Promise<boolean> {
  if (!isEmailConfigured()) return true; // rien à envoyer : pas de lecture inutile
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq(column, threadId)
    .eq("sender_id", senderId)
    .is("read_at", null)
    .neq("id", messageId)
    .gte("created_at", new Date(Date.now() - QUIET_MS).toISOString());
  return !error && (count ?? 0) > 0;
}
