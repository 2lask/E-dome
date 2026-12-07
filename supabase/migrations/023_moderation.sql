-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  023 — MODÉRATION : retirer une annonce du site                           ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  Jusqu'ici, l'équipe pouvait traiter un signalement, mais pas enlever    ║
-- ║  l'annonce. Une ligne dans `listing_withdrawals` la rend INVISIBLE de    ║
-- ║  tous, API comprise (RLS), sauf de son propriétaire, qui voit pourquoi.  ║
-- ║  Rien n'est effacé : la décision est réversible et la preuve conservée.  ║
-- ║  Écriture : serveur seulement (clé de service), depuis /admin/confiance. ║
-- ║  Idempotent.                                                              ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.listing_withdrawals (
  property_id       uuid primary key references public.properties (id) on delete cascade,
  reason            text not null
                    check (reason in ('arnaque', 'fausse-annonce', 'deja-vendu', 'contenu-inapproprie', 'prix-trompeur', 'autre')),
  -- Message au propriétaire (ce qu'il doit corriger).
  note              text not null default '' check (char_length(note) <= 500),
  -- Le compte du propriétaire a été suspendu par la même décision.
  account_suspended boolean not null default false,
  withdrawn_by      uuid references public.profiles (id) on delete set null,
  withdrawn_at      timestamptz not null default now()
);
alter table public.listing_withdrawals enable row level security;

-- La règle de lecture des biens consulte cette table : les membres n'ont droit
-- qu'à la colonne `property_id`, jamais au motif ni au message.
revoke all on public.listing_withdrawals from anon, authenticated;
grant select (property_id) on public.listing_withdrawals to anon, authenticated;
drop policy if exists "listing_withdrawals_read_ids" on public.listing_withdrawals;
create policy "listing_withdrawals_read_ids" on public.listing_withdrawals for select using (true);

-- Lecture publique des biens : tous, sauf ceux retirés par l'équipe. Le
-- propriétaire garde l'accès au sien par `properties_write_own` (for all).
drop policy if exists "properties_read_all" on public.properties;
create policy "properties_read_all" on public.properties for select
  using (not exists (select 1 from public.listing_withdrawals w where w.property_id = properties.id));

-- ── Compte suspendu : plus aucune écriture, tout de suite ───────────────────
-- Suspendre un compte empêche une nouvelle connexion, mais une session déjà
-- ouverte reste valable jusqu'à une heure : assez pour écrire encore à ses
-- victimes. Une règle RESTRICTIVE (elle s'ajoute à toutes les autres) refuse
-- donc chaque écriture d'un compte suspendu, sur toutes les tables.
-- La fonction ne répond que pour l'appelant, jamais pour quelqu'un d'autre.
create or replace function public.my_account_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from auth.users u where u.id = auth.uid() and u.banned_until > now())
$$;
revoke all on function public.my_account_active() from public, anon;
grant execute on function public.my_account_active() to authenticated, service_role;

do $$
declare t text;
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity loop
    execute format('drop policy if exists "compte_actif_insert" on public.%I', t);
    execute format('drop policy if exists "compte_actif_update" on public.%I', t);
    execute format('drop policy if exists "compte_actif_delete" on public.%I', t);
    execute format('create policy "compte_actif_insert" on public.%I as restrictive for insert to authenticated with check ((select public.my_account_active()))', t);
    execute format('create policy "compte_actif_update" on public.%I as restrictive for update to authenticated using ((select public.my_account_active()))', t);
    execute format('create policy "compte_actif_delete" on public.%I as restrictive for delete to authenticated using ((select public.my_account_active()))', t);
  end loop;
end $$;
