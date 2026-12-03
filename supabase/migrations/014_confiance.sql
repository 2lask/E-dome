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
