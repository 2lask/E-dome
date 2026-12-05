import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

import { MOVE_SERVICES, isMoveService, SERVICE_LABEL } from "@/lib/demenagement";

test("D1 · les services du code et de la base sont les mêmes", () => {
  const sql = readFileSync("supabase/migrations/007_demenagement.sql", "utf8");
  for (const s of MOVE_SERVICES) assert.ok(sql.includes(`'${s.id}'`), s.id);
  assert.equal(isMoveService("nettoyage"), true);
  assert.equal(isMoveService("piscine"), false);
  assert.equal(SERVICE_LABEL.nettoyage, "Nettoyage de fin de bail");
});

test("D2 · le suivi est réservé à l'équipe, vérifié dans chaque action", () => {
  const src = readFileSync("src/lib/supabase/move-actions.ts", "utf8");
  assert.ok(src.includes("isAdminUser")); // adresse d'équipe ET marqueur app_metadata (020)
  const admin = src.slice(src.indexOf("export async function listAllMoveRequests"));
  assert.ok(admin.includes("adminOrNull()"));
  assert.ok(src.slice(src.indexOf("export async function setMoveRequestStatus")).includes("adminOrNull()"));
});

test("D9 · admin : l'adresse seule ne suffit pas, il faut le marqueur posé par la clé de service", () => {
  // admin-guard est « server-only » (non importable ici) : contrôle du source.
  const guard = readFileSync("src/lib/supabase/admin-guard.ts", "utf8");
  const fn = guard.slice(guard.indexOf("export function isAdminUser"));
  assert.match(fn, /isAdminEmail\(user\.email\) && user\.app_metadata\?\.edome_admin === true/);
  for (const f of ["src/lib/supabase/invoice-actions.ts", "src/lib/supabase/trust-actions.ts", "src/lib/supabase/move-actions.ts"]) {
    assert.ok(!/isAdminEmail\(user\.email\)/.test(readFileSync(f, "utf8")), `${f} : contrôle par adresse seule`);
  }
});
