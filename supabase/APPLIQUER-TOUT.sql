-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — TOUTES LES MIGRATIONS EN UN SEUL FICHIER                        ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  1. Supabase → SQL Editor → New query                                     ║
-- ║  2. Coller TOUT ce fichier → Run                                          ║
-- ║  3. Vérifier : npm run db:check                                           ║
-- ║  Idempotent : peut être rejoué sans risque. Fichier GÉNÉRÉ par            ║
-- ║  scripts/build-migrations.mjs — modifier les migrations, pas ce fichier.  ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
-- Contenu : 002_demandes.sql, 003_storage.sql, 004_recherches.sql, 005_dossier.sql, 006_agences.sql, 007_demenagement.sql, 008_reglements.sql, 009_apport.sql, 010_parcours_vente.sql, 011_sources_trafic.sql, 012_messages_apport.sql, 013_format_suisse.sql, 014_confiance.sql, 015_favoris_alertes.sql, 016_echanges_visites.sql, 017_geolocalisation.sql, 018_part_reseau.sql, 019_factures.sql, 020_securite.sql, 021_vie_privee.sql, 022_quota_ia.sql, 023_moderation.sql

-- ════════ 002_demandes.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 002 : les DEMANDES et la mise en relation sécurisée  ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter UNE fois dans Supabase → SQL Editor → New query → Run,       ║
-- ║  après `schema.sql`. Idempotente : réexécutable sans casse.              ║
-- ║  Voir REBUILD.md §3.4.                                                   ║
-- ║                                                                          ║
-- ║  1. CORRIGE une faille : un apporteur pouvait passer lui-même sa mise    ║
-- ║     en relation en « acceptée » (la prime devenait due sans le vendeur). ║
-- ║  2. Mise en relation honnête : description anonyme → le vendeur accepte  ║
-- ║     (prime due, montant FIGÉ) → les coordonnées sont révélées.           ║
-- ║  3. DEMANDES : une boîte unique (contact, visite, apport) avec un        ║
-- ║     historique horodaté — la preuve de « qui a amené qui, quand ».       ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ╭──────────────────────────────────────────────────────────────────────────╮
-- │ 1. INTRODUCTIONS — droits resserrés, montant figé, décision horodatée     │
-- ╰──────────────────────────────────────────────────────────────────────────╯
alter table public.introductions add column if not exists amount_chf    numeric;
alter table public.introductions add column if not exists property_id   uuid references public.properties (id) on delete cascade;
alter table public.introductions add column if not exists decided_at    timestamptz;

-- L'ancienne politique « tout participant peut tout faire » est retirée.
drop policy if exists "introductions_participants" on public.introductions;

drop policy if exists "introductions_select_participants" on public.introductions;
create policy "introductions_select_participants" on public.introductions
  for select using (auth.uid() in (apporteur_id, seller_id));

-- L'apporteur crée une mise en relation PROPOSÉE, sur une prime ACTIVE d'un
-- autre que lui.
drop policy if exists "introductions_insert_apporteur" on public.introductions;
create policy "introductions_insert_apporteur" on public.introductions
  for insert with check (
    auth.uid() = apporteur_id
    and status = 'proposee'
    and apporteur_id <> seller_id
    and exists (
      select 1 from public.primes p
      where p.id = prime_id and p.seller_id = introductions.seller_id and p.active
    )
  );

-- Seul le VENDEUR décide.
drop policy if exists "introductions_update_seller" on public.introductions;
create policy "introductions_update_seller" on public.introductions
  for update using (auth.uid() = seller_id) with check (auth.uid() = seller_id);

-- À la création : on FIGE le montant de la prime et le bien (une prime
-- modifiée plus tard ne change pas ce qui était promis).
create or replace function public.snapshot_introduction()
returns trigger language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select amount_chf, property_id into p from public.primes where id = new.prime_id;
  new.amount_chf  := p.amount_chf;
  new.property_id := p.property_id;
  new.decided_at  := null;
  return new;
end $$;

drop trigger if exists snapshot_introduction on public.introductions;
create trigger snapshot_introduction before insert on public.introductions
  for each row execute function public.snapshot_introduction();

