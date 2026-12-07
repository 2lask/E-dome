"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { actionErrorText, useAction } from "@/lib/use-action";
import { CalendarCheck, CalendarDays, CalendarPlus, Check, CheckCheck, Database, Download, Loader2, Plus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import {
  acceptVisitSlot, cancelVisitSlot, getInquiryThread, markInquiryThreadRead, proposeVisitSlots, sendInquiryMessage,
  type InquiryThread as Thread,
} from "@/lib/supabase/inquiry-thread-actions";
import {
  MAX_OPEN_SLOTS, SLOT_DURATIONS, SLOT_STATUS_LABEL, formatSlotRangeZurich, formatTimeZurich, openSlots,
  type SlotDuration, type SlotStatus, type VisitSlot,
} from "@/lib/visites";
import { cn } from "@/lib/utils";

/* ── L'échange dans une demande : créneaux de visite et fil (migration 016) ──
   Partagé par le vendeur (/demandes) et l'acheteur connecté (/mes-demandes).
   Les nouveaux messages et les changements de créneaux arrivent en direct
   (Supabase Realtime, filtré par la RLS). Base sans 016 : un avis, rien ne
   plante. Les heures sont toujours celles de Zurich. */

const NOT_READY = "Fil de messages et créneaux de visite : disponibles après la mise à jour de la base (migration 016).";

const SLOT_TONE: Record<SlotStatus, StatusTone> = { propose: "warning", accepte: "success", decline: "neutral", annule: "neutral" };

/** Aujourd'hui à Zurich, « 2026-12-03 » (minimum du champ date). */
const todayZurich = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());

const dayKey = (iso: string) => new Intl.DateTimeFormat("fr-CH", { timeZone: "Europe/Zurich", weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));

