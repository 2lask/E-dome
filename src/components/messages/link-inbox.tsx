"use client";

import { useEffect, useRef, useState } from "react";
import { actionErrorText, useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CheckCheck, Info, Loader2, MessageSquare, Send, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyThumb } from "@/components/publish/property-thumb";
import { createClient } from "@/lib/supabase/client";
import {
  getThreadMessages, markThreadRead, sendLinkMessage, type LinkMessage, type LinkThread,
} from "@/lib/supabase/link-message-actions";
import { cn } from "@/lib/utils";

/* ── Messages vendeur ↔ apporteur ────────────────────────────────────────────
   Inspiré des messageries « programme ↔ partenaire » : une conversation par
   lien, à gauche la liste, à droite le fil. Les nouveaux messages arrivent en
   direct (Supabase Realtime, filtré par la RLS). Sur téléphone, liste et fil
   s'affichent l'un après l'autre. */

const time = (iso: string) => {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("fr-CH", { day: "numeric", month: "short" });
};

const SUGGESTIONS: Record<LinkThread["role"], string[]> = {
  apporteur: [
    "Bonjour, j'ai une personne intéressée. Le bien est-il encore disponible ?",
    "Des visites sont-elles possibles cette semaine ?",
    "Pouvez-vous me préciser les charges annuelles ?",
  ],
  vendeur: [
    "Merci pour votre recommandation !",
    "Des visites sont possibles samedi matin.",
    "Le bien est toujours disponible.",
  ],
};

