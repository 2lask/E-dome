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
