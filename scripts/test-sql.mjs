/* Épreuve du SQL : joue schema.sql, leads.sql puis APPLIQUER-TOUT.sql (deux
   fois) dans un Postgres jetable en mémoire, et vérifie les règles d'accès.
   Ne touche JAMAIS à Supabase. PGlite n'est pas une dépendance du projet :
     mkdir <dossier> && cd <dossier> && npm init -y && npm i @electric-sql/pglite
     node scripts/test-sql.mjs <dossier>   (depuis la racine du projet) */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
if (!process.argv[2]) { console.log("Usage : node scripts/test-sql.mjs <dossier où PGlite est installé>"); process.exit(1); }
const { PGlite } = await import(pathToFileURL(resolve(process.argv[2], "node_modules/@electric-sql/pglite/dist/index.js")).href);
const root = ".";
const db = await PGlite.create();
// Décor minimal de Supabase : rôles, droits par défaut, schémas auth et storage.
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage; create schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.role', true), ''), current_user) $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql immutable as $$ select string_to_array(n,'/') $$;
create publication supabase_realtime;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);
const run = async (f) => { try { await db.exec(readFileSync(root + "/" + f, "utf8").replace(/create extension[^;]*;/gi, "")); console.log("OK   ", f); } catch (e) { console.log("ERREUR", f, "—", e.message, e.where ?? "", e.position ?? ""); process.exitCode = 1; } };
await run("supabase/schema.sql"); await run("supabase/leads.sql");
await run("supabase/APPLIQUER-TOUT.sql"); await run("supabase/APPLIQUER-TOUT.sql"); // rejouable
let fails = 0; const ok = (n, c, d = "") => { console.log(c ? "OK   " : "ÉCHEC", n, d); if (!c) { fails++; process.exitCode = 1; } };
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", P = "00000000-0000-4000-8000-0000000000c1";
for (const [id, f] of [[A, "Sophie"], [B, "Marc"]]) {
  await db.query("insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)", [id, f + "@example.com", JSON.stringify({ firstName: f, lastName: "Test" })]);
  await db.query("insert into public.profiles(id,first_name,last_name) values ($1,$2,'Test') on conflict (id) do update set first_name=excluded.first_name, last_name='Test'", [id, f]);
}
const as = async (uid, role, sql, params) => { await db.exec(`set role ${role}; select set_config('request.uid','${uid ?? ""}',false), set_config('request.role','${role}',false);`); try { return { r: await db.query(sql, params) }; } catch (e) { return { e: e.message }; } finally { await db.exec("reset role"); await db.exec("select set_config('request.uid','',false), set_config('request.role','service_role',false)"); } };
await db.exec("select set_config('request.role','service_role',false)");
const ins = await as(A, "authenticated", "insert into public.properties(id,host_id,title,type,transaction_type,price,city,address) values ($1,$2,'Villa','villa','vente',1400000,'Neuchâtel','Rue du Seyon 10b, 2000 Neuchâtel') returning address", [P, A]);
ok("numéro de rue retiré à l'écriture", ins.r?.rows[0]?.address === "Rue du Seyon", ins.e ?? ins.r.rows[0].address);
for (const [i, o] of [["12 rue de la Gare", "rue de la Gare"], ["Avenue du 1er-Mars", "Avenue du 1er-Mars"], ["Chemin des Roulières 5", "Chemin des Roulières"], ["Quai 12-14", "Quai"], [null, null]]) { const r = await db.query("select public.street_without_number($1) v", [i]); ok(`rue « ${i} »`, r.rows[0].v === o, String(r.rows[0].v)); }
const long = await as(A, "authenticated", "update public.properties set title = repeat('x',200) where id=$1", [P]); ok("titre de 200 caractères refusé", !!long.e);
const st = (await db.query("insert into public.settlements(source_kind,source_id,payer_id,payee_id,label,gross_chf,fee_chf,net_chf) values ('vente',gen_random_uuid(),$1,$2,'Villa',14000,1680,12320) returning id", [A, B])).rows[0].id;
const d1 = await as(A, "authenticated", "update public.settlements set status='declared', method='twint' where id=$1 returning status", [st]); ok("le vendeur déclare payé", d1.r?.rows[0]?.status === "declared", d1.e ?? "");
const c1 = await as(B, "authenticated", "update public.settlements set status='confirmed' where id=$1 returning status", [st]); ok("l'apporteur confirme", c1.r?.rows[0]?.status === "confirmed", c1.e ?? "");
const inv = (await db.query("select * from public.edome_invoices")).rows; ok("une facture créée, 1680 CHF, au vendeur", inv.length === 1 && Number(inv[0].amount_chf) === 1680 && inv[0].payer_id === A && inv[0].payer_name === "Sophie Test", JSON.stringify(inv.map((x) => [x.number, x.ref_body, x.payer_name])));
ok("le vendeur lit sa facture", (await as(A, "authenticated", "select id from public.edome_invoices")).r?.rows.length === 1);
ok("l'apporteur ne la lit pas", (await as(B, "authenticated", "select id from public.edome_invoices")).r?.rows.length === 0);
const self = await as(A, "authenticated", "update public.edome_invoices set status='payee' returning id"); ok("le vendeur ne peut pas la marquer payée", !self.r?.rows.length);
for (const role of ["anon", "authenticated"]) { const r = await as(B, role, "select public.edome_invoice_for(s) from (select * from public.settlements) s"); const f = await as(B, role, "select public.edome_invoice_for(null::public.settlements)"); ok(`fonction de facturation fermée (${role})`, /permission denied/.test(f.e ?? ""), f.e ?? "EXÉCUTÉE"); }
for (const t of ["pool_periods", "pool_payouts"]) { const r = await as(B, "authenticated", t === "pool_periods" ? "insert into public.pool_periods(month) values ('2026-11')" : "insert into public.pool_payouts(month,user_id,rank) values ('2026-11',auth.uid(),1)"); ok(`un membre ne peut pas écrire ${t}`, !!r.e); }
const q = (await db.query("insert into public.inquiries(property_id,seller_id,sender_id,sender_name,sender_email,kind) values ($1,$2,$3,'Marc','m@example.com','contact') returning id", [P, A, B])).rows[0].id;
await db.query("insert into public.inquiry_events(inquiry_id,actor_id,kind,data) values ($1,$2,'note','{}'),($1,$2,'creee','{}')", [q, A]);
ok("note : visible du vendeur", (await as(A, "authenticated", "select kind from public.inquiry_events where kind='note'")).r?.rows.length === 1);
ok("note : invisible de l'acheteur", (await as(B, "authenticated", "select kind from public.inquiry_events where kind='note'")).r?.rows.length === 0);
ok("le reste du journal : visible de l'acheteur", (await as(B, "authenticated", "select kind from public.inquiry_events where kind='creee'")).r?.rows.length === 1);
/* Modération (023). */
const sees = async (uid, role) => (await as(uid, role, "select id from public.properties where id=$1", [P])).r?.rows.length;
ok("annonce en ligne : visible d'un visiteur", (await sees(null, "anon")) === 1);
ok("un membre ne peut pas retirer une annonce", !!(await as(B, "authenticated", "insert into public.listing_withdrawals(property_id,reason) values ($1,'arnaque')", [P])).e);
await db.query("insert into public.listing_withdrawals(property_id,reason,note) values ($1,'arnaque','Papiers demandés')", [P]);
ok("retirée : invisible d'un visiteur et d'un membre", (await sees(null, "anon")) === 0 && (await sees(B, "authenticated")) === 0);
ok("retirée : son propriétaire la voit encore", (await sees(A, "authenticated")) === 1);
ok("retirée : le propriétaire ne peut pas la remettre en ligne", !!(await as(A, "authenticated", "delete from public.listing_withdrawals where property_id=$1", [P])).e);
ok("retirée : motif et message illisibles par l'API", !!(await as(B, "authenticated", "select reason, note from public.listing_withdrawals")).e);
await db.query("delete from public.listing_withdrawals"); ok("remise en ligne : de nouveau visible", (await sees(null, "anon")) === 1);
await db.exec(`delete from public.settlements; delete from auth.users where id='${A}'`);
const kept = (await db.query("select payer_id, payer_name, amount_chf from public.edome_invoices")).rows; ok("la facture survit au compte supprimé", kept.length === 1 && kept[0].payer_id === null && kept[0].payer_name === "Sophie Test");
const use = async (k, l, g) => (await db.query("select public.consume_ai_quota($1,'2026-12',$2,$3) v", [k, l, g])).rows[0].v;
ok("quota IA : 1, 2, puis refus du membre", (await use("user:a", 2, 10)) === 1 && (await use("user:a", 2, 10)) === 2 && (await use("user:a", 2, 10)) === -1);
ok("quota IA : plafond de la plateforme", (await use("user:b", 2, 3)) === 1 && (await use("user:c", 2, 3)) === -2);
await db.query("select public.refund_ai_quota('user:a','2026-12')"); ok("quota IA : une réponse ratée est rendue", (await use("user:a", 2, 10)) === 2);
ok("quota IA : fermé aux membres", /permission denied/.test((await as(B, "authenticated", "select public.consume_ai_quota('user:b','2026-12',999,999)")).e ?? "") && !(await as(B, "authenticated", "select * from public.ai_usage")).r?.rows.length);
// Fonctions « security definer » exécutables par un anonyme (hors déclencheurs).
const open = (await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and p.prorettype <> 'trigger'::regtype and has_function_privilege('anon', p.oid, 'execute')")).rows.map((r) => r.proname);
ok("aucune fonction privilégiée ouverte aux anonymes", open.length === 0, open.join(", "));
const norls = (await db.query("select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and not relrowsecurity")).rows.map((r) => r.relname);
ok("RLS active sur toutes les tables", norls.length === 0, norls.join(", "));
console.log(fails ? `${fails} échec(s)` : "SQL : tout est vérifié");
