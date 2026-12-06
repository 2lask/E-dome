import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Wallet, ArrowDownLeft, AlertTriangle, FileText, ArrowRight } from "lucide-react";
import { listMyInvoices } from "@/lib/supabase/invoice-actions";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getMyPayout, listMySettlements } from "@/lib/supabase/settlement-actions";
import { SettlementCard } from "@/components/reglements/settlement-card";
import { PayoutForm } from "@/components/reglements/payout-form";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Règlements", robots: { index: false, follow: false } };

/* ── /reglements — à payer, à recevoir ───────────────────────────────────────
   Le dernier maillon du moteur : une prime acceptée doit être PAYÉE. Pilote
   sans intermédiaire financier (TWINT, virement) ; la confirmation des deux
   côtés laisse une trace. Présentation : DESIGN.md (en-tête, chiffres clés,
   listes, cartes). */

export default async function ReglementsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Freglements");
  const [{ settlements, ready }, payout, { invoices }] = await Promise.all([listMySettlements(), getMyPayout(), listMyInvoices()]);
  const openInvoices = invoices.filter((i) => i.status === "emise");
  const done = settlements.filter((s) => s.status === "confirmed");
  const toPay = settlements.filter((s) => s.role === "payer" && s.status !== "confirmed");
  const toReceive = settlements.filter((s) => s.role === "payee" && s.status !== "confirmed");
  const dueOut = toPay.filter((s) => s.status === "due").reduce((t, s) => t + s.netChf, 0);
  const pendingIn = toReceive.filter((s) => s.status === "due" || s.status === "declared").reduce((t, s) => t + s.netChf, 0);
  const received = done.filter((s) => s.role === "payee").reduce((t, s) => t + s.netChf, 0);
  const openOut = toPay.filter((s) => s.status === "due").length;
  const openIn = toReceive.filter((s) => s.status === "due" || s.status === "declared").length;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        title="Règlements"
        description={
          <>
            Les commissions dues. Le vendeur verse le montant net directement à l&apos;apporteur (TWINT ou virement),
            puis chacun confirme. E-Dome ne détient jamais votre argent.
          </>
        }
      />

      {/* Chiffres clés : une rangée sans cadre. */}
      <div className="mb-10 grid grid-cols-1 divide-y border-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <StatCard bare className="py-4 sm:py-5 sm:pr-6" label="À payer" value={`${formatNumber(dueOut)} CHF`} hint={openOut > 0 ? `${openOut} règlement${openOut > 1 ? "s" : ""} en attente` : "rien en attente"} />
        <StatCard bare className="py-4 sm:px-6 sm:py-5" label="À recevoir" value={`${formatNumber(pendingIn)} CHF`} tone={pendingIn > 0 ? "commission" : "default"} hint={openIn > 0 ? `${openIn} règlement${openIn > 1 ? "s" : ""} en cours` : "rien en cours"} />
        <StatCard bare className="py-4 sm:py-5 sm:pl-6" label="Déjà reçu" value={`${formatNumber(received)} CHF`} hint="confirmé par vous" />
      </div>

      {invoices.length > 0 && (
        <Link
          href="/factures"
          className="card-lift mb-6 flex items-center gap-3 rounded-xl border bg-card px-4 py-3.5 text-[14px]"
        >
          <FileText className="h-4 w-4 shrink-0 text-leman" aria-hidden />
          <span className="flex-1">
            {openInvoices.length > 0
              ? <><strong className="font-semibold">{openInvoices.length} facture{openInvoices.length > 1 ? "s" : ""} E-Dome à payer</strong> · la part de 12 % sur vos commissions réglées, par QR-facture</>
              : "Vos factures E-Dome : tout est payé"}
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      )}

      {!ready && (
        <p role="status" className="mb-6 flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-[13px]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          Les règlements arrivent bientôt (base à mettre à jour, migration 008).
        </p>
      )}

      {!payout && toReceive.length > 0 && (
        <p className="mb-6 flex items-start gap-3 rounded-lg bg-warning-soft px-4 py-3 text-[13px] text-[var(--warning-text)]">
          <Wallet className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span><strong className="font-semibold">Indiquez où vous payer</strong> (TWINT ou IBAN) : sans cela, on ne peut pas vous verser vos gains.</span>
        </p>
      )}

      <div className="space-y-10">
        {toPay.length > 0 && (
          <section aria-labelledby="a-payer-t">
            <SectionTitle id="a-payer-t" title="À payer" count={toPay.length} />
            <ul className="space-y-3">{toPay.map((s) => <SettlementCard key={s.id} s={s} />)}</ul>
          </section>
        )}

        <section aria-labelledby="a-recevoir-t">
          <SectionTitle id="a-recevoir-t" title="À recevoir" count={toReceive.length} />
          {toReceive.length === 0 ? (
            <EmptyState
              icon={ArrowDownLeft}
              title="Rien pour l'instant"
              description="Recommandez un bien avec votre lien : quand la vente se conclut, votre commission apparaît ici."
              className="items-start rounded-none border-x-0 border-b-0 bg-transparent px-0 py-6 text-left"
            />
          ) : (
            <ul className="space-y-3">{toReceive.map((s) => <SettlementCard key={s.id} s={s} />)}</ul>
          )}
        </section>

        {done.length > 0 && (
          <section aria-labelledby="termines-t">
            <SectionTitle id="termines-t" title="Terminés" count={done.length} />
            <ul className="space-y-3">{done.map((s) => <SettlementCard key={s.id} s={s} />)}</ul>
          </section>
        )}

        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10" aria-label="Coordonnées et calcul">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Où vous payer</CardTitle>
              <CardDescription>TWINT ou IBAN, au choix.</CardDescription>
            </CardHeader>
            <CardContent className="pt-5 sm:pt-6">
              <PayoutForm initial={payout} />
            </CardContent>
          </Card>
          <div className="h-fit border-t pt-5 lg:border-t-0 lg:pt-6">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Comment c&apos;est calculé</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">La répartition de chaque commission.</p>
            <div className="mt-5 space-y-3 text-[13px] leading-relaxed text-muted-foreground">
              {/* La répartition réelle de chaque commission : 88 % / 12 %. */}
              <div aria-hidden>
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                  <span className="h-full w-[88%] bg-leman" />
                  <span className="h-full w-[12%] bg-chart-5" />
                </div>
                <div className="mt-2 flex justify-between text-[12px]">
                  <span><strong className="num font-semibold text-foreground">88&nbsp;%</strong> apporteur</span>
                  <span><strong className="num font-semibold text-foreground">12&nbsp;%</strong> E-Dome</span>
                </div>
              </div>
              <p>La commission est celle que le vendeur a fixée : un montant, ou un pourcentage du prix final. La part E-Dome (12 %, 3 CHF minimum) est comprise dedans : l&apos;apporteur reçoit le net, le vendeur ne paie jamais plus que la commission promise.</p>
              <p>E-Dome facture sa part au vendeur une fois le paiement confirmé, par QR-facture à 30 jours.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function SectionTitle({ id, title, count }: { id: string; title: string; count: number }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <h2 id={id} className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">{title}</h2>
      {count > 0 && <span className="num text-[13px] font-medium text-muted-foreground">{count}</span>}
    </div>
  );
}
