-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  019 — FACTURES E-DOME : la part de 12 %, encaissée par QR-facture        ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  Quand un règlement passe à « confirmed » (le vendeur a payé l'apporteur ║
-- ║  et l'apporteur l'a confirmé), la part d'E-Dome (`fee_chf`) devient due  ║
-- ║  par le vendeur (payeur). Une facture est créée automatiquement :        ║
-- ║   · numéro ED-AAAA-000001, référence de créancier ISO 11649 calculée     ║
-- ║     par le code à partir de `ref_body` (src/lib/qr-bill.ts) ;            ║
-- ║   · échéance à 30 jours ; statut emise → payee (ou annulee) ;            ║
-- ║   · E-Dome ne détient toujours aucun fonds de tiers : seule SA part      ║
-- ║     est facturée, à son nom.                                             ║
-- ║  Lecture : le vendeur concerné. Écriture : serveur seulement (clé de     ║
-- ║  service) — le pointage du paiement se fait dans /admin/factures.        ║
-- ║  Idempotent. Rattrapage des règlements déjà confirmés en fin de fichier. ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create sequence if not exists public.edome_invoice_seq;

create table if not exists public.edome_invoices (
  id             uuid primary key default gen_random_uuid(),
  number         text not null unique,
  ref_body       text not null unique check (ref_body ~ '^[A-Z0-9]{1,21}$'),
  -- Une facture se garde 10 ans (art. 958f CO) : elle survit à la
  -- suppression du règlement ou du compte, avec le nom du payeur figé.
  settlement_id  uuid unique references public.settlements (id) on delete set null,
  payer_id       uuid references public.profiles (id) on delete set null,
  payer_name     text not null default '',
  label          text not null default '',
  amount_chf     numeric not null check (amount_chf > 0),
  status         text not null default 'emise' check (status in ('emise', 'payee', 'annulee')),
  issued_at      timestamptz not null default now(),
  due_at         timestamptz not null default (now() + interval '30 days'),
  paid_at        timestamptz,
  reminded_at    timestamptz,
  note           text not null default ''
);
create index if not exists edome_invoices_payer_idx on public.edome_invoices (payer_id, issued_at desc);
create index if not exists edome_invoices_status_idx on public.edome_invoices (status, paid_at desc);
alter table public.edome_invoices enable row level security;
drop policy if exists "edome_invoices_select_payer" on public.edome_invoices;
create policy "edome_invoices_select_payer" on public.edome_invoices
  for select using (auth.uid() = payer_id);
-- Aucune politique d'écriture : seul le serveur (clé de service) écrit.

create or replace function public.edome_invoice_for(s public.settlements)
returns void language plpgsql security definer set search_path = public as $$
declare n bigint; y text := to_char(now() at time zone 'Europe/Zurich', 'YYYY');
begin
  if coalesce(s.fee_chf, 0) <= 0 then return; end if;
  if exists (select 1 from public.edome_invoices where settlement_id = s.id) then return; end if;
  n := nextval('public.edome_invoice_seq');
  insert into public.edome_invoices (number, ref_body, settlement_id, payer_id, payer_name, label, amount_chf)
  values ('ED-' || y || '-' || lpad(n::text, 6, '0'), 'ED' || y || lpad(n::text, 6, '0'),
          s.id, s.payer_id,
          coalesce((select trim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')) from public.profiles where id = s.payer_id), ''),
          left(coalesce(s.label, ''), 140), s.fee_chf)
  on conflict (settlement_id) do nothing;
end $$;

-- JAMAIS appelable par l'API (/rpc) : Supabase donne par défaut le droit
-- d'exécution à tous, et n'importe qui aurait pu créer une fausse facture.
revoke all on function public.edome_invoice_for(public.settlements) from public, anon, authenticated;

create or replace function public.invoice_on_settlement_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    perform public.edome_invoice_for(new);
  end if;
  return new;
end $$;
drop trigger if exists invoice_on_settlement_confirmed on public.settlements;
create trigger invoice_on_settlement_confirmed after update on public.settlements
  for each row execute function public.invoice_on_settlement_confirmed();

-- Rattrapage : une facture pour chaque règlement déjà confirmé.
do $$
declare r public.settlements;
begin
  for r in select * from public.settlements where status = 'confirmed' order by confirmed_at nulls last loop
    perform public.edome_invoice_for(r);
  end loop;
end $$;
