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
