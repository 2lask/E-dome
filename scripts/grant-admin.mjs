/* Pose app_metadata.edome_admin = true sur les comptes dont l'adresse figure
   dans EDOME_ADMIN_EMAILS (lu dans .env.local ou l'environnement).
   Usage : node scripts/grant-admin.mjs
   N'affiche jamais d'adresse ni de clé : seulement des compteurs.
   Le contrôle d'admin (src/lib/supabase/admin-guard.ts) exige ce marqueur EN
   PLUS de l'adresse : un compte créé au nom d'une adresse d'équipe sans ce
   marqueur n'a aucun droit. */
import { readFileSync, existsSync } from "node:fs";

const env = { ...process.env };
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const wanted = (env.EDOME_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
if (!url || !key || wanted.length === 0) {
  console.log("Configuration incomplète (URL, clé de service ou EDOME_ADMIN_EMAILS).");
  process.exit(1);
}
const h = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
let page = 1, found = 0, granted = 0;
for (;;) {
  const res = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, { headers: h });
  const { users = [] } = await res.json();
  for (const u of users) {
    if (!wanted.includes((u.email ?? "").toLowerCase())) continue;
    found++;
    if (u.app_metadata?.edome_admin === true) continue;
    const r = await fetch(`${url}/auth/v1/admin/users/${u.id}`, {
      method: "PUT", headers: h, body: JSON.stringify({ app_metadata: { ...(u.app_metadata ?? {}), edome_admin: true } }),
    });
    if (r.ok) granted++;
  }
  if (users.length < 200) break;
  page++;
}
console.log(`Adresses d'équipe : ${wanted.length} · comptes trouvés : ${found} · marqueurs posés : ${granted}`);
