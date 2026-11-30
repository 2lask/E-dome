import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wallet, ArrowDownLeft, AlertTriangle } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getMyPayout, listMySettlements } from "@/lib/supabase/settlement-actions";
import { SettlementCard } from "@/components/reglements/settlement-card";
import { PayoutForm } from "@/components/reglements/payout-form";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  const [{ settlements, ready }, payout] = await Promise.all([listMySettlements(), getMyPayout()]);
  const toPay = settlements.filter((s) => s.role === "payer");
  const toReceive = settlements.filter((s) => s.role === "payee");
  const dueOut = toPay.filter((s) => s.status === "due").reduce((t, s) => t + s.netChf, 0);
  const pendingIn = toReceive.filter((s) => s.status === "due" || s.status === "declared").reduce((t, s) => t + s.netChf, 0);
  const received = toReceive.filter((s) => s.status === "confirmed").reduce((t, s) => t + s.netChf, 0);
  const openOut = toPay.filter((s) => s.status === "due").length;
  const openIn = toReceive.filter((s) => s.status === "due" || s.status === "declared").length;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        title="Règlements"
        description={
          <>
            Chaque prime ou récompense acceptée devient un règlement. Le payeur verse le montant net directement à
            l&apos;apporteur (TWINT ou virement), puis chacun confirme. E-Dome ne détient jamais votre argent.
          </>
        }
      />

      <StatGrid cols={3} className="mb-10 grid-cols-1 sm:grid-cols-3">
        <StatCard label="À payer" value={`${formatNumber(dueOut)} CHF`} hint={openOut > 0 ? `${openOut} règlement${openOut > 1 ? "s" : ""} en attente` : undefined} />
        <StatCard label="À recevoir" value={`${formatNumber(pendingIn)} CHF`} tone={pendingIn > 0 ? "commission" : "default"} hint={openIn > 0 ? `${openIn} règlement${openIn > 1 ? "s" : ""} en cours` : undefined} />
        <StatCard label="Déjà reçu" value={`${formatNumber(received)} CHF`} />
      </StatGrid>

      {!ready && (
        <p role="status" className="mb-6 flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-[13px]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          Les règlements arrivent bientôt (base à mettre à jour, migration 008).
        </p>
      )}

      {!payout && toReceive.length > 0 && (
        <p className="mb-6 flex items-start gap-3 rounded-lg border border-[var(--warning-soft)] bg-warning-soft px-4 py-3 text-[13px] text-[var(--warning-text)]">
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
              description="Présentez un contact sur un bien à prime ou répondez à une recherche : chaque acceptation apparaît ici."
            />
          ) : (
            <ul className="space-y-3">{toReceive.map((s) => <SettlementCard key={s.id} s={s} />)}</ul>
          )}
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]" aria-label="Coordonnées et calcul">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Où vous payer</CardTitle>
              <CardDescription>TWINT ou IBAN, au choix.</CardDescription>
            </CardHeader>
            <CardContent className="pt-5 sm:pt-6">
              <PayoutForm initial={payout} />
            </CardContent>
          </Card>
          <Card className="h-fit">
            <CardHeader className="border-b">
              <CardTitle>Comment c&apos;est calculé</CardTitle>
              <CardDescription>La répartition de chaque commission.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-5 text-[13px] leading-relaxed text-muted-foreground sm:pt-6">
              {/* La répartition réelle de chaque commission : 88 % / 12 %. */}
              <div aria-hidden>
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                  <span className="h-full w-[88%] bg-leman" />
                  <span className="h-full w-[12%] bg-chart-5" />
                </div>
                <div className="mt-2 flex justify-between text-[12px]">
                  <span><strong className="font-semibold tabular-nums text-foreground">88 %</strong> apporteur</span>
                  <span><strong className="font-semibold tabular-nums text-foreground">12 %</strong> E-Dome</span>
                </div>
              </div>
              <p>Montant fixe annoncé, dû à l&apos;acceptation. La part E-Dome (12 %, 3 CHF minimum) est comprise dans ce montant : l&apos;apporteur reçoit le net, le payeur ne paie jamais plus que l&apos;annonce.</p>
              <p>Phase pilote : la part E-Dome est enregistrée mais pas encore encaissée ; elle le sera avec le paiement intégré.</p>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}

function SectionTitle({ id, title, count }: { id: string; title: string; count: number }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <h2 id={id} className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">{title}</h2>
      {count > 0 && <Badge variant="secondary">{count}</Badge>}
    </div>
  );
}
