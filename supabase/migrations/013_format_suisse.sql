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