-- À la mise à jour : seuls le statut et sa date bougent ; une décision est
-- définitive (« contestée » réservée à l'administration, clé de service).
create or replace function public.guard_introduction_update()
returns trigger language plpgsql as $$
begin
  if new.prime_id is distinct from old.prime_id
     or new.apporteur_id is distinct from old.apporteur_id
     or new.seller_id is distinct from old.seller_id
     or new.contact_label is distinct from old.contact_label
     or new.amount_chf is distinct from old.amount_chf
     or new.property_id is distinct from old.property_id
     or new.created_at is distinct from old.created_at then
    raise exception 'introduction : champ immuable';
  end if;
  if new.status not in ('proposee', 'acceptee', 'refusee', 'contestee') then
    raise exception 'introduction : statut invalide';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'proposee' and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'introduction : décision déjà prise';
    end if;
    if new.status = 'contestee' and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'introduction : contestation réservée à l''administration';
    end if;
    new.decided_at := now();
  end if;
  return new;
end $$;

drop trigger if exists guard_introduction_update on public.introductions;
create trigger guard_introduction_update before update on public.introductions
  for each row execute function public.guard_introduction_update();

-- ╭──────────────────────────────────────────────────────────────────────────╮
-- │ 2. COORDONNÉES APPORTÉES — révélées au vendeur APRÈS acceptation          │
-- ╰──────────────────────────────────────────────────────────────────────────╯
-- Séparées de `introductions` : la RLS est par ligne, pas par colonne. Ainsi
-- un vendeur ne peut PAS lire les coordonnées avant d'avoir accepté (pas de
-- contournement de l'apporteur), même en interrogeant l'API directement.
create table if not exists public.introduction_contacts (
  introduction_id   uuid primary key references public.introductions (id) on delete cascade,
  contact_name      text not null,
  contact_email     text,
  contact_phone     text,
  -- La personne apportée a accepté d'être mise en relation (nLPD).
  consent_confirmed boolean not null default false,
  created_at        timestamptz not null default now(),
  check (contact_email is not null or contact_phone is not null)
);
alter table public.introduction_contacts enable row level security;

drop policy if exists "intro_contacts_select" on public.introduction_contacts;
create policy "intro_contacts_select" on public.introduction_contacts
  for select using (
    exists (
      select 1 from public.introductions i
      where i.id = introduction_id
        and (
          i.apporteur_id = auth.uid()
          or (i.seller_id = auth.uid() and i.status = 'acceptee')
        )
    )
  );

drop policy if exists "intro_contacts_insert_apporteur" on public.introduction_contacts;
create policy "intro_contacts_insert_apporteur" on public.introduction_contacts
  for insert with check (
    consent_confirmed
    and exists (
      select 1 from public.introductions i
      where i.id = introduction_id and i.apporteur_id = auth.uid() and i.status = 'proposee'
    )
  );

-- ╭──────────────────────────────────────────────────────────────────────────╮
-- │ 3. DEMANDES — une boîte unique, un pipeline, un historique                │
-- ╰──────────────────────────────────────────────────────────────────────────╯
create table if not exists public.inquiries (
  id               uuid primary key default gen_random_uuid(),
  property_id      uuid not null references public.properties (id) on delete cascade,
  seller_id        uuid not null references public.profiles (id) on delete cascade,
  -- La personne qui écrit, si elle a un compte (sinon visiteur).
  sender_id        uuid references public.profiles (id) on delete set null,
  sender_name      text not null,
  sender_email     text,
  sender_phone     text,
  kind             text not null check (kind in ('contact', 'visite', 'apport')),
  message          text not null default '',
  preferred_date   date,
  status           text not null default 'nouvelle'
                   check (status in ('nouvelle', 'en-cours', 'visite', 'offre', 'conclue', 'fermee')),
  -- Si la demande vient d'une mise en relation acceptée.
  introduction_id  uuid unique references public.introductions (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (sender_email is not null or sender_phone is not null)
);
create index if not exists inquiries_seller_idx on public.inquiries (seller_id, created_at desc);
create index if not exists inquiries_sender_idx on public.inquiries (sender_id);

alter table public.inquiries enable row level security;

-- Lecture : le vendeur, et l'expéditeur s'il a un compte.
drop policy if exists "inquiries_select_parties" on public.inquiries;
create policy "inquiries_select_parties" on public.inquiries
  for select using (auth.uid() = seller_id or auth.uid() = sender_id);

-- Mise à jour (statut) : le vendeur seulement.
drop policy if exists "inquiries_update_seller" on public.inquiries;
create policy "inquiries_update_seller" on public.inquiries
  for update using (auth.uid() = seller_id) with check (auth.uid() = seller_id);

-- AUCUNE politique d'insertion : une demande naît côté serveur (action
-- validée, vendeur déduit du bien, clé de service) — jamais d'un client qui
-- choisirait lui-même le destinataire.

drop trigger if exists touch_inquiries on public.inquiries;
create trigger touch_inquiries before update on public.inquiries
  for each row execute function public.touch_updated_at();

-- Historique horodaté (création, changements de statut, notes).
create table if not exists public.inquiry_events (
  id          uuid primary key default gen_random_uuid(),
  inquiry_id  uuid not null references public.inquiries (id) on delete cascade,
  actor_id    uuid references public.profiles (id) on delete set null,
  kind        text not null check (kind in ('creee', 'statut', 'note')),
  data        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists inquiry_events_idx on public.inquiry_events (inquiry_id, created_at);

alter table public.inquiry_events enable row level security;

drop policy if exists "inquiry_events_select_parties" on public.inquiry_events;
create policy "inquiry_events_select_parties" on public.inquiry_events
  for select using (
    exists (
      select 1 from public.inquiries q
      where q.id = inquiry_id and auth.uid() in (q.seller_id, q.sender_id)
    )
  );
-- Écriture : serveur uniquement (clé de service), comme `transactions`.

-- Chaque changement de statut d'une demande est journalisé automatiquement.
create or replace function public.log_inquiry_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.inquiry_events (inquiry_id, actor_id, kind, data)
    values (new.id, auth.uid(), 'statut', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end $$;

drop trigger if exists log_inquiry_status on public.inquiries;
create trigger log_inquiry_status after update on public.inquiries
  for each row execute function public.log_inquiry_status();

-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  FIN. Vérification : Table Editor → `inquiries`, `inquiry_events`,        ║
-- ║  `introduction_contacts` doivent apparaître.                             ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ════════ 003_storage.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 003 : stockage des photos des biens                   ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  Bucket PUBLIC en lecture (les photos d'une annonce sont publiques).      ║
-- ║  AUCUNE politique d'écriture : les envois passent par des URL signées     ║
-- ║  émises côté serveur (`storage-actions.ts`), après vérification de        ║
-- ║  l'identité, dans le dossier `<id utilisateur>/`. Idempotente.            ║
-- ║                                                                          ║
-- ║  Déjà créé sur le projet actuel (2026-11-18, via l'API de stockage) ;     ║
-- ║  ce fichier sert à reproduire un nouvel environnement.                    ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'property-images',
  'property-images',
  true,
  8388608,                                   -- 8 Mo
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- ════════ 004_recherches.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 004 : RECHERCHES À RÉCOMPENSE                         ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 002. Idempotente.                                       ║
-- ║  Le côté DEMANDE du moteur de récompenses :                               ║
-- ║   · un chercheur de logement (location ou achat) ou une agence qui        ║
-- ║     cherche des vendeurs publie ce qu'il cherche + une récompense fixe ;  ║
-- ║   · n'importe qui propose (un logement, un vendeur) ;                     ║
-- ║   · l'auteur accepte (récompense due, montant FIGÉ) ou refuse (rien dû) ; ║
-- ║   · les coordonnées d'un tiers ne sont révélées qu'après acceptation.     ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Les recherches ───────────────────────────────────────────────────────
create table if not exists public.searches (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid not null references public.profiles (id) on delete cascade,
  -- logement : je cherche où habiter · vendeurs : je cherche des propriétaires vendeurs
  kind          text not null check (kind in ('logement', 'vendeurs')),
  transaction   text not null default 'location' check (transaction in ('location', 'achat')),
  city          text not null,
  area          text not null default '',
  rooms_min     numeric,
  budget_max    numeric,
  needed_by     date,
  description   text not null default '',
  reward_chf    numeric not null check (reward_chf between 50 and 3000),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists searches_city_idx on public.searches (city);
create index if not exists searches_author_idx on public.searches (author_id);
alter table public.searches enable row level security;

drop policy if exists "searches_read_active" on public.searches;
create policy "searches_read_active" on public.searches
  for select using (active or auth.uid() = author_id);
drop policy if exists "searches_write_own" on public.searches;
create policy "searches_write_own" on public.searches
  for all using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop trigger if exists touch_searches on public.searches;
create trigger touch_searches before update on public.searches
  for each row execute function public.touch_updated_at();

-- ── 2. Les propositions ─────────────────────────────────────────────────────
create table if not exists public.search_answers (
  id            uuid primary key default gen_random_uuid(),
  search_id     uuid not null references public.searches (id) on delete cascade,
  author_id     uuid not null references public.profiles (id) on delete cascade, -- qui propose
  searcher_id   uuid references public.profiles (id) on delete cascade,          -- figé
  pitch         text not null,
  property_id   uuid references public.properties (id) on delete set null,       -- annonce E-Dome éventuelle
  reward_chf    numeric,                                                          -- figé
  status        text not null default 'proposee'
                check (status in ('proposee', 'acceptee', 'refusee', 'contestee')),
  decided_at    timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists search_answers_search_idx on public.search_answers (search_id);
alter table public.search_answers enable row level security;

drop policy if exists "answers_select_parties" on public.search_answers;
create policy "answers_select_parties" on public.search_answers
  for select using (auth.uid() in (author_id, searcher_id));

drop policy if exists "answers_insert_author" on public.search_answers;
create policy "answers_insert_author" on public.search_answers
  for insert with check (
    auth.uid() = author_id
    and status = 'proposee'
    and exists (
      select 1 from public.searches s
      where s.id = search_id and s.active and s.author_id <> auth.uid()
    )
  );

drop policy if exists "answers_update_searcher" on public.search_answers;
create policy "answers_update_searcher" on public.search_answers
  for update using (auth.uid() = searcher_id) with check (auth.uid() = searcher_id);

create or replace function public.snapshot_search_answer()
returns trigger language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select author_id, reward_chf into s from public.searches where id = new.search_id;
  new.searcher_id := s.author_id;
  new.reward_chf  := s.reward_chf;
  new.decided_at  := null;
  return new;
end $$;
drop trigger if exists snapshot_search_answer on public.search_answers;
create trigger snapshot_search_answer before insert on public.search_answers
  for each row execute function public.snapshot_search_answer();

create or replace function public.guard_search_answer_update()
returns trigger language plpgsql as $$
begin
  if new.search_id is distinct from old.search_id
     or new.author_id is distinct from old.author_id
     or new.searcher_id is distinct from old.searcher_id
     or new.pitch is distinct from old.pitch
     or new.reward_chf is distinct from old.reward_chf
     or new.created_at is distinct from old.created_at then
    raise exception 'proposition : champ immuable';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'proposee' and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'proposition : décision déjà prise';
    end if;
    if new.status = 'contestee' and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'proposition : contestation réservée à l''administration';
    end if;
    new.decided_at := now();
  end if;
  return new;
end $$;
drop trigger if exists guard_search_answer_update on public.search_answers;
create trigger guard_search_answer_update before update on public.search_answers
  for each row execute function public.guard_search_answer_update();

-- ── 3. Coordonnées d'un tiers : révélées APRÈS acceptation ──────────────────
create table if not exists public.search_answer_contacts (
  answer_id         uuid primary key references public.search_answers (id) on delete cascade,
  contact_name      text not null,
  contact_email     text,
  contact_phone     text,
  consent_confirmed boolean not null default false,
  created_at        timestamptz not null default now(),
  check (contact_email is not null or contact_phone is not null)
);
alter table public.search_answer_contacts enable row level security;

drop policy if exists "answer_contacts_select" on public.search_answer_contacts;
create policy "answer_contacts_select" on public.search_answer_contacts
  for select using (
    exists (
      select 1 from public.search_answers a
      where a.id = answer_id
        and (a.author_id = auth.uid() or (a.searcher_id = auth.uid() and a.status = 'acceptee'))
    )
  );
drop policy if exists "answer_contacts_insert" on public.search_answer_contacts;
create policy "answer_contacts_insert" on public.search_answer_contacts
  for insert with check (
    consent_confirmed
    and exists (
      select 1 from public.search_answers a
      where a.id = answer_id and a.author_id = auth.uid() and a.status = 'proposee'
    )
  );

-- ════════ 005_dossier.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 005 : DOSSIER DE LOCATION RÉUTILISABLE                ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 002. Idempotente.                                       ║
-- ║  Le locataire remplit son dossier UNE fois (situation, revenu, pièces :   ║
-- ║  poursuites, salaires, identité, RC) et le joint en un clic à une demande.║
-- ║  Données sensibles :                                                      ║
-- ║   · tables lisibles par leur seul titulaire (RLS) ;                       ║
-- ║   · fichiers dans un bucket PRIVÉ, servis par URL signée de courte durée ;║
-- ║   · partage par jeton, limité à UNE demande, expirant (30 jours),         ║
-- ║     révocable ; la lecture par le destinataire passe par le serveur.      ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.rental_dossiers (
  user_id         uuid primary key references public.profiles (id) on delete cascade,
  situation       text not null default '',          -- salarie | independant | etudiant | retraite | autre
  employer        text not null default '',
  monthly_income  numeric,
  occupants       int not null default 1,
  children        int not null default 0,
  pets            boolean not null default false,
  smoker          boolean not null default false,
  permit          text not null default '',          -- suisse | C | B | L | G | autre
  intro           text not null default '',
  updated_at      timestamptz not null default now()
);
alter table public.rental_dossiers enable row level security;
drop policy if exists "dossier_own" on public.rental_dossiers;
create policy "dossier_own" on public.rental_dossiers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop trigger if exists touch_rental_dossiers on public.rental_dossiers;
create trigger touch_rental_dossiers before update on public.rental_dossiers
  for each row execute function public.touch_updated_at();

create table if not exists public.dossier_documents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('poursuites', 'salaire', 'identite', 'assurance_rc', 'autre')),
  path        text not null,                        -- chemin dans le bucket privé `dossiers`
  name        text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists dossier_documents_user_idx on public.dossier_documents (user_id);
alter table public.dossier_documents enable row level security;
drop policy if exists "dossier_docs_own" on public.dossier_documents;
create policy "dossier_docs_own" on public.dossier_documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Partage : un jeton par demande, lisible par son titulaire ; le destinataire
-- y accède via le serveur (clé de service) après vérification du jeton.
create table if not exists public.dossier_shares (
  token       text primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  property_id uuid references public.properties (id) on delete cascade,
  expires_at  timestamptz not null default (now() + interval '30 days'),
  revoked     boolean not null default false,
  views       int not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.dossier_shares enable row level security;
drop policy if exists "dossier_shares_own" on public.dossier_shares;
create policy "dossier_shares_own" on public.dossier_shares
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- La demande garde le jeton du dossier joint (le vendeur voit « Dossier joint »).
alter table public.inquiries add column if not exists dossier_token text references public.dossier_shares (token) on delete set null;

-- Bucket PRIVÉ (aucune lecture publique ; URL signées émises par le serveur).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dossiers', 'dossiers', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ════════ 006_agences.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 006 : ESPACE AGENCE (programme d'apporteurs)          ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 004. Idempotente.                                       ║
-- ║  Les agences paient déjà des apporteurs, chacune avec son programme       ║
-- ║  maison. E-Dome leur donne un programme clé en main :                     ║
-- ║   · une page publique à leur nom (/agences/<adresse>) ;                   ║
-- ║   · leurs recherches de vendeurs à récompense (table searches, 004) ;     ║
-- ║   · leurs biens avec prime (properties + primes) ;                        ║
-- ║   · le suivi des recommandations (search_answers, introductions).         ║
-- ║  Le badge « vérifiée » et la formule ne se modifient que par E-Dome       ║
-- ║  (clé de service) : une agence ne peut pas se déclarer vérifiée.          ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.agencies (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null unique references public.profiles (id) on delete cascade,
  slug          text not null unique
                check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name          text not null check (char_length(name) between 2 and 80),
  city          text not null,
  zone          text not null default '',          -- communes couvertes
  description   text not null default '',
  website       text,
  phone         text,
  public_email  text,
  uid_number    text,                               -- numéro IDE déclaré (CHE-…)
  verified      boolean not null default false,     -- contrôlé par E-Dome
  plan          text not null default 'pilote' check (plan in ('pilote', 'pro')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists agencies_city_idx on public.agencies (city);
alter table public.agencies enable row level security;

drop policy if exists "agencies_read_all" on public.agencies;
create policy "agencies_read_all" on public.agencies for select using (true);

drop policy if exists "agencies_insert_own" on public.agencies;
create policy "agencies_insert_own" on public.agencies
  for insert with check (auth.uid() = owner_id and verified = false and plan = 'pilote');

drop policy if exists "agencies_update_own" on public.agencies;
create policy "agencies_update_own" on public.agencies
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "agencies_delete_own" on public.agencies;
create policy "agencies_delete_own" on public.agencies
  for delete using (auth.uid() = owner_id);

drop trigger if exists touch_agencies on public.agencies;
create trigger touch_agencies before update on public.agencies
  for each row execute function public.touch_updated_at();

-- Badge, formule et propriétaire : immuables hors administration.
create or replace function public.guard_agency_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if new.owner_id is distinct from old.owner_id
       or new.verified is distinct from old.verified
       or new.plan is distinct from old.plan then
      raise exception 'agence : champ réservé à E-Dome';
    end if;
    -- Changer le numéro IDE retire la vérification (à refaire).
    if new.uid_number is distinct from old.uid_number then
      new.verified := false;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_agency_update on public.agencies;
create trigger guard_agency_update before update on public.agencies
  for each row execute function public.guard_agency_update();

-- ════════ 007_demenagement.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 007 : SERVICES DU DÉMÉNAGEMENT (conciergerie)         ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  Idempotente. Une personne qui remet son bail ou trouve un logement a     ║
-- ║  besoin, au même moment, d'un nettoyage de fin de bail, d'un              ║
-- ║  déménageur, d'un débarras. Elle décrit son besoin UNE fois ; E-Dome      ║
-- ║  transmet à des artisans choisis (au plus trois), avec son accord.        ║
-- ║                                                                           ║
-- ║  Phase pilote : la transmission est faite par l'équipe (conciergerie),   ║
-- ║  ce qui mesure la demande réelle avant d'ouvrir un espace artisans.       ║
-- ║  Écriture : uniquement côté serveur (clé de service). Lecture : la        ║
-- ║  personne connectée voit SES demandes ; l'administration voit tout.      ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.move_requests (
  id            uuid primary key default gen_random_uuid(),
  requester_id  uuid references public.profiles (id) on delete set null,
  name          text not null,
  email         text,
  phone         text,
  from_city     text not null,
  to_city       text not null default '',
  move_date     date,
  rooms         numeric,
  services      text[] not null
                check (cardinality(services) > 0
                   and services <@ array['nettoyage', 'demenagement', 'debarras', 'peinture', 'garde-meubles']),
  details       text not null default '',
  consent       boolean not null check (consent),
  status        text not null default 'nouvelle'
                check (status in ('nouvelle', 'transmise', 'devis', 'realisee', 'annulee')),
  admin_note    text not null default '',
  property_id   uuid references public.properties (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (email is not null or phone is not null)
);
create index if not exists move_requests_status_idx on public.move_requests (status, created_at desc);
alter table public.move_requests enable row level security;

drop policy if exists "move_requests_select_own" on public.move_requests;
create policy "move_requests_select_own" on public.move_requests
  for select using (auth.uid() is not null and auth.uid() = requester_id);
-- Aucune politique d'écriture : insertions et suivi passent par le serveur.

drop trigger if exists touch_move_requests on public.move_requests;
create trigger touch_move_requests before update on public.move_requests
  for each row execute function public.touch_updated_at();

-- ════════ 008_reglements.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 008 : RÈGLEMENTS DES PRIMES ET RÉCOMPENSES            ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 002 et 004. Idempotente.                                ║
-- ║  Chaque acceptation (mise en relation ou proposition) crée un règlement  ║
-- ║  DÛ, au montant figé : brut, part E-Dome (12 %, 3 CHF minimum), net.     ║
-- ║                                                                           ║
-- ║  Phase pilote, indépendante du prestataire de paiement :                  ║
-- ║   dû → déclaré payé (le payeur) → confirmé (l'apporteur) | contesté       ║
-- ║  Le payeur règle le NET directement à l'apporteur (TWINT ou virement) :  ║
-- ║  E-Dome ne détient jamais les fonds. La part E-Dome est enregistrée ;    ║
-- ║  son encaissement s'activera avec le prestataire agréé (Stripe Connect,  ║
-- ║  Payrexx…), qui remplacera seulement l'étape « payer ».                   ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Coordonnées de versement (chacun les siennes) ───────────────────────
create table if not exists public.payout_profiles (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  holder_name  text not null default '',
  iban         text,
  twint_phone  text,
  updated_at   timestamptz not null default now()
);
alter table public.payout_profiles enable row level security;
drop policy if exists "payout_own" on public.payout_profiles;
create policy "payout_own" on public.payout_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Le payeur d'un règlement en cours les lit par le serveur (clé de service),
-- après contrôle : aucune lecture directe par un tiers.

-- ── 2. Les règlements ──────────────────────────────────────────────────────
create table if not exists public.settlements (
  id            uuid primary key default gen_random_uuid(),
  source_kind   text not null check (source_kind in ('introduction', 'answer')),
  source_id     uuid not null,
  payer_id      uuid not null references public.profiles (id) on delete cascade,
  payee_id      uuid not null references public.profiles (id) on delete cascade,
  label         text not null default '',
  gross_chf     numeric not null check (gross_chf >= 0),
  fee_chf       numeric not null check (fee_chf >= 0),
  net_chf       numeric not null check (net_chf >= 0),
  status        text not null default 'due' check (status in ('due', 'declared', 'confirmed', 'disputed')),
  method        text check (method in ('twint', 'virement', 'autre')),
  declared_at   timestamptz,
  confirmed_at  timestamptz,
  created_at    timestamptz not null default now(),
  unique (source_kind, source_id)
);
create index if not exists settlements_payer_idx on public.settlements (payer_id, status);
create index if not exists settlements_payee_idx on public.settlements (payee_id, status);
alter table public.settlements enable row level security;

drop policy if exists "settlements_select_parties" on public.settlements;
create policy "settlements_select_parties" on public.settlements
  for select using (auth.uid() in (payer_id, payee_id));
drop policy if exists "settlements_update_parties" on public.settlements;
create policy "settlements_update_parties" on public.settlements
  for update using (auth.uid() in (payer_id, payee_id)) with check (auth.uid() in (payer_id, payee_id));
-- Aucune insertion directe : seuls les déclencheurs ci-dessous créent un règlement.

-- Transitions autorisées et montants immuables.
create or replace function public.guard_settlement_update()
returns trigger language plpgsql as $$
declare is_admin boolean := coalesce(auth.role(), '') = 'service_role';
begin
  if new.source_kind is distinct from old.source_kind or new.source_id is distinct from old.source_id
     or new.payer_id is distinct from old.payer_id or new.payee_id is distinct from old.payee_id
     or new.gross_chf is distinct from old.gross_chf or new.fee_chf is distinct from old.fee_chf
     or new.net_chf is distinct from old.net_chf or new.label is distinct from old.label
     or new.created_at is distinct from old.created_at then
    raise exception 'règlement : champ immuable';
  end if;
  if new.status is distinct from old.status and not is_admin then
    if old.status = 'due' and new.status = 'declared' and auth.uid() = old.payer_id then
      new.declared_at := now();
    elsif old.status = 'declared' and new.status in ('confirmed', 'disputed') and auth.uid() = old.payee_id then
      if new.status = 'confirmed' then new.confirmed_at := now(); end if;
    else
      raise exception 'règlement : transition non autorisée';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_settlement_update on public.settlements;
create trigger guard_settlement_update before update on public.settlements
  for each row execute function public.guard_settlement_update();

-- Part E-Dome : 12 %, 3 CHF minimum, jamais plus que le montant (même règle
-- que `apporteurNetChf` dans le code).
create or replace function public.edome_fee_chf(gross numeric)
returns numeric language sql immutable as $$
  select least(greatest(round(gross * 100 * 0.12), 300), round(gross * 100)) / 100.0
$$;

-- ── 3. Création automatique à l'acceptation ────────────────────────────────
create or replace function public.settle_on_introduction()
returns trigger language plpgsql security definer set search_path = public as $$
declare g numeric;
begin
  if new.status = 'acceptee' and old.status is distinct from 'acceptee' then
    g := coalesce(new.amount_chf, 0);
    insert into public.settlements (source_kind, source_id, payer_id, payee_id, label, gross_chf, fee_chf, net_chf)
    values ('introduction', new.id, new.seller_id, new.apporteur_id, left(new.contact_label, 140),
            g, public.edome_fee_chf(g), g - public.edome_fee_chf(g))
    on conflict (source_kind, source_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists settle_on_introduction on public.introductions;
create trigger settle_on_introduction after update on public.introductions
  for each row execute function public.settle_on_introduction();

create or replace function public.settle_on_answer()
returns trigger language plpgsql security definer set search_path = public as $$
declare g numeric;
begin
  if new.status = 'acceptee' and old.status is distinct from 'acceptee' then
    g := coalesce(new.reward_chf, 0);
    insert into public.settlements (source_kind, source_id, payer_id, payee_id, label, gross_chf, fee_chf, net_chf)
    values ('answer', new.id, new.searcher_id, new.author_id, left(new.pitch, 140),
            g, public.edome_fee_chf(g), g - public.edome_fee_chf(g))
    on conflict (source_kind, source_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists settle_on_answer on public.search_answers;
create trigger settle_on_answer after update on public.search_answers
  for each row execute function public.settle_on_answer();

-- ── 4. Rattrapage : les acceptations déjà faites ───────────────────────────
insert into public.settlements (source_kind, source_id, payer_id, payee_id, label, gross_chf, fee_chf, net_chf)
select 'introduction', i.id, i.seller_id, i.apporteur_id, left(i.contact_label, 140),
       coalesce(i.amount_chf, 0), public.edome_fee_chf(coalesce(i.amount_chf, 0)),
       coalesce(i.amount_chf, 0) - public.edome_fee_chf(coalesce(i.amount_chf, 0))
from public.introductions i where i.status = 'acceptee'
on conflict (source_kind, source_id) do nothing;

insert into public.settlements (source_kind, source_id, payer_id, payee_id, label, gross_chf, fee_chf, net_chf)
select 'answer', a.id, a.searcher_id, a.author_id, left(a.pitch, 140),
       coalesce(a.reward_chf, 0), public.edome_fee_chf(coalesce(a.reward_chf, 0)),
       coalesce(a.reward_chf, 0) - public.edome_fee_chf(coalesce(a.reward_chf, 0))
from public.search_answers a where a.status = 'acceptee' and a.searcher_id is not null
on conflict (source_kind, source_id) do nothing;

-- ════════ 009_apport.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 009 : APPORT D'AFFAIRES v2 (lancement 25.11.2026)     ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 002, 004 et 008. Idempotente.                           ║
-- ║  1. Commission v2 : fixe (50–50'000 CHF) ou % du prix de vente (≤ 3 %),   ║
-- ║     due à la conclusion (art. 413 CO) ou, si fixe, à l'acceptation.       ║
-- ║  2. Liens d'apporteur tracés (un par bien et par apporteur).              ║
-- ║  3. Événements de suivi (vues, partages, leads…) — temps réel.            ║
-- ║  4. Leads attribués, conditions FIGÉES au moment du lead, commission      ║
-- ║     créée automatiquement quand la vente est conclue.                     ║
-- ║  5. Stockage des vidéos d'annonces.                                       ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Commission v2 sur les primes ────────────────────────────────────────
alter table public.primes drop constraint if exists primes_amount_chf_check;
alter table public.primes alter column amount_chf drop not null;
alter table public.primes add column if not exists commission_kind   text not null default 'fixe';
alter table public.primes add column if not exists rate_pct          numeric;
alter table public.primes add column if not exists due_on            text not null default 'acceptation';
alter table public.primes add column if not exists terms_accepted_at timestamptz;
alter table public.primes drop constraint if exists primes_terms_check;
alter table public.primes add constraint primes_terms_check check (
  commission_kind in ('fixe', 'pourcentage')
  and due_on in ('acceptation', 'conclusion')
  and (
    (commission_kind = 'fixe' and amount_chf between 50 and 50000 and rate_pct is null)
    or (commission_kind = 'pourcentage' and rate_pct > 0 and rate_pct <= 3 and due_on = 'conclusion')
  )
);

-- Les mises en relation figent aussi la forme de la commission.
alter table public.introductions add column if not exists commission_kind text;
alter table public.introductions add column if not exists rate_pct        numeric;
alter table public.introductions add column if not exists due_on          text;

create or replace function public.snapshot_introduction()
returns trigger language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select amount_chf, property_id, commission_kind, rate_pct, due_on into p from public.primes where id = new.prime_id;
  new.amount_chf      := p.amount_chf;
  new.property_id     := p.property_id;
  new.commission_kind := coalesce(p.commission_kind, 'fixe');
  new.rate_pct        := p.rate_pct;
  new.due_on          := coalesce(p.due_on, 'acceptation');
  new.decided_at      := null;
  return new;
end $$;

-- Ces trois champs sont immuables, comme le montant (protection 002 étendue).
create or replace function public.guard_introduction_update()
returns trigger language plpgsql as $$
begin
  if new.prime_id is distinct from old.prime_id
     or new.apporteur_id is distinct from old.apporteur_id
     or new.seller_id is distinct from old.seller_id
     or new.contact_label is distinct from old.contact_label
     or new.amount_chf is distinct from old.amount_chf
     or new.property_id is distinct from old.property_id
     or new.commission_kind is distinct from old.commission_kind
     or new.rate_pct is distinct from old.rate_pct
     or new.due_on is distinct from old.due_on
     or new.created_at is distinct from old.created_at then
    raise exception 'introduction : champ immuable';
  end if;
  if new.status not in ('proposee', 'acceptee', 'refusee', 'contestee') then
    raise exception 'introduction : statut invalide';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'proposee' and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'introduction : décision déjà prise';
    end if;
    if new.status = 'contestee' and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'introduction : contestation réservée à l''administration';
    end if;
    new.decided_at := now();
  end if;
  return new;
end $$;

-- Règlement à l'acceptation : seulement pour une commission fixe due à l'acceptation.
create or replace function public.settle_on_introduction()
returns trigger language plpgsql security definer set search_path = public as $$
declare g numeric;
begin
  if new.status = 'acceptee' and old.status is distinct from 'acceptee'
     and coalesce(new.due_on, 'acceptation') = 'acceptation'
     and coalesce(new.commission_kind, 'fixe') = 'fixe' then
    g := coalesce(new.amount_chf, 0);
    insert into public.settlements (source_kind, source_id, payer_id, payee_id, label, gross_chf, fee_chf, net_chf)
    values ('introduction', new.id, new.seller_id, new.apporteur_id, left(new.contact_label, 140),
            g, public.edome_fee_chf(g), g - public.edome_fee_chf(g))
    on conflict (source_kind, source_id) do nothing;
  end if;
  return new;
end $$;

-- ── 2. Liens d'apporteur ───────────────────────────────────────────────────
create table if not exists public.apport_links (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique check (code ~ '^[a-z0-9]{6,12}$'),
  property_id   uuid not null references public.properties (id) on delete cascade,
  apporteur_id  uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (property_id, apporteur_id)
);
alter table public.apport_links enable row level security;
drop policy if exists "apport_links_select" on public.apport_links;
create policy "apport_links_select" on public.apport_links
  for select using (
    auth.uid() = apporteur_id
    or exists (select 1 from public.properties p where p.id = property_id and p.host_id = auth.uid())
  );
-- Création : serveur uniquement (clé de service), après contrôle.

-- ── 3. Événements de suivi ─────────────────────────────────────────────────
create table if not exists public.property_events (
  id           bigint generated always as identity primary key,
  property_id  uuid not null references public.properties (id) on delete cascade,
  kind         text not null check (kind in ('vue', 'partage', 'lead', 'video', 'contact')),
  link_id      uuid references public.apport_links (id) on delete set null,
  visitor      text not null default '',   -- identifiant aléatoire (cookie), jamais l'adresse IP
  created_at   timestamptz not null default now()
);
create index if not exists property_events_prop_idx on public.property_events (property_id, created_at desc);
create index if not exists property_events_link_idx on public.property_events (link_id, created_at desc);
alter table public.property_events enable row level security;
drop policy if exists "property_events_select" on public.property_events;
create policy "property_events_select" on public.property_events
  for select using (
    exists (select 1 from public.properties p where p.id = property_id and p.host_id = auth.uid())
    or exists (select 1 from public.apport_links l where l.id = link_id and l.apporteur_id = auth.uid())
  );
-- Écriture : serveur uniquement (route /api/track, clé de service).

-- ── 4. Leads attribués et commission à la conclusion ───────────────────────
alter table public.inquiries add column if not exists link_id                uuid references public.apport_links (id) on delete set null;
alter table public.inquiries add column if not exists apporteur_id           uuid references public.profiles (id) on delete set null;
alter table public.inquiries add column if not exists commission_kind        text;
alter table public.inquiries add column if not exists commission_amount_chf  numeric;
alter table public.inquiries add column if not exists commission_rate_pct    numeric;
alter table public.inquiries add column if not exists commission_due_on      text;
alter table public.inquiries add column if not exists sale_price             numeric check (sale_price is null or sale_price > 0);
alter table public.inquiries add column if not exists closed_at              timestamptz;
create index if not exists inquiries_apporteur_idx on public.inquiries (apporteur_id);

-- L'apporteur voit les leads qu'il a apportés (sans pouvoir les modifier).
drop policy if exists "inquiries_select_parties" on public.inquiries;
create policy "inquiries_select_parties" on public.inquiries
  for select using (auth.uid() = seller_id or auth.uid() = sender_id or auth.uid() = apporteur_id);

-- Le vendeur ne peut ni retirer l'apporteur ni changer la commission promise.
create or replace function public.guard_inquiry_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then return new; end if;
  if new.property_id is distinct from old.property_id or new.seller_id is distinct from old.seller_id
     or new.sender_id is distinct from old.sender_id or new.sender_name is distinct from old.sender_name
     or new.sender_email is distinct from old.sender_email or new.sender_phone is distinct from old.sender_phone
     or new.link_id is distinct from old.link_id or new.apporteur_id is distinct from old.apporteur_id
     or new.commission_kind is distinct from old.commission_kind
     or new.commission_amount_chf is distinct from old.commission_amount_chf
     or new.commission_rate_pct is distinct from old.commission_rate_pct
     or new.commission_due_on is distinct from old.commission_due_on
     or new.introduction_id is distinct from old.introduction_id
     or new.created_at is distinct from old.created_at then
    raise exception 'demande : champ immuable';
  end if;
  -- Une vente conclue est définitive (correction : administration).
  if old.status = 'conclue' and (new.status is distinct from old.status or new.sale_price is distinct from old.sale_price) then
    raise exception 'demande : vente déjà conclue';
  end if;
  if new.status = 'conclue' and old.status is distinct from 'conclue' then
    if new.apporteur_id is not null and new.commission_kind = 'pourcentage' and new.sale_price is null then
      raise exception 'demande : prix de vente requis pour calculer la commission';
    end if;
    new.closed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists guard_inquiry_update on public.inquiries;
create trigger guard_inquiry_update before update on public.inquiries
  for each row execute function public.guard_inquiry_update();

-- Les règlements acceptent une nouvelle source : la vente conclue.
alter table public.settlements drop constraint if exists settlements_source_kind_check;
alter table public.settlements add constraint settlements_source_kind_check
  check (source_kind in ('introduction', 'answer', 'vente'));

create or replace function public.settle_on_sale()
returns trigger language plpgsql security definer set search_path = public as $$
declare g numeric; t text;
begin
  if new.status = 'conclue' and old.status is distinct from 'conclue'
     and new.apporteur_id is not null and new.apporteur_id <> new.seller_id
     and coalesce(new.commission_due_on, 'conclusion') = 'conclusion' then
    if new.commission_kind = 'pourcentage' then
      g := round(coalesce(new.sale_price, 0) * coalesce(new.commission_rate_pct, 0)) / 100.0;
    else
      g := coalesce(new.commission_amount_chf, 0);
    end if;
    if g > 0 then
      select left(title, 140) into t from public.properties where id = new.property_id;
      insert into public.settlements (source_kind, source_id, payer_id, payee_id, label, gross_chf, fee_chf, net_chf)
      values ('vente', new.id, new.seller_id, new.apporteur_id, coalesce(t, 'Vente'),
              g, public.edome_fee_chf(g), g - public.edome_fee_chf(g))
      on conflict (source_kind, source_id) do nothing;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists settle_on_sale on public.inquiries;
create trigger settle_on_sale after update on public.inquiries
  for each row execute function public.settle_on_sale();

-- ── 5. Temps réel : le tableau de bord écoute ces tables (RLS appliquée) ───
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'property_events') then
      alter publication supabase_realtime add table public.property_events;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'inquiries') then
      alter publication supabase_realtime add table public.inquiries;
    end if;
  end if;
end $$;

-- ── 6. Vidéos des annonces (lecture publique, envoi par URL signée) ────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-videos', 'property-videos', true, 52428800, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;

-- ════════ 010_parcours_vente.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 010 : PARCOURS DE VENTE (offres → acte)               ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 002 et 009. Idempotente.                                ║
-- ║  1. Offres reçues sur une demande : montant, financement, conditions,     ║
-- ║     validité ; acceptée, refusée, contre-offre ou retirée.                ║
-- ║  2. Étapes suisses jusqu'à l'acte : financement confirmé, projet d'acte   ║
-- ║     du notaire, réservation, acte authentique signé.                      ║
-- ║  Le vendeur de la demande écrit ; l'expéditeur (s'il a un compte) lit.    ║
-- ║  E-Dome ne détient aucun fonds : il s'agit d'un suivi, pas d'un séquestre.║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Offres ──────────────────────────────────────────────────────────────
create table if not exists public.deal_offers (
  id                  uuid primary key default gen_random_uuid(),
  inquiry_id          uuid not null references public.inquiries (id) on delete cascade,
  seller_id           uuid not null references public.profiles (id) on delete cascade,
  amount_chf          numeric(14, 2) not null check (amount_chf > 0 and amount_chf < 10000000000),
  financing           text not null default 'inconnu'
                      check (financing in ('inconnu', 'fonds-propres', 'hypotheque-en-cours', 'hypotheque-confirmee')),
  conditions          text not null default '' check (char_length(conditions) <= 1000),
  valid_until         date,
  status              text not null default 'en-attente'
                      check (status in ('en-attente', 'acceptee', 'refusee', 'contre-offre', 'retiree')),
  counter_amount_chf  numeric(14, 2) check (counter_amount_chf is null or counter_amount_chf > 0),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (status <> 'contre-offre' or counter_amount_chf is not null)
);
create index if not exists deal_offers_inquiry_idx on public.deal_offers (inquiry_id, created_at desc);
create index if not exists deal_offers_seller_idx on public.deal_offers (seller_id, created_at desc);

alter table public.deal_offers enable row level security;

drop policy if exists "deal_offers_select_parties" on public.deal_offers;
create policy "deal_offers_select_parties" on public.deal_offers
  for select using (
    exists (select 1 from public.inquiries q where q.id = inquiry_id and auth.uid() in (q.seller_id, q.sender_id))
  );

drop policy if exists "deal_offers_insert_seller" on public.deal_offers;
create policy "deal_offers_insert_seller" on public.deal_offers
  for insert with check (
    auth.uid() = seller_id
    and exists (select 1 from public.inquiries q where q.id = inquiry_id and q.seller_id = auth.uid() and q.status <> 'conclue')
  );

drop policy if exists "deal_offers_update_seller" on public.deal_offers;
create policy "deal_offers_update_seller" on public.deal_offers
  for update using (auth.uid() = seller_id) with check (auth.uid() = seller_id);

drop policy if exists "deal_offers_delete_seller" on public.deal_offers;
create policy "deal_offers_delete_seller" on public.deal_offers
  for delete using (
    auth.uid() = seller_id
    and not exists (select 1 from public.inquiries q where q.id = inquiry_id and q.status = 'conclue')
  );

-- Une offre ne change ni de demande ni de vendeur ; une vente conclue fige
-- ses offres.
create or replace function public.guard_deal_offer()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.inquiry_id is distinct from old.inquiry_id or new.seller_id is distinct from old.seller_id then
    raise exception 'offre : demande et vendeur non modifiables';
  end if;
  if exists (select 1 from public.inquiries q where q.id = old.inquiry_id and q.status = 'conclue') then
    raise exception 'offre : vente déjà conclue';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_deal_offer on public.deal_offers;
create trigger guard_deal_offer before update on public.deal_offers
  for each row execute function public.guard_deal_offer();

-- ── 2. Étapes jusqu'à l'acte ───────────────────────────────────────────────
create table if not exists public.deal_steps (
  inquiry_id  uuid not null references public.inquiries (id) on delete cascade,
  step        text not null check (step in ('financement', 'projet-acte', 'reservation', 'acte')),
  done_by     uuid references public.profiles (id) on delete set null,
  done_at     timestamptz not null default now(),
  primary key (inquiry_id, step)
);

alter table public.deal_steps enable row level security;

drop policy if exists "deal_steps_select_parties" on public.deal_steps;
create policy "deal_steps_select_parties" on public.deal_steps
  for select using (
    exists (select 1 from public.inquiries q where q.id = inquiry_id and auth.uid() in (q.seller_id, q.sender_id))
  );

drop policy if exists "deal_steps_insert_seller" on public.deal_steps;
create policy "deal_steps_insert_seller" on public.deal_steps
  for insert with check (
    done_by = auth.uid()
    and exists (select 1 from public.inquiries q where q.id = inquiry_id and q.seller_id = auth.uid() and q.status <> 'conclue')
  );

drop policy if exists "deal_steps_delete_seller" on public.deal_steps;
create policy "deal_steps_delete_seller" on public.deal_steps
  for delete using (
    exists (select 1 from public.inquiries q where q.id = inquiry_id and q.seller_id = auth.uid() and q.status <> 'conclue')
  );

-- ── 3. Confidentialité des leads vis-à-vis de l'apporteur (nLPD) ───────────
-- En 009, l'apporteur pouvait lire la LIGNE entière des leads qu'il a apportés
-- (nom, e-mail, téléphone, message de l'acheteur), y compris par le temps
-- réel. L'acheteur écrit au vendeur, pas à l'apporteur : la lecture directe
-- est retirée ; l'apporteur passe par une fonction qui ne renvoie que des
-- champs sans donnée personnelle (étape, dates, prix final, commission).
drop policy if exists "inquiries_select_parties" on public.inquiries;
create policy "inquiries_select_parties" on public.inquiries
  for select using (auth.uid() = seller_id or auth.uid() = sender_id);

create or replace function public.my_apport_leads()
returns table (
  id uuid, property_id uuid, status text, created_at timestamptz, closed_at timestamptz, sale_price numeric,
  commission_kind text, commission_amount_chf numeric, commission_rate_pct numeric, commission_due_on text
)
language sql stable security definer set search_path = public as $$
  select q.id, q.property_id, q.status, q.created_at, q.closed_at, q.sale_price,
         q.commission_kind, q.commission_amount_chf, q.commission_rate_pct, q.commission_due_on
  from public.inquiries q
  where q.apporteur_id = auth.uid()
  order by q.created_at desc
  limit 5000
$$;
revoke all on function public.my_apport_leads() from public, anon;
grant execute on function public.my_apport_leads() to authenticated;

-- ════════ 011_sources_trafic.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 011 : SOURCES DU TRAFIC                               ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 009. Idempotente.                                       ║
-- ║  Chaque vue d'annonce garde sa provenance (WhatsApp, QR code, e-mail,     ║
-- ║  Facebook, moteur de recherche, direct…), normalisée par le serveur.      ║
-- ║  Aucune adresse IP, aucune URL complète : une étiquette courte.           ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

alter table public.property_events add column if not exists source text;

alter table public.property_events drop constraint if exists property_events_source_check;
alter table public.property_events add constraint property_events_source_check
  check (source is null or source ~ '^[a-z-]{1,20}$');

-- ════════ 012_messages_apport.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 012 : MESSAGES VENDEUR ↔ APPORTEUR                    ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après 009. Idempotente.                                       ║
-- ║  Une conversation par lien d'apporteur : seuls l'apporteur du lien et le  ║
-- ║  propriétaire du bien la lisent et y écrivent. Aucune donnée d'acheteur   ║
-- ║  n'y transite par le système. Temps réel activé.                          ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.link_messages (
  id          uuid primary key default gen_random_uuid(),
  link_id     uuid not null references public.apport_links (id) on delete cascade,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists link_messages_link_idx on public.link_messages (link_id, created_at);
alter table public.link_messages enable row level security;

-- Partie au lien : son apporteur, ou le propriétaire du bien.
create or replace function public.is_link_party(l uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.apport_links a
    join public.properties p on p.id = a.property_id
    where a.id = l and (a.apporteur_id = auth.uid() or p.host_id = auth.uid())
  );
$$;
revoke execute on function public.is_link_party(uuid) from public, anon;
grant execute on function public.is_link_party(uuid) to authenticated;

drop policy if exists "link_messages_select" on public.link_messages;
create policy "link_messages_select" on public.link_messages
  for select using (public.is_link_party(link_id));

drop policy if exists "link_messages_insert" on public.link_messages;
create policy "link_messages_insert" on public.link_messages
  for insert with check (sender_id = auth.uid() and read_at is null and public.is_link_party(link_id));
-- Ni modification ni suppression par les membres : la conversation fait foi.

-- Marquer comme lus les messages REÇUS sur un lien (seul changement permis).
create or replace function public.mark_link_messages_read(l uuid)
returns void
language sql security definer set search_path = public as $$
  update public.link_messages
     set read_at = now()
   where link_id = l and sender_id <> auth.uid() and read_at is null
     and public.is_link_party(l);
$$;
revoke execute on function public.mark_link_messages_read(uuid) from public, anon;
grant execute on function public.mark_link_messages_read(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'link_messages') then
      alter publication supabase_realtime add table public.link_messages;
    end if;
  end if;
end $$;

-- ════════ 013_format_suisse.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 013 : ANNONCES AU FORMAT SUISSE                       ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après schema.sql. Idempotente (peut être rejouée).            ║
-- ║  Ajoute à `properties` ce qu'un chercheur suisse lit en premier :         ║
-- ║  1. rooms            pièces à la suisse : 1 à 10, au demi près (3,5)      ║
-- ║  2. postal_code      NPA (4 chiffres, 1000 à 9999)                        ║
-- ║  3. floor            étage, facultatif ; 0 = rez, négatif = sous-sol      ║
-- ║  4. available_from   disponible dès (date)                                ║
-- ║  5. monthly_charges  location : charges mensuelles                        ║
-- ║  6. listing_status   disponible | reserve | vendu | loue                  ║
-- ║                                                                           ║
-- ║  LOYER NET ET CHARGES. Jusqu'ici, le formulaire demandait un « loyer      ║
-- ║  mensuel (charges comprises) » dans `price`. Désormais, pour une          ║
-- ║  location, `price` est le loyer NET et `monthly_charges` les charges.     ║
-- ║  Règle de lecture : monthly_charges NULL (annonces antérieures, ou        ║
-- ║  charges non renseignées) = on affiche « loyer mensuel » sans préciser    ║
-- ║  net ou brut ; monthly_charges renseigné = « 1'850 CHF + 220 CHF de       ║
-- ║  charges ». Aucune annonce existante n'est réinterprétée.                 ║
-- ║                                                                           ║
-- ║  STATUT. `sold_to` (l'acheteur, un profil) reste inchangé : un bien       ║
-- ║  avec sold_to renseigné reste exclu du catalogue comme avant. Le statut   ║
-- ║  est l'information affichée (badge) ; « réservé », « vendu » et « loué »  ║
-- ║  sont exclus de la recherche par défaut.                                  ║
-- ║                                                                           ║
-- ║  REPRISE. Avant cette migration, l'application range ces champs dans      ║
-- ║  `analytics.suisse` (aucune donnée perdue). La section 3 les recopie      ║
-- ║  dans les colonnes puis retire `analytics.suisse`.                        ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Colonnes ────────────────────────────────────────────────────────────
alter table public.properties add column if not exists rooms           numeric(3, 1);
alter table public.properties add column if not exists postal_code     text;
-- `floor` figure déjà dans schema.sql (int) sur les bases récentes : sans effet.
alter table public.properties add column if not exists floor           smallint;
alter table public.properties add column if not exists available_from  date;
alter table public.properties add column if not exists monthly_charges numeric(10, 2);
alter table public.properties add column if not exists listing_status  text not null default 'disponible';

-- ── 2. Contraintes (mêmes bornes que src/lib/swiss-listing.ts) ─────────────
alter table public.properties drop constraint if exists properties_rooms_check;
alter table public.properties add constraint properties_rooms_check
  check (rooms is null or (rooms between 1 and 10 and rooms * 2 = trunc(rooms * 2)));

alter table public.properties drop constraint if exists properties_postal_code_check;
alter table public.properties add constraint properties_postal_code_check
  check (postal_code is null or postal_code ~ '^[1-9][0-9]{3}$');

alter table public.properties drop constraint if exists properties_floor_check;
alter table public.properties add constraint properties_floor_check
  check (floor is null or floor between -3 and 99);

alter table public.properties drop constraint if exists properties_monthly_charges_check;
alter table public.properties add constraint properties_monthly_charges_check
  check (monthly_charges is null or monthly_charges between 0 and 10000);

alter table public.properties drop constraint if exists properties_listing_status_check;
alter table public.properties add constraint properties_listing_status_check
  check (listing_status in ('disponible', 'reserve', 'vendu', 'loue'));

-- ── 3. Reprise des valeurs rangées dans analytics avant la migration ───────
-- Les expressions régulières garantissent des conversions sans erreur.
update public.properties set
  rooms = coalesce(rooms, case
    when analytics->'suisse'->>'rooms' ~ '^([1-9](\.[05])?|10(\.0)?)$'
    then (analytics->'suisse'->>'rooms')::numeric end),
  postal_code = coalesce(postal_code, case
    when analytics->'suisse'->>'postalCode' ~ '^[1-9][0-9]{3}$'
    then analytics->'suisse'->>'postalCode' end),
  floor = coalesce(floor, case
    when analytics->'suisse'->>'floor' ~ '^(-[1-3]|[0-9]{1,2})$'
    then (analytics->'suisse'->>'floor')::smallint end),
  available_from = coalesce(available_from, case
    when analytics->'suisse'->>'availableFrom' ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
    then (analytics->'suisse'->>'availableFrom')::date end),
  monthly_charges = coalesce(monthly_charges, case
    when analytics->'suisse'->>'monthlyCharges' ~ '^[0-9]{1,4}(\.[0-9]{1,2})?$'
    then (analytics->'suisse'->>'monthlyCharges')::numeric end),
  listing_status = case
    when listing_status = 'disponible' and analytics->'suisse'->>'listingStatus' in ('reserve', 'vendu', 'loue')
    then analytics->'suisse'->>'listingStatus' else listing_status end,
  analytics = nullif(analytics - 'suisse', '{}'::jsonb)
where analytics ? 'suisse';

-- Reprise de bail : la date « libre dès le » devient la disponibilité.
update public.properties set
  available_from = (analytics->>'availableFrom')::date
where available_from is null
  and analytics->>'reprise' = 'true'
  and analytics->>'availableFrom' ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$';

-- ── 4. Index de la recherche côté serveur (Explorer) ───────────────────────
create index if not exists properties_status_created_idx on public.properties (listing_status, created_at desc);
create index if not exists properties_price_idx          on public.properties (price);
create index if not exists properties_rooms_idx          on public.properties (rooms);
create index if not exists properties_postal_code_idx    on public.properties (postal_code);

-- ════════ 014_confiance.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 014 : SOCLE DE CONFIANCE                              ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après schema.sql et 009. Idempotente (peut être rejouée).     ║
-- ║  1. listing_reports   signalement d'une annonce (visiteurs compris).      ║
-- ║     Écriture et lecture : serveur uniquement (clé de service), après     ║
-- ║     validation ; anti-spam de 5 signalements par heure et par empreinte  ║
-- ║     (hachage d'un identifiant de session ou de compte, JAMAIS l'adresse  ║
-- ║     IP). Traitement dans la console /admin/confiance.                     ║
-- ║  2. properties.verified_at / verified_by : badge « Vérifiée par E-Dome », ║
-- ║     posé par l'équipe seulement. Retiré si le propriétaire modifie les   ║
-- ║     informations contrôlées (titre, description, prix, photos, adresse). ║
-- ║  3. apporteur_alerts : l'apporteur est prévenu quand un bien est retiré, ║
-- ║     ou indiqué vendu ou loué, alors qu'un lead apporté est encore ouvert.║
-- ║     L'alerte garde la date et les conditions figées des leads (aucune    ║
-- ║     donnée de l'acheteur) : elle survit à la suppression du bien.        ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Signalements ────────────────────────────────────────────────────────
create table if not exists public.listing_reports (
  id             uuid primary key default gen_random_uuid(),
  property_id    uuid not null references public.properties (id) on delete cascade,
  -- Le membre qui signale ; null pour un visiteur sans compte.
  reporter_id    uuid references public.profiles (id) on delete set null,
  -- Empreinte SHA-256 (64 caractères hexadécimaux) de l'identifiant de
  -- session ou de compte : sert au seul anti-spam. Jamais d'adresse IP.
  reporter_key   text not null check (reporter_key ~ '^[0-9a-f]{64}$'),
  reason         text not null
                 check (reason in ('arnaque', 'fausse-annonce', 'deja-vendu', 'contenu-inapproprie', 'prix-trompeur', 'autre')),
  details        text not null default '' check (char_length(details) <= 1000),
  contact_email  text check (contact_email is null or (char_length(contact_email) <= 254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  status         text not null default 'ouvert' check (status in ('ouvert', 'traite', 'rejete')),
  created_at     timestamptz not null default now(),
  handled_at     timestamptz,
  handled_by     uuid references public.profiles (id) on delete set null,
  -- Un signalement traité ou rejeté porte sa date de traitement.
  check ((status = 'ouvert') = (handled_at is null))
);
create index if not exists listing_reports_key_idx      on public.listing_reports (reporter_key, created_at desc);
create index if not exists listing_reports_status_idx   on public.listing_reports (status, created_at desc);
create index if not exists listing_reports_property_idx on public.listing_reports (property_id);

alter table public.listing_reports enable row level security;
-- AUCUNE politique : ni lecture ni écriture pour les rôles anon et
-- authenticated. Seule la clé de service (Server Action après validation,
-- console d'administration) y accède.

-- Anti-spam en base, en plus du contrôle de la Server Action : au plus cinq
-- signalements par empreinte sur une heure glissante.
create or replace function public.guard_listing_report_rate()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.listing_reports
       where reporter_key = new.reporter_key and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'signalement : limite atteinte, réessayez plus tard';
  end if;
  return new;
end $$;
drop trigger if exists guard_listing_report_rate on public.listing_reports;
create trigger guard_listing_report_rate before insert on public.listing_reports
  for each row execute function public.guard_listing_report_rate();

-- ── 2. Badge « Vérifiée par E-Dome » ───────────────────────────────────────
alter table public.properties add column if not exists verified_at timestamptz;
alter table public.properties add column if not exists verified_by uuid references public.profiles (id) on delete set null;

-- Le propriétaire écrit sa ligne (RLS `properties_write_own`) : il ne doit
-- pas pouvoir se décerner le badge. Seule la clé de service le pose ou le
-- retire. Et si le propriétaire change ce qui a été contrôlé, le badge tombe.
create or replace function public.guard_property_verification()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then return new; end if;
  if tg_op = 'INSERT' then
    new.verified_at := null;
    new.verified_by := null;
    return new;
  end if;
  if new.verified_at is distinct from old.verified_at or new.verified_by is distinct from old.verified_by then
    raise exception 'annonce : la vérification est réservée à l''équipe E-Dome';
  end if;
  if old.verified_at is not null and (
       new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.price is distinct from old.price
       or new.images is distinct from old.images
       or new.address is distinct from old.address
       or new.city is distinct from old.city
       or new.type is distinct from old.type
       or new.transaction_type is distinct from old.transaction_type
       or new.host_id is distinct from old.host_id) then
    new.verified_at := null;
    new.verified_by := null;
  end if;
  return new;
end $$;
drop trigger if exists guard_property_verification on public.properties;
create trigger guard_property_verification before insert or update on public.properties
  for each row execute function public.guard_property_verification();

create index if not exists properties_verified_idx on public.properties (verified_at) where verified_at is not null;

-- ── 3. Alertes de l'apporteur ──────────────────────────────────────────────
create table if not exists public.apporteur_alerts (
  id              uuid primary key default gen_random_uuid(),
  apporteur_id    uuid not null references public.profiles (id) on delete cascade,
  -- Pas de clé étrangère : le bien peut avoir été supprimé, l'alerte reste.
  property_id     uuid,
  property_title  text not null check (char_length(property_title) between 1 and 200),
  kind            text not null check (kind in ('retire', 'vendu', 'loue')),
  -- Les leads ouverts à ce moment : date et conditions figées, sans aucune
  -- donnée de l'acheteur (tableau JSON).
  leads           jsonb not null default '[]' check (jsonb_typeof(leads) = 'array'),
  created_at      timestamptz not null default now(),
  read_at         timestamptz
);
create index if not exists apporteur_alerts_idx on public.apporteur_alerts (apporteur_id, created_at desc);

alter table public.apporteur_alerts enable row level security;
drop policy if exists "apporteur_alerts_select_own" on public.apporteur_alerts;
create policy "apporteur_alerts_select_own" on public.apporteur_alerts
  for select using (auth.uid() = apporteur_id);
-- Écriture : serveur uniquement (clé de service, après contrôle de propriété
-- du bien). Seul changement permis au membre : marquer SES alertes lues.

create or replace function public.mark_my_apporteur_alerts_read()
returns void
language sql security definer set search_path = public as $$
  update public.apporteur_alerts set read_at = now()
   where apporteur_id = auth.uid() and read_at is null;
$$;
revoke execute on function public.mark_my_apporteur_alerts_read() from public, anon;
grant execute on function public.mark_my_apporteur_alerts_read() to authenticated;

-- ════════ 015_favoris_alertes.sql ════════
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

-- ════════ 016_echanges_visites.sql ════════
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

-- ════════ 017_geolocalisation.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  E-DOME — Migration 017 : GÉOLOCALISATION DES ANNONCES                    ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  À exécuter après schema.sql. Idempotente (peut être rejouée).            ║
-- ║                                                                           ║
-- ║  `properties.lat` et `properties.lng` existent déjà (schema.sql). Elles   ║
-- ║  sont désormais remplies à la publication et à la modification, par le    ║
-- ║  SearchServer officiel de geo.admin.ch (src/lib/geo.ts). Sans cette       ║
-- ║  migration, tout fonctionne : seule la précision n'est pas enregistrée.   ║
-- ║                                                                           ║
-- ║  CONFIDENTIALITÉ. La table est lisible par tous (properties_read_all) :   ║
-- ║  lat et lng ne contiennent donc QUE des coordonnées publiables :          ║
-- ║  · rue cherchée SANS numéro de maison ;                                   ║
-- ║  · arrondi à 3 décimales (≈ 110 m × 75 m) avant l'écriture ;              ║
-- ║  · aucune coordonnée exacte n'est conservée, nulle part.                  ║
-- ║                                                                           ║
-- ║  1. geo_precision   rue | npa | localite : d'où vient le point            ║
-- ║                     (rue sans numéro, centre du NPA, centre commune)      ║
-- ║  2. geocoded_at     date du dernier géocodage réussi                      ║
-- ║  3. Index (lat, lng) pour la recherche par zone de l'Explorer             ║
-- ║     (boîte englobante, sans PostGIS).                                     ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── 1. Colonnes ────────────────────────────────────────────────────────────
alter table public.properties add column if not exists geo_precision text;
alter table public.properties add column if not exists geocoded_at   timestamptz;

-- ── 2. Contraintes ─────────────────────────────────────────────────────────
alter table public.properties drop constraint if exists properties_geo_precision_check;
alter table public.properties add constraint properties_geo_precision_check
  check (geo_precision is null or geo_precision in ('rue', 'npa', 'localite'));

-- Coordonnées en Suisse (Liechtenstein compris), ou absentes. NOT VALID :
-- n'échoue pas sur d'éventuelles lignes anciennes ; s'applique aux écritures.
alter table public.properties drop constraint if exists properties_latlng_ch_check;
alter table public.properties add constraint properties_latlng_ch_check
  check ((lat is null and lng is null) or (lat between 45.75 and 47.9 and lng between 5.9 and 10.55)) not valid;

-- ── 3. Index de la recherche par zone ──────────────────────────────────────
-- Filtre `lat between … and lng between …` : un B-tree composite partiel
-- (seulement les biens géocodés) suffit au volume visé.
create index if not exists properties_lat_lng_idx on public.properties (lat, lng) where lat is not null;

-- ════════ 018_part_reseau.sql ════════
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

-- ════════ 019_factures.sql ════════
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

-- ════════ 020_securite.sql ════════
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

-- ════════ 021_vie_privee.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  021 — VIE PRIVÉE : aucun numéro de rue en base                           ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  `properties` est lisible par tous (annonces publiques), colonne          ║
-- ║  `address` comprise : masquer le numéro à l'affichage ne suffisait pas,  ║
-- ║  il restait lisible par l'API. Rien dans E-Dome n'a besoin du numéro     ║
-- ║  (le géocodage l'ignore, le propriétaire le donne lui-même avant une     ║
-- ║  visite) : il n'est plus enregistré. Un déclencheur le retire aussi des  ║
-- ║  écritures faites sans passer par le site. Mêmes règles que              ║
-- ║  `stripHouseNumber` (src/lib/geo.ts). Idempotent.                        ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create or replace function public.street_without_number(a text)
returns text language sql immutable as $$
  select nullif(trim(
    regexp_replace(
      regexp_replace(
        trim(regexp_replace(split_part(a, ',', 1), '\s+', ' ', 'g')),
        '^\d+\s?[a-z]?\s+', '', 'i'),
      '\s+\d+\s?[a-z]?(\s?[-/]\s?\d+\s?[a-z]?)?$', '', 'i')
  ), '')
$$;

create or replace function public.properties_strip_number()
returns trigger language plpgsql as $$
begin
  new.address := public.street_without_number(new.address);
  return new;
end $$;
drop trigger if exists properties_strip_number on public.properties;
create trigger properties_strip_number before insert or update of address on public.properties
  for each row execute function public.properties_strip_number();

update public.properties set address = public.street_without_number(address)
  where address is distinct from public.street_without_number(address);

-- ════════ 022_quota_ia.sql ════════
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  022 — QUOTA DE L'ASSISTANT IA, durable et plafonné                       ║
-- ╠══════════════════════════════════════════════════════════════════════════╣
-- ║  Le compteur vivait dans la mémoire d'un serveur : remis à zéro à chaque ║
-- ║  démarrage, et différent d'une instance à l'autre. Il est désormais en   ║
-- ║  base, en deux niveaux vérifiés EN UNE FOIS (pas de dépassement entre    ║
-- ║  deux requêtes simultanées) :                                            ║
-- ║   · par membre et par mois ;                                             ║
-- ║   · pour toute la plateforme et par mois : le plafond de dépense.        ║
-- ║  Ni question ni réponse n'est enregistrée, seulement des nombres.        ║
-- ║  Serveur uniquement (clé de service). Idempotent.                        ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.ai_usage (
  key     text not null,                     -- « user:<uuid> » ou « plateforme »
  period  text not null check (period ~ '^[0-9]{4}-[0-9]{2}$'),
  count   integer not null default 0 check (count >= 0),
  primary key (key, period)
);
alter table public.ai_usage enable row level security;
-- Aucune politique : personne ne lit ni n'écrit, sauf le serveur.

-- Renvoie le nombre de requêtes du membre après celle-ci, −1 si SON quota est
-- atteint, −2 si celui de la plateforme l'est (rien n'est alors compté).
create or replace function public.consume_ai_quota(p_key text, p_period text, p_limit integer, p_global integer)
returns integer language plpgsql security definer set search_path = public as $$
declare mine integer; total integer;
begin
  insert into public.ai_usage as u (key, period, count) values ('plateforme', p_period, 0) on conflict do nothing;
  insert into public.ai_usage as u (key, period, count) values (p_key, p_period, 0) on conflict do nothing;
  -- Toujours le même ordre de verrouillage : plateforme, puis membre.
  select count into total from public.ai_usage where key = 'plateforme' and period = p_period for update;
  select count into mine from public.ai_usage where key = p_key and period = p_period for update;
  if mine >= p_limit then return -1; end if;
  if total >= p_global then return -2; end if;
  update public.ai_usage set count = count + 1 where period = p_period and key in ('plateforme', p_key);
  return mine + 1;
end $$;

-- Une réponse qui a échoué n'est pas décomptée.
create or replace function public.refund_ai_quota(p_key text, p_period text)
returns void language sql security definer set search_path = public as $$
  update public.ai_usage set count = greatest(0, count - 1) where period = p_period and key in ('plateforme', p_key);
$$;

revoke all on function public.consume_ai_quota(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.refund_ai_quota(text, text) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(text, text, integer, integer) to service_role;
grant execute on function public.refund_ai_quota(text, text) to service_role;

-- ════════ 023_moderation.sql ════════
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
