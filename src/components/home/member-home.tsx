import Link from "next/link";
import { formatNumber } from "@/lib/format";
import {
  ArrowRight, ArrowUpRight, Coins, Inbox, ImageOff, Gift, Check, Circle, Plus, Compass, Building2, UserRound, BarChart3,
  CalendarDays, MessageSquareText, Send, FileText,
} from "lucide-react";
import { CopilotButton } from "@/components/home/copilot-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { apporteurNetChf, primeEligible, type MyIntroduction, type MyPrime, type MyProperty } from "@/lib/my-property";
import type { Demande, PendingIntroduction } from "@/lib/demandes";
import type { SentDemande } from "@/lib/supabase/inquiry-thread-actions";
import type { SessionUser } from "@/lib/session-user";
import { cn } from "@/lib/utils";

/* ── Accueil MEMBRE : « ce qui demande votre attention » (REBUILD.md §3.2) ───

   Inspiré de l'Inbox de Linear et des checklists d'activation de Stripe et
   Shopify : l'accueil n'est pas une vitrine, c'est la liste de ce qu'il y a à
   faire maintenant, puis l'état réel du compte. Tout est calculé à partir de
   la base — un compte neuf voit des zéros et un chemin pour démarrer.

   Présentation (DESIGN.md §5.0, §5.10) : PageHeader · rangée de chiffres en un bloc divisé (Stripe) · liste « À
   faire » dans une carte ; en colonne, le démarrage et les raccourcis. */

const chf = (n: number) => `${formatNumber(n)} CHF`;

interface Todo {
  key: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
  prime?: boolean;
}

