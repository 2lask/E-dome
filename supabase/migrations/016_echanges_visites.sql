-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 016 : ÉCHANGES ACHETEUR ↔ PROPRIÉTAIRE ET VISITES     ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 002 (demandes) et 010. Idempotente.                     ║
-- ║                                                                          ║
-- ║  1. Un FIL DE MESSAGES dans chaque demande, entre le vendeur et          ║
-- ║     l'acheteur QUI A UN COMPTE (inquiries.sender_id). L'apporteur n'y a  ║
-- ║     JAMAIS accès (nLPD, cohérent avec 010) : la fonction de partie ne    ║
-- ║     regarde que seller_id et sender_id.                                   ║
-- ║  2. Des CRÉNEAUX DE VISITE : le vendeur en propose (3 futurs au plus),   ║
-- ║     l'acheteur en accepte un (les autres sont déclinés), chacun peut     ║
-- ║     annuler. Accepter fait passer la demande à « visite » si elle était  ║
-- ║     avant, sans jamais écraser une étape plus avancée.                    ║
-- ║  Temps réel activé sur les deux tables (filtré par la RLS).              ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ╭──────────────────────────────────────────────────────────────────────────╮
-- │ 1. Partie à une demande : le vendeur, ou l'expéditeur connecté            │
-- ╰──────────────────────────────────────────────────────────────────────────╯
-- Security definer (comme is_link_party en 012) : évite que la politique
-- dépende de la RLS de `inquiries`, et ne renvoie qu'un booléen.
create or replace function public.is_inquiry_party(q uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.inquiries i
    where i.id = q
      and auth.uid() is not null
      and (i.seller_id = auth.uid() or i.sender_id = auth.uid())
  );
$$;
revoke execute on function public.is_inquiry_party(uuid) from public, anon;
grant execute on function public.is_inquiry_party(uuid) to authenticated;

-- Le fil n'existe que si l'acheteur a un compte (sinon personne ne lirait
-- les réponses du vendeur : il répond par e-mail ou téléphone).
create or replace function public.inquiry_has_buyer_account(q uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.inquiries i where i.id = q and i.sender_id is not null);
$$;
revoke execute on function public.inquiry_has_buyer_account(uuid) from public, anon;
grant execute on function public.inquiry_has_buyer_account(uuid) to authenticated;

