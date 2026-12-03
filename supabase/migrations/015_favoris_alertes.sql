-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 015 : FAVORIS ET ALERTES DE RECHERCHE                 ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après schema.sql. Idempotente (peut être rejouée).            ║
-- ║  1. favorites        les biens enregistrés par un membre (cœur).          ║
-- ║     Pas de clé étrangère vers properties : un bien supprimé reste dans   ║
-- ║     la liste, signalé « retiré » (le dernier titre connu est gardé).     ║
-- ║  2. saved_searches   les alertes de recherche : un jeu de filtres de     ║
-- ║     l'Explorer (src/lib/explorer-params.ts, normalisés par              ║
-- ║     src/lib/alerts.ts), une fréquence d'e-mail, des repères de date     ║
-- ║     (dernier e-mail, dernière visite). Au plus 10 par compte.            ║
-- ║  RLS : chacun ne voit et ne gère que les siens. Les e-mails d'alerte    ║
-- ║  sont envoyés par /api/cron/alertes (clé de service, secret CRON_SECRET).║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Favoris ─────────────────────────────────────────────────────────────
create table if not exists public.favorites (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  -- Pas de clé étrangère : si le bien est supprimé, le favori reste et la
  -- page /favoris l'indique « retiré ».
  property_id     uuid not null,
  -- Dernier titre connu, rempli par le déclencheur ci-dessous (jamais par
  -- le navigateur) : sert seulement quand le bien n'existe plus.
  property_title  text check (property_title is null or char_length(property_title) <= 200),
  created_at      timestamptz not null default now(),
  primary key (user_id, property_id)
);
create index if not exists favorites_user_idx     on public.favorites (user_id, created_at desc);
create index if not exists favorites_property_idx on public.favorites (property_id);

alter table public.favorites enable row level security;
drop policy if exists "favorites_select_own" on public.favorites;
create policy "favorites_select_own" on public.favorites
  for select using (auth.uid() = user_id);
drop policy if exists "favorites_insert_own" on public.favorites;
create policy "favorites_insert_own" on public.favorites
  for insert with check (auth.uid() = user_id);
drop policy if exists "favorites_delete_own" on public.favorites;
create policy "favorites_delete_own" on public.favorites
  for delete using (auth.uid() = user_id);
-- Pas de politique UPDATE : un favori s'ajoute ou se retire, il ne se modifie pas.

-- À l'ajout : le bien doit exister (on recopie son titre) ; 500 favoris au
-- plus par compte, pour borner les abus.
create or replace function public.guard_favorite()
returns trigger language plpgsql set search_path = public as $$
declare
  t text;
begin
  select title into t from public.properties where id = new.property_id;
  if t is null then
    raise exception 'favori : bien introuvable';
  end if;
  new.property_title := left(t, 200);
  if (select count(*) from public.favorites where user_id = new.user_id) >= 500 then
    raise exception 'favori : limite de 500 favoris atteinte';
  end if;
  return new;
end $$;
drop trigger if exists guard_favorite on public.favorites;
create trigger guard_favorite before insert on public.favorites
  for each row execute function public.guard_favorite();

-- ── 2. Alertes de recherche ────────────────────────────────────────────────
create table if not exists public.saved_searches (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  label             text not null check (char_length(label) between 1 and 80),
  -- Filtres normalisés de l'Explorer (q, tx, type, max, ch, pieces,
  -- commission, ville), en chaînes : un objet JSON, jamais autre chose.
  params            jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object'),
  frequency         text not null default 'quotidienne' check (frequency in ('instantanee', 'quotidienne')),
  active            boolean not null default true,
  -- Dernier e-mail envoyé (repère des « nouveaux biens » pour l'e-mail).
  last_notified_at  timestamptz,
  -- Dernière visite des résultats (repère du compteur dans l'application).
  last_seen_at      timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists saved_searches_user_idx   on public.saved_searches (user_id, created_at desc);
create index if not exists saved_searches_active_idx on public.saved_searches (frequency) where active;
-- La même recherche deux fois pour le même compte n'a pas de sens.
create unique index if not exists saved_searches_unique_params on public.saved_searches (user_id, params);

alter table public.saved_searches enable row level security;
drop policy if exists "saved_searches_select_own" on public.saved_searches;
create policy "saved_searches_select_own" on public.saved_searches
  for select using (auth.uid() = user_id);
drop policy if exists "saved_searches_insert_own" on public.saved_searches;
create policy "saved_searches_insert_own" on public.saved_searches
  for insert with check (auth.uid() = user_id);
drop policy if exists "saved_searches_update_own" on public.saved_searches;
create policy "saved_searches_update_own" on public.saved_searches
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "saved_searches_delete_own" on public.saved_searches;
create policy "saved_searches_delete_own" on public.saved_searches
  for delete using (auth.uid() = user_id);

-- Au plus 10 alertes par compte. Contrôlé aussi par la Server Action ; ici,
-- c'est la garantie (un appel direct à l'API ne passe pas outre).
create or replace function public.guard_saved_search_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.saved_searches where user_id = new.user_id) >= 10 then
    raise exception 'alerte : limite de 10 alertes atteinte';
  end if;
  return new;
end $$;
drop trigger if exists guard_saved_search_limit on public.saved_searches;
create trigger guard_saved_search_limit before insert on public.saved_searches
  for each row execute function public.guard_saved_search_limit();