export function MemberHome({
  user,
  biens,
  primes,
  demandes,
  pending,
  intros,
  pendingAnswers = 0,
  settlementTodos = 0,
  sent = [],
  poolStrip,
  openInvoices = 0,
}: {
  user: SessionUser;
  biens: MyProperty[];
  primes: MyPrime[];
  demandes: Demande[];
  pending: PendingIntroduction[];
  intros: MyIntroduction[];
  /** Propositions en attente sur mes recherches à récompense. */
  pendingAnswers?: number;
  /** Règlements à payer ou à confirmer. */
  settlementTodos?: number;
  /** Factures E-Dome à payer (migration 019). */
  openInvoices?: number;
  /** Bandeau « La Part du réseau » (cagnotte du mois, ma place). */
  poolStrip?: React.ReactNode;
  /** Mes demandes envoyées (côté acheteur ou locataire) : réponses et créneaux. */
  sent?: SentDemande[];
}) {
  const activePrimes = primes.filter((p) => p.active);
  const primed = new Set(activePrimes.map((p) => p.propertyId));
  const online = biens.filter((b) => !b.soldTo);
  const newDemandes = demandes.filter((d) => d.status === "nouvelle");
  const openDemandes = demandes.filter((d) => d.status !== "conclue" && d.status !== "fermee");
  const noPhoto = online.filter((b) => b.images.length === 0);
  const unprimed = online.filter((b) => primeEligible(b.transactionType) && !primed.has(b.id));
  const accepted = intros.filter((i) => i.status === "acceptee");
  const dueNet = accepted.reduce((s, i) => s + apporteurNetChf(i.amountChf), 0);

  /* ── À faire, par ordre d'urgence ─────────────────────────────────────── */
  const todos: Todo[] = [];
  if (pending.length > 0)
    todos.push({
      key: "decide", href: "/demandes", icon: Coins, prime: true,
      title: `${pending.length} mise${pending.length > 1 ? "s" : ""} en relation à décider`,
      hint: "Un apporteur vous présente un contact. Acceptez pour recevoir ses coordonnées ; la commission suit les conditions de votre annonce.",
    });
  if (settlementTodos > 0)
    todos.push({
      key: "settle", href: "/reglements", icon: Coins, prime: true,
      title: `${settlementTodos} règlement${settlementTodos > 1 ? "s" : ""} à traiter`,
      hint: "Une commission à verser, ou un paiement reçu à confirmer.",
    });
  if (openInvoices > 0)
    todos.push({
      key: "invoices", href: "/factures", icon: FileText,
      title: `${openInvoices} facture${openInvoices > 1 ? "s" : ""} E-Dome à payer`,
      hint: "La part d'E-Dome sur une commission réglée. Scannez la QR-facture avec votre application bancaire.",
    });
  /* Côté acheteur ou locataire : la réponse du propriétaire et les créneaux
     proposés vivent dans Mes demandes (docs/DECOUVERTE-FONCTIONS.md). */
  const withSlots = sent.filter((d) => d.openSlots > 0);
  const slotCount = withSlots.reduce((s, d) => s + d.openSlots, 0);
  if (slotCount > 0)
    todos.push({
      key: "slots", href: withSlots.length === 1 ? `/mes-demandes?d=${withSlots[0].id}` : "/mes-demandes", icon: CalendarDays,
      title: `${slotCount} créneau${slotCount > 1 ? "x" : ""} de visite à choisir`,
      hint: withSlots.length === 1
        ? `Le propriétaire de « ${withSlots[0].property.title} » propose des dates. Choisissez-en une pour confirmer la visite.`
        : "Des propriétaires proposent des dates de visite. Choisissez-en une pour confirmer chaque visite.",
    });
  const withUnread = sent.filter((d) => d.unread > 0);
  const unreadCount = withUnread.reduce((s, d) => s + d.unread, 0);
  if (unreadCount > 0)
    todos.push({
      key: "replies", href: withUnread.length === 1 ? `/mes-demandes?d=${withUnread[0].id}` : "/mes-demandes", icon: MessageSquareText,
      title: `${unreadCount} message${unreadCount > 1 ? "s" : ""} non lu${unreadCount > 1 ? "s" : ""} sur vos demandes`,
      hint: withUnread.length === 1
        ? `${withUnread[0].sellerName} vous a répondu au sujet de « ${withUnread[0].property.title} ».`
        : "Des propriétaires vous ont répondu. L'échange se poursuit dans Mes demandes.",
    });
  if (pendingAnswers > 0)
    todos.push({
      key: "answers", href: "/demandes", icon: Coins, prime: true,
      title: `${pendingAnswers} proposition${pendingAnswers > 1 ? "s" : ""} sur vos recherches`,
      hint: "Quelqu'un pense avoir trouvé ce que vous cherchez. Accepter rend la récompense due ; refuser ne coûte rien.",
    });
  if (newDemandes.length > 0)
    todos.push({
      key: "new", href: "/demandes", icon: Inbox,
      title: `${newDemandes.length} nouvelle${newDemandes.length > 1 ? "s" : ""} demande${newDemandes.length > 1 ? "s" : ""}`,
      hint: "Répondre vite fait la différence : la plupart des acheteurs contactent plusieurs vendeurs.",
    });
  for (const b of noPhoto.slice(0, 2))
    todos.push({
      key: `photo-${b.id}`, href: "/mes-biens", icon: ImageOff,
      title: `« ${b.title} » n'a pas de photo`,
      hint: "Une annonce sans photo est rarement ouverte. Ajoutez-en au moins trois.",
    });
  for (const b of unprimed.slice(0, 2))
    todos.push({
      key: `prime-${b.id}`, href: "/mes-biens", icon: Gift, prime: true,
      title: `Proposez une commission sur « ${b.title} »`,
      hint: "Les apporteurs recommandent les biens à commission. Par défaut, vous ne payez que si la vente est conclue grâce à eux.",
    });

  /* ── Bien démarrer (checklist d'activation) ───────────────────────────── */
  const steps = [
    { done: Boolean(user.bio && user.city), label: "Compléter mon profil", href: "/parametres", icon: UserRound },
    { done: online.length > 0, label: "Publier mon premier bien", href: "/publier", icon: Plus },
    { done: activePrimes.length > 0, label: "Proposer une commission sur un bien", href: "/mes-biens", icon: Gift },
    { done: intros.length > 0, label: "Partager un premier lien d'apporteur", href: "/apporteurs", icon: Coins },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  const today = new Date().toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        eyebrow={today}
        title={`Bonjour ${user.firstName || "à vous"}`}
        description={
          todos.length > 0
            ? `${todos.length} chose${todos.length > 1 ? "s" : ""} demande${todos.length > 1 ? "nt" : ""} votre attention.`
            : "Rien d'urgent pour l'instant."
        }
        actions={
          <>
            <CopilotButton />
            <Button asChild>
              <Link href="/publier">
                <Plus className="h-4 w-4" aria-hidden /> Publier un bien
              </Link>
            </Button>
          </>
        }
      />

      <h2 className="sr-only">Chiffres clés</h2>
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card md:grid-cols-4 [&>*]:border-border max-md:[&>*:nth-child(-n+2)]:border-b max-md:[&>*:nth-child(odd)]:border-r md:[&>*+*]:border-l">
        <StatLink href="/mes-biens" icon={Building2} label="Biens en ligne" value={String(online.length)} />
        <StatLink href="/demandes" icon={Inbox} label="Demandes ouvertes" value={String(openDemandes.length)} />
        <StatLink href="/mes-biens" icon={Gift} label="Commissions actives" value={String(activePrimes.length)} />
        <StatLink
          href="/tableau-de-bord?vue=apports"
          icon={Coins}
          label="Gains apporteur"
          value={chf(dueNet)}
          hint="Net, mises en relation acceptées"
          commission={dueNet > 0}
        />
      </div>

      {poolStrip && <div className="mt-6">{poolStrip}</div>}

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ── À faire ──────────────────────────────────────────────────── */}
        <section aria-labelledby="todo-titre" className="min-w-0">
          {todos.length === 0 ? (
            <>
              <h2 id="todo-titre" className="mb-4 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">
                À faire
              </h2>
              <EmptyState
                icon={Check}
                title="Rien en attente"
                description={
                  doneCount < steps.length
                    ? "Pour démarrer, suivez la liste « Bien démarrer ». Les demandes et mises en relation apparaîtront ici."
                    : "Les nouvelles demandes et les mises en relation apparaîtront ici."
                }
              />
            </>
          ) : (
            <Card>
              <CardHeader className="border-b">
                <CardTitle id="todo-titre" className="flex items-center gap-2">
                  À faire
                  <Badge shape="pill" variant="leman">{todos.length}</Badge>
                </CardTitle>
                <CardDescription>Par ordre d&apos;urgence.</CardDescription>
              </CardHeader>
              <ul className="divide-y">
                {todos.map((t) => (
                  <li key={t.key}>
                    <Link
                      href={t.href}
                      className="group flex items-start gap-3.5 px-5 py-3.5 transition-colors duration-150 hover:bg-subtle/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-paper" aria-hidden>
                        <t.icon className="h-4 w-4 text-muted-foreground" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-medium text-foreground">{t.title}</span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{t.hint}</span>
                      </span>
                      <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>

        {/* ── Colonne : démarrage + raccourcis ─────────────────────────── */}
        <div className="space-y-4">
          {doneCount < steps.length && (
            <Card>
              <CardHeader className="pb-3 sm:pb-4">
                <CardTitle>Bien démarrer</CardTitle>
                <CardAction>
                  <span className="text-[13px] tabular-nums text-muted-foreground">
                    {doneCount}/{steps.length}
                  </span>
                </CardAction>
              </CardHeader>
              <div className="px-5 sm:px-6">
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-subtle"
                  role="progressbar"
                  aria-label="Progression du démarrage"
                  aria-valuemin={0}
                  aria-valuemax={steps.length}
                  aria-valuenow={doneCount}
                >
                  <div className="h-full rounded-full bg-leman" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
                </div>
              </div>
              <ul className="p-3">
                {steps.map((s) => (
                  <li key={s.label}>
                    <Link
                      href={s.href}
                      className={cn(
                        "flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-2 text-[14px] transition-colors duration-150 hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                        s.done ? "text-muted-foreground" : "text-foreground",
                      )}
                    >
                      {s.done ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-leman text-white">
                          <Check className="h-3 w-3" aria-hidden />
                        </span>
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-border-strong" aria-hidden />
                      )}
                      <span className="flex-1">
                        {s.label}
                        {s.done && <span className="sr-only"> (fait)</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-1 sm:pb-2">
              <CardTitle>Raccourcis</CardTitle>
            </CardHeader>
            <ul className="p-3 pt-0">
              <Shortcut href="/tableau-de-bord" icon={BarChart3} label="Tableau de bord en direct" />
              <Shortcut href="/explorer" icon={Compass} label="Explorer les biens" />
              <Shortcut href="/mes-biens" icon={Building2} label="Mes biens et commissions" />
              {sent.length > 0 && <Shortcut href="/mes-demandes" icon={Send} label="Mes demandes envoyées" />}
              <Shortcut href="/apporteurs" icon={Coins} label="Recommander et gagner" />
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatLink({
  href, icon, label, value, hint, commission = false,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint?: string;
  commission?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group relative block min-w-0 transition-colors duration-150 hover:bg-subtle/50 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <StatCard
        bare
        icon={icon}
        label={label}
        value={value}
        hint={hint}
        tone={commission ? "commission" : "default"}
        className="px-3.5 py-4 sm:p-5"
      />
      <ArrowUpRight
        className="absolute right-3 top-3 h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        aria-hidden
      />
    </Link>
  );
}

function Shortcut({
  href, icon: Icon, label,
}: { href: string; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <li>
      <Link
        href={href}
        className="group flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-[14px] text-foreground transition-colors duration-150 hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="flex-1">{label}</span>
        <ArrowRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden />
      </Link>
    </li>
  );
}
