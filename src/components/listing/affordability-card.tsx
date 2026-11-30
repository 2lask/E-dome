"use client";

import { useId, useState } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { affordability } from "@/lib/affordability";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── « Puis-je me l'offrir ? » — capacité financière indicative ─────────────
   La première question d'un acheteur, en dix secondes : la règle usuelle des
   banques suisses appliquée au prix de CE bien. Rien n'est envoyé ni
   enregistré : le calcul se fait dans le navigateur. Le titre est porté par
   la section de la fiche qui l'accueille. */

const num = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;
const chf = (n: number) => `${formatNumber(Math.round(n))} CHF`;

export function AffordabilityCard({ price }: { price: number }) {
  const [equity, setEquity] = useState(String(Math.round(price * 0.2)));
  const [income, setIncome] = useState("");
  const uid = useId();
  const a = affordability(price, num(equity), num(income));
  const monthly = a.annualCost / 12;

  return (
    <div className="rounded-xl border bg-card">
      <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-fp`} className="text-[13px]">Fonds propres</Label>
          <Input id={`${uid}-fp`} value={equity ? formatNumber(num(equity)) : ""} onChange={(e) => setEquity(e.target.value)} inputMode="numeric" placeholder="0"
            trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-rev`} className="text-[13px]">Revenu brut annuel du ménage</Label>
          <Input id={`${uid}-rev`} value={income ? formatNumber(num(income)) : ""} onChange={(e) => setIncome(e.target.value)} inputMode="numeric" placeholder="0"
            trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} />
        </div>
      </div>

      <dl className="grid border-t sm:grid-cols-3 sm:divide-x max-sm:divide-y">
        <Tile label="Hypothèque" value={chf(a.loan)} sub={`${String(Math.round(a.equityShare * 1000) / 10).replace(".", ",")} % de fonds propres`} />
        <Tile label="Charges théoriques" value={`${chf(monthly)} / mois`} sub="intérêts 5 %, amortissement, entretien" />
        <Tile label="Revenu nécessaire" value={chf(a.requiredIncome)} sub="par an (charges ≤ 1/3)" />
      </dl>

      <div className="border-t p-5 sm:p-6">
        <ul className="space-y-2 text-[14px]">
          <Verdict ok={a.equityOk} text={a.equityOk ? "Fonds propres suffisants (au moins 20 % du prix)." : `Il faut en général au moins ${chf(a.requiredEquity)} de fonds propres (20 %).`} />
          {a.incomeOk !== null && (
            <Verdict ok={a.incomeOk} text={a.incomeOk
              ? `Charges à ${String(a.costShare).replace(".", ",")} % du revenu : dans la règle du tiers.`
              : `Charges à ${String(a.costShare).replace(".", ",")} % du revenu : au-delà du tiers admis en général.`} />
          )}
        </ul>
        <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
          Règle usuelle des banques suisses (taux théorique 5 %, amortissement et entretien ~1 % chacun, charges au plus un tiers du revenu brut). Chaque banque calcule à sa façon : ce n&apos;est ni un conseil ni une offre de crédit. Rien n&apos;est enregistré.
        </p>
      </div>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="px-5 py-4 sm:px-6">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[16px] font-semibold tabular-nums text-foreground">{value}</dd>
      <dd className="mt-0.5 text-[12px] text-muted-foreground">{sub}</dd>
    </div>
  );
}

function Verdict({ ok, text }: { ok: boolean; text: string }) {
  const Icon = ok ? CheckCircle2 : AlertTriangle;
  return (
    <li className="flex items-start gap-2">
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", ok ? "text-success" : "text-warning")} aria-hidden /> <span className="text-foreground">{text}</span>
    </li>
  );
}
