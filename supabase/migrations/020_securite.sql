-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  020 — DURCISSEMENT (audit de sécurité du 05.12.2026)                     ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  1. Les notes internes du vendeur (`inquiry_events.kind = 'note'`) ne    ║
-- ║     sont lisibles QUE par le vendeur. L'acheteur garde le journal des    ║
-- ║     statuts et des offres de sa demande.                                 ║
-- ║  2. Titre d'annonce limité à 160 caractères (il est repris dans des      ║
-- ║     e-mails) — contrainte NOT VALID : les annonces existantes ne sont    ║
-- ║     pas bloquées, seules les nouvelles écritures sont contrôlées.        ║
-- ║  Idempotent.                                                             ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

drop policy if exists "inquiry_events_select_parties" on public.inquiry_events;
create policy "inquiry_events_select_parties" on public.inquiry_events
  for select using (
    exists (
      select 1 from public.inquiries q
      where q.id = inquiry_id
        and (auth.uid() = q.seller_id or (auth.uid() = q.sender_id and inquiry_events.kind <> 'note'))
    )
  );

alter table public.properties drop constraint if exists properties_title_length;
alter table public.properties add constraint properties_title_length check (char_length(title) <= 160) not valid;
