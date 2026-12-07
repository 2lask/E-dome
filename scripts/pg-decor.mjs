/* Un Postgres jetable en mémoire (PGlite), avec le décor minimal de Supabase :
   rôles, droits par défaut, schémas auth et storage. Partagé par test-sql.mjs
   et local-supabase.mjs. PGlite n'est pas une dépendance du projet. */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const DECOR = `
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage; create schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', banned_until timestamptz, email_confirmed_at timestamptz, created_at timestamptz default now());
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
`;

export async function openDb(pgliteDir) {
  const { PGlite } = await import(pathToFileURL(resolve(pgliteDir, "node_modules/@electric-sql/pglite/dist/index.js")).href);
  const db = await PGlite.create();
  await db.exec(DECOR);
  return db;
}

/** Joue un fichier SQL du dépôt (les extensions n'existent pas dans PGlite). */
export const runSql = (db, file) => db.exec(readFileSync(file, "utf8").replace(/create extension[^;]*;/gi, ""));

/** Dans l'ordre d'une vraie installation. */
export const SQL_FILES = ["supabase/schema.sql", "supabase/leads.sql", "supabase/APPLIQUER-TOUT.sql"];