-- ╭──────────────────────────────────────────────────────────────────────────╮
-- │ 2. FIL DE MESSAGES                                                        │
-- ╰──────────────────────────────────────────────────────────────────────────╯
create table if not exists public.inquiry_messages (
  id          uuid primary key default gen_random_uuid(),
  inquiry_id  uuid not null references public.inquiries (id) on delete cascade,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists inquiry_messages_inquiry_idx on public.inquiry_messages (inquiry_id, created_at);
alter table public.inquiry_messages enable row level security;

drop policy if exists "inquiry_messages_select" on public.inquiry_messages;
create policy "inquiry_messages_select" on public.inquiry_messages
  for select using (public.is_inquiry_party(inquiry_id));

drop policy if exists "inquiry_messages_insert" on public.inquiry_messages;
create policy "inquiry_messages_insert" on public.inquiry_messages
  for insert with check (
    sender_id = auth.uid()
    and read_at is null
    and public.is_inquiry_party(inquiry_id)
    and public.inquiry_has_buyer_account(inquiry_id)
  );
-- Ni modification ni suppression par les membres : l'échange fait foi.

-- Marquer comme lus les messages REÇUS dans une demande (seul changement permis).
create or replace function public.mark_inquiry_messages_read(q uuid)
returns void
language sql security definer set search_path = public as $$
  update public.inquiry_messages
     set read_at = now()
   where inquiry_id = q and sender_id <> auth.uid() and read_at is null
     and public.is_inquiry_party(q);
$$;
revoke execute on function public.mark_inquiry_messages_read(uuid) from public, anon;
grant execute on function public.mark_inquiry_messages_read(uuid) to authenticated;

-- ╭──────────────────────────────────────────────────────────────────────────╮
-- │ 3. CRÉNEAUX DE VISITE                                                     │
-- ╰──────────────────────────────────────────────────────────────────────────╯
create table if not exists public.visit_slots (
  id            uuid primary key default gen_random_uuid(),
  inquiry_id    uuid not null references public.inquiries (id) on delete cascade,
  starts_at     timestamptz not null,
  duration_min  integer not null default 30 check (duration_min in (30, 45, 60)),
  status        text not null default 'propose'
                check (status in ('propose', 'accepte', 'decline', 'annule')),
  proposed_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  -- Date de la décision (acceptation, refus automatique ou annulation).
  decided_at    timestamptz
);
create index if not exists visit_slots_inquiry_idx on public.visit_slots (inquiry_id, starts_at);
alter table public.visit_slots enable row level security;

drop policy if exists "visit_slots_select" on public.visit_slots;
create policy "visit_slots_select" on public.visit_slots
  for select using (public.is_inquiry_party(inquiry_id));

-- Seul le VENDEUR propose, pour un acheteur qui a un compte, un créneau
-- FUTUR, sur une demande encore ouverte. La limite de 3 est au déclencheur.
drop policy if exists "visit_slots_insert_seller" on public.visit_slots;
create policy "visit_slots_insert_seller" on public.visit_slots
  for insert with check (
    proposed_by = auth.uid()
    and status = 'propose'
    and decided_at is null
    and starts_at > now()
    and public.inquiry_has_buyer_account(inquiry_id)
    and exists (
      select 1 from public.inquiries i
      where i.id = inquiry_id and i.seller_id = auth.uid() and i.status not in ('conclue', 'fermee')
    )
  );
-- AUCUNE politique de mise à jour ni de suppression : accepter et annuler
-- passent par les fonctions ci-dessous, qui contrôlent qui fait quoi.

-- Au plus 3 créneaux proposés et futurs par demande (verrou sur la demande :
-- deux insertions simultanées ne dépassent pas la limite).
create or replace function public.guard_visit_slot_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform 1 from public.inquiries where id = new.inquiry_id for update;
  select count(*) into n from public.visit_slots
   where inquiry_id = new.inquiry_id and status = 'propose' and starts_at > now();
  if n >= 3 then
    raise exception 'creneaux : 3 creneaux proposes au plus';
  end if;
  return new;
end $$;

drop trigger if exists guard_visit_slot_insert on public.visit_slots;
create trigger guard_visit_slot_insert before insert on public.visit_slots
  for each row execute function public.guard_visit_slot_insert();

-- L'ACHETEUR connecté accepte un créneau proposé et futur : les autres
-- créneaux proposés sont déclinés, et la demande passe à « visite » si elle
-- était à « nouvelle » ou « en cours » (jamais de retour en arrière).
create or replace function public.accept_visit_slot(s uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select vs.id, vs.inquiry_id, vs.status, vs.starts_at, i.sender_id, i.status as inquiry_status
    into v
    from public.visit_slots vs join public.inquiries i on i.id = vs.inquiry_id
   where vs.id = s
   for update of vs;
  if not found or v.sender_id is null or v.sender_id <> auth.uid() then
    raise exception 'creneaux : introuvable';
  end if;
  if v.status <> 'propose' or v.starts_at <= now() then
    raise exception 'creneaux : plus disponible';
  end if;
  if v.inquiry_status in ('conclue', 'fermee') then
    raise exception 'creneaux : demande close';
  end if;

  update public.visit_slots set status = 'accepte', decided_at = now() where id = s;
  update public.visit_slots set status = 'decline', decided_at = now()
   where inquiry_id = v.inquiry_id and id <> s and status = 'propose';
  update public.inquiries set status = 'visite'
   where id = v.inquiry_id and status in ('nouvelle', 'en-cours');
end $$;
revoke execute on function public.accept_visit_slot(uuid) from public, anon;
grant execute on function public.accept_visit_slot(uuid) to authenticated;

-- Chacune des deux parties peut annuler un créneau proposé ou accepté.
-- L'étape de la demande ne change pas (le vendeur la règle lui-même).
create or replace function public.cancel_visit_slot(s uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select vs.id, vs.inquiry_id, vs.status into v from public.visit_slots vs where vs.id = s for update;
  if not found or not public.is_inquiry_party(v.inquiry_id) then
    raise exception 'creneaux : introuvable';
  end if;
  if v.status not in ('propose', 'accepte') then
    raise exception 'creneaux : deja decide';
  end if;
  update public.visit_slots set status = 'annule', decided_at = now() where id = s;
end $$;
revoke execute on function public.cancel_visit_slot(uuid) from public, anon;
grant execute on function public.cancel_visit_slot(uuid) to authenticated;

-- ╭──────────────────────────────────────────────────────────────────────────╮
-- │ 4. Temps réel                                                             │
-- ╰──────────────────────────────────────────────────────────────────────────╯
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'inquiry_messages') then
      alter publication supabase_realtime add table public.inquiry_messages;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'visit_slots') then
      alter publication supabase_realtime add table public.visit_slots;
    end if;
  end if;
end $$;

-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  FIN. Vérification : npm run db:check → ligne 016 « OK ».                 ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
