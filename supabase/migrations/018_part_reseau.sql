-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  018 — LA PART DU RÉSEAU : historique mensuel de la cagnotte              ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  Chaque mois, 20 % du revenu d'E-Dome (sa part sur les règlements         ║
-- ║  confirmés) sont répartis entre les membres du classement. Le calcul      ║
-- ║  vit dans src/lib/part-reseau.ts ; la clôture mensuelle (cron             ║
-- ║  /api/cron/part-reseau) fige ici le résultat :                            ║
-- ║   · pool_periods  : un mois = revenu, report, cagnotte, empreinte         ║
-- ║   · pool_payouts  : le montant de chaque membre classé                    ║
-- ║  Lecture : les mois sont publics (transparence) ; chaque membre ne voit   ║
-- ║  que ses propres montants. Écriture : serveur uniquement (clé de service).║
-- ║  Aucun versement n'est déclenché par cette migration : le statut          ║
-- ║  « calcule » reste tant que le règlement n'est pas validé.                ║
-- ║  Idempotent.                                                              ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.pool_periods (
  month           text primary key check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  revenue_chf     numeric not null default 0 check (revenue_chf >= 0),
  carry_in_chf    numeric not null default 0 check (carry_in_chf >= 0),
  pool_chf        numeric not null default 0 check (pool_chf >= 0),
  places          integer not null default 0 check (places >= 0),
  ranked          integer not null default 0 check (ranked >= 0),
  carry_over_chf  numeric not null default 0 check (carry_over_chf >= 0),
  ranking_hash    text not null default '',
  status          text not null default 'calcule' check (status in ('calcule', 'verifie', 'verse')),
  closed_at       timestamptz not null default now(),
  verified_at     timestamptz,
  verified_by     uuid references public.profiles (id) on delete set null
);
alter table public.pool_periods enable row level security;
drop policy if exists "pool_periods_select_all" on public.pool_periods;
create policy "pool_periods_select_all" on public.pool_periods for select using (true);

create table if not exists public.pool_payouts (
  id          uuid primary key default gen_random_uuid(),
  month       text not null references public.pool_periods (month) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  rank        integer not null check (rank >= 1),
  points      numeric not null default 0,
  amount_chf  numeric not null default 0 check (amount_chf >= 0),
  capped      boolean not null default false,
  status      text not null default 'calcule' check (status in ('calcule', 'a-verser', 'reporte', 'verse', 'annule')),
  paid_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (month, user_id)
);
create index if not exists pool_payouts_user_idx on public.pool_payouts (user_id, month desc);
alter table public.pool_payouts enable row level security;
drop policy if exists "pool_payouts_select_own" on public.pool_payouts;
create policy "pool_payouts_select_own" on public.pool_payouts for select using (auth.uid() = user_id);
-- Aucune politique d'écriture : seul le serveur (clé de service) écrit.
