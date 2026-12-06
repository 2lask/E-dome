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
