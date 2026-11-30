"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, X, Send, Loader2, Wrench, ArrowUpRight } from "lucide-react";

/* ─── Assistant « Expert E-Dome » (drawer global) ─────────────────────────
   UI client de la Couche 1. Envoie l'historique à /api/ai/chat (qui applique
   quotas + LLM + outils côté serveur). S'ouvre partout via le bouton flottant
   ou l'événement window `edome:ai-open` (détail: { prompt }) — utilisé par les
   accroches contextuelles (ex: « Analyser ce bien » sur la fiche). */

interface Msg {
  role: "user" | "assistant";
  content: string;
  tools?: string[];
}

/* Ce que le Copilote sait vraiment faire (outils de src/lib/ai/tools.ts). */
const SUGGESTIONS = [
  "Quels biens avec commission sont en ligne ?",
  "Puis-je acheter un bien à 900'000 CHF avec 200'000 CHF de fonds propres et 150'000 CHF de revenu ?",
  "Comment se portent mes annonces ce mois-ci ?",
  "Calcule le rendement d'un bien à 500'000 CHF loué 1'800 CHF par mois",
];

function useSessionId(): string {
  const [id, setId] = useState("");
  useEffect(() => {
    try {
      let sid = localStorage.getItem("edome_ai_sid");
      if (!sid) {
        sid = `sid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem("edome_ai_sid", sid);
      }
      setId(sid);
    } catch {
      setId("anon");
    }
  }, []);
  return id;
}

/* `hideTrigger` : la coquille de la nouvelle génération (REBUILD.md) ouvre le
   copilote par le menu ⌘K, le menu du compte et des boutons en contexte — le
   bouton flottant, qui chevauchait le contenu, n'est plus affiché. */
export function AiAssistant({ hideTrigger = false }: { hideTrigger?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const sessionId = useSessionId();
  const pathname = usePathname();
  const scrollRef = useRef<HTMLDivElement>(null);

  const currentPropertyId = pathname?.startsWith("/explorer/")
    ? pathname.split("/")[2] || undefined
    : undefined;

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;
      const nextMessages: Msg[] = [...messages, { role: "user", content: trimmed }];
      setMessages(nextMessages);
      setInput("");
      setLoading(true);
      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
            sessionId: sessionId || "anon",
            context: { currentPropertyId, route: pathname },
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setMessages((m) => [
            ...m,
            { role: "assistant", content: data.message || "Une erreur est survenue. Réessayez." },
          ]);
        } else {
          setMessages((m) => [
            ...m,
            { role: "assistant", content: data.text, tools: (data.toolTrace ?? []).map((t: { name: string }) => t.name) },
          ]);
        }
      } catch {
        setMessages((m) => [...m, { role: "assistant", content: "Connexion à l'assistant impossible. Réessayez." }]);
      } finally {
        setLoading(false);
      }
    },
    [messages, loading, sessionId, currentPropertyId, pathname],
  );

  // Ouverture + envoi via événement global (accroches contextuelles).
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ prompt?: string }>).detail;
      setOpen(true);
      if (detail?.prompt) setTimeout(() => send(detail.prompt!), 50);
    };
    window.addEventListener("edome:ai-open", handler as EventListener);
    return () => window.removeEventListener("edome:ai-open", handler as EventListener);
  }, [send]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  return (
    <>
      {/* Bouton flottant */}
      {!open && !hideTrigger && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Ouvrir l'assistant IA"
          data-tour="ai-assistant"
          className="fixed bottom-24 right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-primary-foreground shadow-overlay transition-colors duration-150 hover:bg-leman-hover md:bottom-8"
        >
          <Sparkles className="h-5 w-5" aria-hidden />
          <span className="hidden text-sm font-medium sm:inline">Expert&nbsp;IA</span>
        </button>
      )}

      {/* Panneau latéral */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Assistant Expert E-Dome">
          <div className="absolute inset-0 animate-fade-in bg-ink/40" onClick={() => setOpen(false)} />
          <div className="relative z-10 flex h-full w-full animate-slide-in-right flex-col overflow-hidden border-l bg-card shadow-overlay sm:w-[440px]">
            {/* En-tête */}
            <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b pl-4 pr-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-leman" aria-hidden />
                <p className="shrink-0 text-[15px] font-semibold leading-tight tracking-[-0.01em]">Copilote</p>
                <span className="hidden truncate text-[13px] text-muted-foreground min-[380px]:inline">Annonces · financement · vos chiffres</span>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Fermer" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-subtle hover:text-foreground max-md:h-11 max-md:w-11">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 space-y-6 overflow-y-auto px-4 py-5 sm:px-5">
              {messages.length === 0 && (
                <div className="space-y-6">
                  <div className="flex items-start gap-3">
                    <BotMark />
                    <p className="min-w-0 pt-0.5 text-[14px] leading-relaxed text-foreground">
                      Bonjour, je suis le Copilote d&apos;E-Dome. Je m&apos;appuie sur les annonces réelles et sur vos propres chiffres pour <b className="font-semibold">trouver un bien</b>, <b className="font-semibold">vérifier un financement</b>, <b className="font-semibold">calculer un rendement</b> ou <b className="font-semibold">faire le point sur vos annonces</b>.
                    </p>
                  </div>
                  <div>
                    <p className="mb-2 text-[13px] font-medium text-muted-foreground">Suggestions</p>
                    <div className="overflow-hidden rounded-lg border">
                      {SUGGESTIONS.map((s, i) => (
                        <button
                          key={s}
                          onClick={() => send(s)}
                          className={`group flex min-h-11 w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] text-secondary-text transition-colors duration-150 hover:bg-subtle hover:text-foreground ${i > 0 ? "border-t" : ""}`}
                        >
                          <span className="flex-1">{s}</span>
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {messages.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="flex justify-end">
                    <div className="max-w-[85%] whitespace-pre-wrap rounded-xl rounded-br-md bg-subtle px-3.5 py-2.5 text-[14px] leading-relaxed text-foreground">
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div key={i} className="flex items-start gap-3">
                    <BotMark />
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="whitespace-pre-wrap text-[14px] leading-relaxed text-foreground">{m.content}</div>
                      {m.tools && m.tools.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {m.tools.map((t, j) => (
                            <span key={j} className="inline-flex min-h-[22px] items-center gap-1 rounded-md bg-subtle px-2 py-0.5 font-mono text-[12px] text-secondary-text">
                              <Wrench className="h-3 w-3 text-muted-foreground" aria-hidden />{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ),
              )}

              {loading && (
                <div className="flex items-start gap-3" role="status">
                  <BotMark />
                  <div className="min-w-0 flex-1 space-y-2 pt-1.5">
                    <span className="sr-only">L&apos;expert réfléchit…</span>
                    <div aria-hidden className="skeleton h-3 w-4/5 rounded" />
                    <div aria-hidden className="skeleton h-3 w-3/5 rounded" />
                  </div>
                </div>
              )}
            </div>

            {/* Saisie */}
            <div className="shrink-0 border-t px-4 pb-4 pt-3 sm:px-5">
              <form
                onSubmit={(e) => { e.preventDefault(); send(input); }}
                className="flex items-end gap-2 rounded-lg border border-input bg-card p-1.5 pl-3 transition-[border-color,box-shadow] duration-150 focus-within:border-leman focus-within:ring-[3px] focus-within:ring-leman/15"
              >
                <label className="min-w-0 flex-1">
                  <span className="sr-only">Votre question</span>
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
                    placeholder="Posez votre question immobilière…"
                    rows={1}
                    data-focus-ring="none"
                    className="block max-h-32 min-h-10 w-full resize-none bg-transparent py-2 text-[15px] text-foreground outline-none placeholder:text-muted-foreground md:text-[14px]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Envoyer"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-colors duration-150 hover:bg-leman-hover disabled:opacity-40 max-md:h-11 max-md:w-11"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
                </button>
              </form>
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                Calculs indicatifs, à vérifier : ce n&apos;est pas un conseil financier.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* Repère de l'assistant devant ses réponses : cercle bordé, icône léman. */
function BotMark() {
  return (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-card text-leman">
      <Sparkles className="h-3.5 w-3.5" />
    </span>
  );
}
