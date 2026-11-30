"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Share2, PlayCircle, Inbox, Handshake, Activity } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LiveBadge } from "./glow-card";

/* ── Activité en direct (Supabase Realtime) ──────────────────────────────────
   Écoute les nouveaux événements de suivi et les leads. La RLS s'applique au
   temps réel : on ne reçoit que ce qui concerne SES biens ou SES liens. Chaque
   arrivée s'affiche aussitôt ; les indicateurs sont recalculés côté serveur
   (rafraîchissement regroupé, au plus toutes les 4 secondes).
   Présentation : en-tête de carte (titre + statut de connexion) puis une
   simple liste chronologique, la plus récente en haut. Pas de radar, pas de
   pastille colorée : une icône grise de 16 px par ligne. */

type Item = { id: string; kind: string; title: string; at: number };

const ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  vue: Eye, partage: Share2, video: PlayCircle, lead: Inbox, contact: Inbox, vente: Handshake,
};
const LABEL: Record<string, string> = {
  vue: "Nouvelle visite", partage: "Annonce partagée", video: "Vidéo regardée", lead: "Nouveau lead", contact: "Clic sur contact", vente: "Vente conclue",
};

export function LiveActivity({ titles, linkIds }: { titles: Record<string, string>; linkIds: string[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [connected, setConnected] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titlesRef = useRef(titles);
  useEffect(() => { titlesRef.current = titles; }, [titles]);
  const linkIdsRef = useRef(linkIds);
  useEffect(() => { linkIdsRef.current = linkIds; }, [linkIds]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const refresh = () => {
      if (timer.current) return;
      timer.current = setTimeout(() => { timer.current = null; router.refresh(); }, 4000);
    };
    const push = (kind: string, propertyId: string) => {
      setItems((cur) => [{ id: `${Date.now()}-${Math.random()}`, kind, title: titlesRef.current[propertyId] ?? "Un de vos biens", at: Date.now() }, ...cur].slice(0, 12));
      refresh();
    };
    /* La session doit être chargée AVANT l'abonnement : sinon le temps réel
       s'ouvre en anonyme et la RLS filtre tout (aucun événement reçu). */
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      channel = supabase
        .channel("tableau-de-bord")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "property_events" }, (p) => {
          const row = p.new as { kind: string; property_id: string; link_id: string | null };
          /* Lead : le vendeur le reçoit par `inquiries` ; l'apporteur (qui ne lit
             pas les demandes, nLPD) le voit par l'événement de SON lien. */
          if (row.kind === "lead" && !(row.link_id && linkIdsRef.current.includes(row.link_id) && !titlesRef.current[row.property_id])) return;
          push(row.kind, row.property_id);
        })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "inquiries" }, (p) => {
          push("lead", (p.new as { property_id: string }).property_id);
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "inquiries" }, (p) => {
          const row = p.new as { status: string; property_id: string };
          if (row.status === "conclue") push("vente", row.property_id);
          else refresh();
        })
        .subscribe((status) => setConnected(status === "SUBSCRIBED"));
    })();
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [router, linkIds.length]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <h2 className="min-w-0 text-[15px] font-semibold leading-snug tracking-[-0.01em]">Activité en direct</h2>
        <LiveBadge on={connected} />
      </div>
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <Activity className="h-5 w-5 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-[14px] font-medium">Aucun événement pour l&apos;instant</p>
          <p className="mt-1 max-w-[32ch] text-[13px] leading-relaxed text-muted-foreground">
            Les visites, partages et leads s&apos;affichent ici à l&apos;instant où ils arrivent.
          </p>
        </div>
      ) : (
        <ul className="divide-y" aria-live="polite">
          {items.map((it) => {
            const Icon = ICON[it.kind] ?? Eye;
            const strong = it.kind === "lead" || it.kind === "vente";
            return (
              <li key={it.id} className="live-in flex items-start gap-3 px-5 py-3 text-[13px] sm:px-6">
                <Icon className={strong ? "mt-0.5 h-4 w-4 shrink-0 text-leman" : "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={strong ? "block font-semibold text-foreground" : "block font-medium text-foreground"}>{LABEL[it.kind] ?? it.kind}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">{it.title}</span>
                </span>
                <time dateTime={new Date(it.at).toISOString()} className="shrink-0 pt-px text-[12px] tabular-nums text-muted-foreground">
                  {new Date(it.at).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" })}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
