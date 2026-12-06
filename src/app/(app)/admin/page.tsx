import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Check, CircleDashed, HelpCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { loadAdminOverview, type TodoCount } from "@/lib/supabase/admin-overview";
import { PageHeader } from "@/components/ui/page-header";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Équipe", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /admin — la page de l'équipe ────────────────────────────────────────────
   Ce qui attend une décision, puis l'état de la mise en service. L'ancienne
   console (catalogue fictif, porte par mot de passe) est supprimée. Accès : un
   compte de l'équipe (admin-guard.ts). */

const TODO: Record<TodoCount["key"], { href: string; one: string; many: string; none: string }> = {
  signalements: { href: "/admin/confiance", one: "signalement à examiner", many: "signalements à examiner", none: "Aucun signalement en attente" },
  factures: { href: "/admin/factures", one: "facture à encaisser", many: "factures à encaisser", none: "Aucune facture ouverte" },
  versements: { href: "/admin/part-du-reseau", one: "versement de la Part du réseau", many: "versements de la Part du réseau", none: "Aucun versement à faire" },
  demenagements: { href: "/admin/demenagement", one: "déménagement à transmettre", many: "déménagements à transmettre", none: "Aucun déménagement à transmettre" },
};

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fadmin");
  if (!user.isAdmin) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-[20px] font-semibold tracking-[-0.01em]">Accès réservé</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">Cette page est réservée à l&apos;équipe E-Dome.</p>
      </div>
    );
  }
  const { todos, checks } = await loadAdminOverview();
  const required = checks.filter((c) => !c.optional);
  const done = required.filter((c) => c.ok).length;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader title="Équipe E-Dome" description="Ce qui attend une décision, et ce qui reste à régler avant l'ouverture." />

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="todo-t">
          <h2 id="todo-t" className="text-[18px] font-semibold tracking-[-0.01em]">À traiter</h2>
          <ul className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
            {todos.map(({ key, count }) => {
              const t = TODO[key];
              return (
                <li key={key}>
                  <Link href={t.href} className="group flex min-h-14 items-center gap-3 px-5 py-3 text-[14px] transition-colors duration-150 hover:bg-subtle">
                    <span className={cn("flex-1", count ? "font-medium" : "text-muted-foreground")}>
                      {count === null ? `${t.many[0].toUpperCase()}${t.many.slice(1)} : base à mettre à jour` : count === 0 ? t.none : <><span className="num">{formatNumber(count)}</span> {count > 1 ? t.many : t.one}</>}
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="pret-t">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="pret-t" className="text-[18px] font-semibold tracking-[-0.01em]">Mise en service</h2>
            <span className="num text-[13px] text-muted-foreground">{done} sur {required.length}</span>
          </div>
          <ul className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
            {checks.map((c) => {
              const Icon = c.ok ? Check : c.ok === null ? HelpCircle : CircleDashed;
              return (
                <li key={c.label} className="flex gap-3 px-5 py-3.5 text-[14px]">
                  <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", c.ok ? "text-leman" : "text-muted-foreground")} aria-hidden />
                  <div className="min-w-0">
                    <p className="font-medium">
                      {c.label}
                      <span className="sr-only"> : {c.ok ? "fait" : c.ok === null ? "non vérifiable" : "à faire"}</span>
                      {c.optional && <span className="font-normal text-muted-foreground"> · facultatif</span>}
                    </p>
                    {!c.ok && <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{c.help}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[13px] text-muted-foreground">La liste complète, démarches juridiques comprises, est dans LANCEMENT.md.</p>
        </section>
      </div>
    </div>
  );
}