export function InquiryThread({
  inquiryId,
  otherName,
  closed = false,
  onChanged,
}: {
  inquiryId: string;
  /** Nom affiché de l'autre partie (acheteur ou propriétaire). */
  otherName: string;
  /** Demande conclue ou perdue : plus de nouveaux créneaux. */
  closed?: boolean;
  /** Après un changement qui peut modifier l'étape (créneau accepté, message). */
  onChanged?: () => void;
}) {
  const { addToast } = useToast();
  const [thread, setThread] = useState<Thread | null>(null);
  const [error, setError] = useState("");
  const onChangedRef = useRef(onChanged);
  useEffect(() => { onChangedRef.current = onChanged; }, [onChanged]);

  const load = useCallback(async () => {
    const res = await getInquiryThread(inquiryId).catch((e: unknown) => ({ ok: false as const, error: actionErrorText(e) }));
    if (!res.ok) { setError(res.error); return null; }
    setError("");
    setThread(res.thread);
    return res.thread;
  }, [inquiryId]);

  /* Ouverture : fil et créneaux, puis « lu ». */
  useEffect(() => {
    let alive = true;
    void (async () => {
      const t = await load();
      if (alive && t?.ready && t.messages.some((m) => !m.mine && !m.readAt)) {
        await markInquiryThreadRead(inquiryId);
        onChangedRef.current?.(); // pastilles « non lu » de la liste
      }
    })();
    return () => { alive = false; };
  }, [inquiryId, load]);

  /* Temps réel : messages et créneaux de CETTE demande. */
  const ready = thread?.ready ?? false;
  const meId = thread?.me ?? "";
  useEffect(() => {
    if (!ready || !meId) return;
    const supabase = createClient();
    if (!supabase) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      channel = supabase
        .channel(`inquiry-${inquiryId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "inquiry_messages", filter: `inquiry_id=eq.${inquiryId}` }, (p) => {
          const m = p.new as { id: string; sender_id: string; body: string; created_at: string };
          if (m.sender_id === meId) return;
          setThread((t) => (t && !t.messages.some((x) => x.id === m.id)
            ? { ...t, messages: [...t.messages, { id: m.id, mine: false, body: m.body, createdAt: m.created_at, readAt: null }] }
            : t));
          void markInquiryThreadRead(inquiryId);
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "visit_slots", filter: `inquiry_id=eq.${inquiryId}` }, () => {
          void load().then(() => onChangedRef.current?.());
        })
        .subscribe();
    })();
    return () => { cancelled = true; if (channel) void supabase.removeChannel(channel); };
  }, [ready, meId, inquiryId, load]);

  if (error) return <p role="alert" className="text-[13px] text-[var(--danger-text)]">{error}</p>;
  if (!thread) {
    return (
      <div className="space-y-2" role="status" aria-label="Chargement…">
        <div className="skeleton h-4 w-1/2 rounded" />
        <div className="skeleton h-10 w-2/3 rounded-lg" />
      </div>
    );
  }
  if (!thread.ready) {
    return (
      <p role="status" className="flex items-start gap-3 rounded-lg border px-4 py-3 text-[13px] text-secondary-text">
        <Database className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        {NOT_READY}
      </p>
    );
  }

  const refresh = async () => { await load(); onChangedRef.current?.(); };

  return (
    <div className="space-y-6">
      <Slots
        inquiryId={inquiryId}
        thread={thread}
        closed={closed}
        onDone={refresh}
        onError={(e) => addToast(e, "error")}
        onAdded={(slots) => setThread((t) => (t ? { ...t, slots: [...t.slots, ...slots].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) } : t))}
      />
      <Messages
        inquiryId={inquiryId}
        thread={thread}
        otherName={otherName}
        onSent={(m) => { setThread((t) => (t ? { ...t, messages: [...t.messages, m] } : t)); onChangedRef.current?.(); }}
      />
    </div>
  );
}

/* ── Créneaux ───────────────────────────────────────────────────────────── */

type Row = { date: string; time: string; durationMin: SlotDuration };

function Slots({
  inquiryId, thread, closed, onDone, onError, onAdded,
}: {
  inquiryId: string;
  thread: Thread;
  closed: boolean;
  onDone: () => Promise<void>;
  onError: (e: string) => void;
  onAdded: (slots: VisitSlot[]) => void;
}) {
  const { addToast } = useToast();
  const [isPending, startTransition] = useAction();
  const [form, setForm] = useState<Row[] | null>(null);
  const seller = thread.role === "vendeur";
  const now = new Date();
  const open = openSlots(thread.slots, now);
  const left = Math.max(0, MAX_OPEN_SLOTS - open.length);
  /* Les créneaux utiles : en attente ou confirmés à venir, puis l'historique récent. */
  const upcoming = thread.slots.filter((s) => new Date(s.startsAt).getTime() > now.getTime() && (s.status === "propose" || s.status === "accepte"));
  const past = thread.slots.filter((s) => !upcoming.includes(s)).slice(-3);
  const blankRow = (): Row => ({ date: "", time: "", durationMin: 30 });

  const act = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) { onError(res.error); await onDone(); return; }
      addToast(success, "success");
      await onDone();
    });


  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
          <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden /> Créneaux de visite
        </h3>
        {seller && !closed && !form && left > 0 && (
          <Button type="button" size="sm" variant="outline" className="max-md:h-11" onClick={() => setForm([blankRow()])}>
            <CalendarPlus className="h-4 w-4" aria-hidden /> Proposer des créneaux
          </Button>
        )}
      </div>

      {upcoming.length === 0 && past.length === 0 && !form && (
        <p className="text-[13px] text-muted-foreground">
          {seller
            ? closed ? "Aucun créneau proposé." : `Proposez jusqu'à ${MAX_OPEN_SLOTS} créneaux : l'acheteur choisit celui qui lui convient.`
            : "Le propriétaire n'a pas encore proposé de créneau de visite."}
        </p>
      )}

      {(upcoming.length > 0 || past.length > 0) && (
        <ul className="divide-y border-y">
          {[...upcoming, ...past].map((s) => {
            const live = upcoming.includes(s);
            return (
              <li key={s.id} className={cn("flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between", !live && "text-muted-foreground")}>
                <div className="min-w-0">
                  <p className={cn("num text-[14px] first-letter:uppercase", live && "font-medium text-foreground")}>
                    {formatSlotRangeZurich(s.startsAt, s.durationMin, now)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-2 text-[12px] text-muted-foreground">
                    <StatusBadge tone={live ? SLOT_TONE[s.status] : "neutral"}>{live || s.status !== "propose" ? SLOT_STATUS_LABEL[s.status] : "Passé"}</StatusBadge>
                    {s.durationMin} min · heure de Zurich
                  </p>
                </div>
                {live && (
                  <div className="flex flex-wrap gap-2">
                    {!seller && s.status === "propose" && (
                      <Button type="button" size="sm" className="max-md:h-11" disabled={isPending}
                        onClick={() => act(() => acceptVisitSlot(s.id), "Visite confirmée. Le propriétaire est prévenu.")}>
                        <Check className="h-4 w-4" aria-hidden /> Choisir ce créneau
                      </Button>
                    )}
                    {s.status === "accepte" && (
                      <Button asChild size="sm" variant="outline" className="max-md:h-11">
                        <a href={`/api/visites/${s.id}/ics`} download>
                          <Download className="h-4 w-4" aria-hidden /> Ajouter à mon agenda
                        </a>
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="ghost" className="text-muted-foreground max-md:h-11" disabled={isPending}
                      onClick={() => act(() => cancelVisitSlot(s.id), s.status === "accepte" ? "Visite annulée. L'autre partie est prévenue." : "Créneau annulé.")}>
                      <X className="h-4 w-4" aria-hidden /> Annuler
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {upcoming.some((s) => s.status === "accepte") && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <CalendarCheck className="h-3.5 w-3.5" aria-hidden /> Visite confirmée : le fichier s&apos;ouvre dans votre agenda (Apple, Google, Outlook).
        </p>
      )}

      {seller && form && (
        <ProposeForm
          inquiryId={inquiryId}
          rows={form}
          setRows={setForm}
          left={left}
          onCancel={() => setForm(null)}
          onSaved={(slots) => { onAdded(slots); setForm(null); addToast(slots.length > 1 ? "Créneaux envoyés à l'acheteur." : "Créneau envoyé à l'acheteur.", "success"); }}
          onError={onError}
        />
      )}
    </div>
  );
}

function ProposeForm({
  inquiryId, rows, setRows, left, onCancel, onSaved, onError,
}: {
  inquiryId: string;
  rows: Row[];
  setRows: (r: Row[]) => void;
  left: number;
  onCancel: () => void;
  onSaved: (slots: VisitSlot[]) => void;
  onError: (e: string) => void;
}) {
  const [isPending, startTransition] = useAction();
  const [min] = useState(todayZurich);
  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rows.some((r) => !r.date || !r.time)) { onError("Indiquez la date et l'heure de chaque créneau."); return; }
    startTransition(async () => {
      const res = await proposeVisitSlots(inquiryId, rows);
      if (!res.ok) { onError(res.error); return; }
      onSaved(res.slots);
    });
  };

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-lg border p-4">
      <p className="text-[13px] text-secondary-text">
        Heure de Zurich. {left > 1 ? `Jusqu'à ${left} créneaux.` : "Un créneau."} L&apos;acheteur en choisit un ; les autres sont libérés.
      </p>
      {rows.map((r, i) => (
        <fieldset key={i} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_130px_auto] sm:items-end">
          <legend className="sr-only">Créneau {i + 1}</legend>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium">Date</span>
            <Input type="date" min={min} value={r.date} onChange={(e) => update(i, { date: e.target.value })} required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium">Heure</span>
            <Input type="time" step={900} value={r.time} onChange={(e) => update(i, { time: e.target.value })} required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium">Durée</span>
            <NativeSelect value={r.durationMin} onChange={(e) => update(i, { durationMin: Number(e.target.value) as SlotDuration })}>
              {SLOT_DURATIONS.map((d) => <option key={d} value={d}>{d} minutes</option>)}
            </NativeSelect>
          </label>
          {rows.length > 1 ? (
            <Button type="button" variant="ghost" size="icon" aria-label={`Retirer le créneau ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
              <X className="h-4 w-4" aria-hidden />
            </Button>
          ) : <span className="hidden sm:block sm:w-10" aria-hidden />}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button type="submit" size="sm" className="max-md:h-11" disabled={isPending}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
          Envoyer {rows.length > 1 ? `les ${rows.length} créneaux` : "le créneau"}
        </Button>
        {rows.length < left && (
          <Button type="button" size="sm" variant="outline" className="max-md:h-11" onClick={() => setRows([...rows, { date: rows[rows.length - 1]?.date ?? "", time: "", durationMin: rows[rows.length - 1]?.durationMin ?? 30 }])}>
            <Plus className="h-4 w-4" aria-hidden /> Un autre créneau
          </Button>
        )}
        <Button type="button" size="sm" variant="ghost" className="max-md:h-11" onClick={onCancel}>Annuler</Button>
      </div>
    </form>
  );
}

/* ── Fil de messages ────────────────────────────────────────────────────── */

function Messages({
  inquiryId, thread, otherName, onSent,
}: {
  inquiryId: string;
  thread: Thread;
  otherName: string;
  onSent: (m: Thread["messages"][number]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useAction();
  const listRef = useRef<HTMLOListElement>(null);
  const count = thread.messages.length;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  const send = () => {
    if (!draft.trim()) return;
    startTransition(async () => {
      const res = await sendInquiryMessage(inquiryId, draft);
      if (!res.ok) { setError(res.error); return; }
      setDraft("");
      setError("");
      onSent(res.message);
    });
  };

  return (
    <div>
      <h3 className="mb-2.5 text-[13px] font-semibold">Échange avec {otherName}</h3>
      {count === 0 ? (
        <p className="mb-3 text-[13px] text-muted-foreground">
          {thread.role === "vendeur"
            ? "Répondez ici : l'acheteur est prévenu par e-mail et retrouve l'échange dans son compte."
            : "Le propriétaire vous répondra ici. Vous pouvez aussi lui écrire."}
        </p>
      ) : (
        <ol ref={listRef} className="mb-3 max-h-[420px] space-y-1 overflow-y-auto rounded-lg bg-paper p-3 sm:p-4" aria-label="Messages">
          {thread.messages.map((m, i) => {
            const prev = thread.messages[i - 1];
            const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
            return (
              <li key={m.id}>
                {newDay && (
                  <p className="my-2 flex items-center gap-3 text-[12px] text-muted-foreground first-letter:uppercase">
                    <span className="h-px flex-1 bg-border" aria-hidden />
                    {dayKey(m.createdAt)}
                    <span className="h-px flex-1 bg-border" aria-hidden />
                  </p>
                )}
                <div className={cn("flex", m.mine ? "justify-end" : "justify-start", !newDay && prev?.mine === m.mine ? "mt-1" : "mt-2.5")}>
                  <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-xl px-3.5 py-2 text-[15px] leading-relaxed sm:max-w-[75%] md:text-sm",
                    m.mine ? "rounded-br-sm bg-leman text-primary-foreground" : "rounded-bl-sm border bg-card text-foreground")}>
                    <span className="sr-only">{m.mine ? "Vous : " : `${otherName} : `}</span>
                    {m.body}
                    <span className={cn("mt-0.5 flex items-center justify-end gap-1 text-[12px] tabular-nums", m.mine ? "text-primary-foreground/80" : "text-muted-foreground")}>
                      {formatTimeZurich(m.createdAt)}
                      {m.mine && (m.readAt ? <><CheckCheck className="h-3 w-3" aria-hidden /> lu</> : <Check className="h-3 w-3" aria-label="envoyé" />)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        {error && <p role="alert" className="mb-2 text-[13px] text-[var(--danger-text)]">{error}</p>}
        <div className="flex items-end gap-2 rounded-lg border border-input bg-card p-1.5 pl-3 transition-[border-color,box-shadow] duration-150 focus-within:border-leman focus-within:ring-[3px] focus-within:ring-leman/15">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Votre message à {otherName}</span>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={2000}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={`Écrire à ${otherName.replace(/\.$/, "")}…`} data-focus-ring="none"
              className="block max-h-40 min-h-10 w-full resize-none bg-transparent py-2 text-[15px] outline-none placeholder:text-muted-foreground md:text-sm" />
          </label>
          <Button type="submit" size="icon" disabled={isPending || !draft.trim()} aria-label="Envoyer le message" className="shrink-0">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
          </Button>
        </div>
        <p className="mt-1.5 text-[12px] text-muted-foreground"><span className="max-md:hidden">Entrée pour envoyer, Maj + Entrée pour aller à la ligne. </span>Conservé sur E-Dome.</p>
      </form>
    </div>
  );
}
