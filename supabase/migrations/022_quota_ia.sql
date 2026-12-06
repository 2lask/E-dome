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
