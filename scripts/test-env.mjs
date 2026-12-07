/* Variables des épreuves : .env.local, ou la base locale jetable quand
   TEST_LOCAL=1 (scripts/local-supabase.mjs --env). Jamais un mélange des deux. */
import { readFileSync } from "node:fs";

export function loadTestEnv() {
  if (process.env.TEST_LOCAL === "1") {
    if (!/^http:\/\/127\.0\.0\.1:/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) throw new Error("TEST_LOCAL=1 sans adresse locale : refus.");
    return { ...process.env };
  }
  return Object.fromEntries(
    readFileSync(".env.local", "utf8").split(/\r?\n/).map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
  );
}