export function LinkInbox({ threads, ready, initial, userId }: { threads: LinkThread[]; ready: boolean; initial: string | null; userId: string }) {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(initial && threads.some((t) => t.linkId === initial) ? initial : null);
  const [messages, setMessages] = useState<LinkMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useAction();
  const endRef = useRef<HTMLDivElement>(null);
  const thread = threads.find((t) => t.linkId === active) ?? null;
  const activeRef = useRef(active);
  useEffect(() => { activeRef.current = active; }, [active]);

  /* Ouverture d'une conversation : messages, puis « lu ». */
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError("");
      const res = await getThreadMessages(active).catch((e: unknown) => ({ ok: false as const, error: actionErrorText(e) }));
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) { setError(res.error); setMessages([]); return; }
      setMessages(res.messages);
      await markThreadRead(active);
      router.refresh();
    })();
    return () => { cancelled = true; };
  }, [active, router]);

  /* Temps réel : tout message qui me concerne (la RLS filtre). */
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      channel = supabase
        .channel(`link-messages-${userId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "link_messages" }, (p) => {
          const m = p.new as { id: string; link_id: string; sender_id: string; body: string; created_at: string; read_at: string | null };
          if (m.sender_id === userId) return; // mes propres messages sont déjà affichés
          if (activeRef.current === m.link_id) {
            setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, { id: m.id, mine: false, body: m.body, createdAt: m.created_at, readAt: null }]));
            void markThreadRead(m.link_id);
          }
          router.refresh();
        })
        .subscribe();
    })();
    return () => { cancelled = true; if (channel) void supabase.removeChannel(channel); };
  }, [userId, router]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length, active]);

  const send = (text = draft) => {
    if (!active || !text.trim()) return;
    startTransition(async () => {
      const res = await sendLinkMessage(active, text);
      if (!res.ok) { setError(res.error); return; }
      setMessages((list) => [...list, res.message]);
      setDraft("");
      setError("");
      router.refresh();
    });
  };

  if (!ready) {
    return (
      <p role="status" className="flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-[13px]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        La messagerie s&apos;active avec la mise à jour de la base (migration 012).
      </p>
    );
  }

  if (threads.length === 0) {
    return (
      <div className="grid overflow-hidden rounded-xl border bg-card md:min-h-[420px] md:grid-cols-[320px_minmax(0,1fr)]">
        {/* Volet liste, vide : la silhouette de la messagerie, sans faux contenu. */}
        <div className="hidden flex-col border-r md:flex" aria-hidden>
          <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
            <span className="text-sm font-semibold">Conversations</span>
            <span className="text-[13px] tabular-nums text-muted-foreground">0</span>
          </div>
          <ul className="divide-y">
            {[0.9, 0.7, 0.5].map((o) => (
              <li key={o} className="flex items-center gap-3 px-4 py-3.5" style={{ opacity: o }}>
                <span className="h-9 w-9 shrink-0 rounded-full bg-subtle" />
                <span className="flex-1 space-y-2">
                  <span className="block h-2.5 w-2/3 rounded-full bg-subtle" />
                  <span className="block h-2 w-5/6 rounded-full bg-subtle" />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <EmptyState
          icon={MessageSquare}
          title="Aucune conversation pour l'instant"
          description="Une conversation s'ouvre dès qu'un apporteur prend son lien sur l'un de vos biens, ou que vous prenez le vôtre sur un bien à commission."
          action={{ label: "Trouver un bien à recommander", href: "/apporteurs#biens" }}
          className="rounded-none border-0 bg-transparent py-14"
        />
      </div>
    );
  }

  return (
    <div className="grid h-[min(760px,calc(100dvh-180px))] min-h-[480px] overflow-hidden rounded-xl border bg-card md:grid-cols-[320px_minmax(0,1fr)]">
      {/* ── Liste ── */}
      <div className={cn("flex min-h-0 flex-col md:border-r", active && "hidden md:flex")}>
        <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
          <h2 className="text-sm font-semibold">Conversations</h2>
          <span className="text-[13px] tabular-nums text-muted-foreground">{threads.length}</span>
        </div>
        <ul className="min-h-0 flex-1 divide-y overflow-y-auto" aria-label="Conversations">
          {threads.map((t) => {
            const on = t.linkId === active;
            return (
              <li key={t.linkId}>
                <button type="button" onClick={() => setActive(t.linkId)} aria-current={on ? "true" : undefined}
                  className={cn("relative flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors duration-150",
                    on ? "bg-subtle" : "hover:bg-subtle/50")}>
                  {on && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-leman" />}
                  <Avatar name={t.other} cover={t.cover} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>{t.other}</span>
                      {t.last && <span className={cn("shrink-0 text-[12px] tabular-nums", t.unread ? "font-medium text-leman" : "text-muted-foreground")}>{time(t.last.createdAt)}</span>}
                    </span>
                    <span className="block truncate text-[12px] text-muted-foreground">{t.propertyTitle}</span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={cn("min-w-0 flex-1 truncate text-[13px]", t.unread ? "text-foreground" : "text-muted-foreground")}>
                        {t.last ? `${t.last.mine ? "Vous : " : ""}${t.last.body}` : t.role === "vendeur" ? "A pris son lien sur votre bien" : "Écrivez au propriétaire"}
                      </span>
                      {t.unread > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-leman px-1.5 text-[12px] font-medium tabular-nums text-primary-foreground">
                          {t.unread}<span className="sr-only"> non lu{t.unread > 1 ? "s" : ""}</span>
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* ── Fil ── */}
      {thread ? (
        <section className={cn("flex min-h-0 flex-col", !active && "hidden md:flex")} aria-label={`Conversation avec ${thread.other}`}>
          <header className="flex min-h-14 shrink-0 items-center gap-3 border-b px-2 py-2 sm:px-5">
            <Button type="button" variant="ghost" size="icon" onClick={() => setActive(null)} className="md:hidden" aria-label="Retour aux conversations">
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </Button>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2">
                <span className="truncate text-[15px] font-semibold tracking-[-0.01em]">{thread.other}</span>
                <Badge variant="outline" className="shrink-0">{thread.role === "vendeur" ? "Apporteur" : "Propriétaire"}</Badge>
              </p>
              <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                {thread.role === "vendeur" ? "Apporteur sur " : "Propriétaire de "}
                <Link href={`/explorer/${thread.propertyId}`} className="font-medium text-secondary-text underline-offset-2 hover:text-leman hover:underline">{thread.propertyTitle}</Link>
              </p>
            </div>
            <Link href={`/explorer/${thread.propertyId}`} className="hidden shrink-0 rounded-md sm:block" aria-label={`Voir le bien : ${thread.propertyTitle}`}>
              <PropertyThumb src={thread.cover || null} className="h-10 w-14" />
            </Link>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto bg-paper px-3 py-5 sm:px-6">
            {loading ? (
              <div className="space-y-3" role="status" aria-label="Chargement…">
                {[62, 44, 70].map((w, i) => (
                  <div key={w} className={cn("flex", i === 1 ? "justify-end" : "justify-start")}>
                    <span className="skeleton h-10 rounded-xl" style={{ width: `${w}%` }} />
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-sm py-8">
                <p className="text-center text-sm font-semibold">Aucun message</p>
                <p className="mt-1 text-center text-[13px] text-muted-foreground">Lancez la conversation avec une de ces phrases, ou écrivez la vôtre.</p>
                <ul className="mt-4 divide-y overflow-hidden rounded-lg border bg-card">
                  {SUGGESTIONS[thread.role].map((sug) => (
                    <li key={sug}>
                      <button type="button" onClick={() => setDraft(sug)}
                        className="flex min-h-11 w-full items-center gap-2 px-3.5 py-2.5 text-left text-[13px] transition-colors duration-150 hover:bg-subtle/60">
                        <span className="flex-1">{sug}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ol className="space-y-1">
                {messages.map((m, i) => {
                  const prev = messages[i - 1];
                  const day = new Date(m.createdAt).toDateString();
                  const newDay = !prev || new Date(prev.createdAt).toDateString() !== day;
                  const grouped = !newDay && prev && prev.mine === m.mine;
                  return (
                    <li key={m.id}>
                      {newDay && (
                        <p className="my-4 flex items-center gap-3 text-[12px] text-muted-foreground">
                          <span className="h-px flex-1 bg-border" aria-hidden />
                          {dayLabel(m.createdAt)}
                          <span className="h-px flex-1 bg-border" aria-hidden />
                        </p>
                      )}
                      <div className={cn("flex", m.mine ? "justify-end" : "justify-start", grouped ? "mt-1" : "mt-3")}>
                        <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-xl px-3.5 py-2 text-[15px] leading-relaxed sm:max-w-[70%] md:text-sm",
                          m.mine ? "rounded-br-sm bg-leman text-primary-foreground" : "rounded-bl-sm border bg-card text-foreground")}>
                          {m.body}
                          <span className={cn("mt-0.5 flex items-center justify-end gap-1 text-[12px] tabular-nums", m.mine ? "text-primary-foreground/80" : "text-muted-foreground")}>
                            {time(m.createdAt)}
                            {m.mine && (m.readAt ? <><CheckCheck className="h-3 w-3" aria-hidden /> lu</> : <Check className="h-3 w-3" aria-label="envoyé" />)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="shrink-0 border-t p-3 sm:px-5">
            {error && <p role="alert" className="mb-2 text-[13px] text-[var(--danger-text)]">{error}</p>}
            <div className="flex items-end gap-2 rounded-lg border border-input bg-card p-1.5 pl-3 transition-[border-color,box-shadow] duration-150 focus-within:border-leman focus-within:ring-[3px] focus-within:ring-leman/15">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Votre message</span>
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={1} maxLength={2000}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder="Écrire un message…" data-focus-ring="none"
                  className="block max-h-40 min-h-10 w-full resize-none bg-transparent py-2 text-[15px] outline-none placeholder:text-muted-foreground md:text-sm" />
              </label>
              <Button type="submit" size="icon" disabled={isPending || !draft.trim()} aria-label="Envoyer" className="shrink-0">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
              </Button>
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />Ne partagez pas ici les coordonnées d&apos;un acheteur sans son accord.</p>
          </form>
        </section>
      ) : (
        <div className="hidden items-center justify-center p-8 text-center md:flex">
          <div>
            <MessageSquare className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-[15px] font-semibold">Choisissez une conversation</p>
            <p className="mt-1 text-[13px] text-muted-foreground">Une conversation par lien d&apos;apporteur.</p>
          </div>
        </div>
      )}
    </div>
  );
}

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Aujourd'hui";
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" });
};

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

/* Avatar : initiales (aucune photo de profil inventée) ; vignette du bien en coin. */
function Avatar({ name, cover }: { name: string; cover?: string | null }) {
  return (
    <span className="relative shrink-0">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-subtle text-[13px] font-semibold text-secondary-text">
        {initials(name)}
      </span>
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt="" className="absolute -bottom-1 -right-1 h-4.5 w-4.5 rounded object-cover ring-2 ring-card" />
      )}
    </span>
  );
}
