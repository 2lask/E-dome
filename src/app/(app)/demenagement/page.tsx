import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Sparkles, Truck, ShieldCheck, Clock3 } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { listMyMoveRequests } from "@/lib/supabase/move-actions";
import { MoveForm } from "@/components/demenagement/move-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { frDay } from "@/lib/my-property";
import { MOVE_STATUS_LABEL, SERVICE_LABEL, isMoveService, type MoveService } from "@/lib/demenagement";

export const metadata: Metadata = pageMetadata({
  title: "Déménagement : nettoyage de fin de bail, déménageurs — devis gratuits",
  description: "Décrivez votre déménagement une fois : nettoyage avec garantie de remise, transport, débarras. Jusqu'à trois devis d'artisans de votre région.",
  path: "/demenagement",
});

/* ── /demenagement — le service du moment de vérité ──────────────────────────
   Celui qui remet son bail ou trouve un logement doit, la même semaine, faire
   nettoyer (avec garantie de remise), transporter, débarrasser. On le lui
   propose au bon moment, en une demande. Préremplissage : ?depuis=&service=&bien= */

export default async function DemenagementPage({
  searchParams,
}: {
  searchParams: Promise<{ depuis?: string; service?: string; bien?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const { requests, ready } = user ? await listMyMoveRequests() : { requests: [], ready: true };
  const service = (sp.service ?? "").split(",").filter(isMoveService) as MoveService[];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        variant="display"
        className="mb-10 pt-2 md:mb-14 md:pt-10"
        eyebrow="Déménagement"
        title="Un déménagement, une seule demande"
        description="Nettoyage de fin de bail, déménageurs, débarras : décrivez votre besoin une fois, recevez jusqu'à trois devis d'artisans de votre région. Gratuit et sans engagement."
      />

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14">
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground">Votre demande de devis</h2>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            {ready ? (
              <MoveForm
                defaults={{
                  name: user ? `${user.firstName} ${user.lastName}`.trim() : "",
                  email: user?.email ?? "",
                  fromCity: (sp.depuis ?? "").slice(0, 80),
                  services: service,
                  propertyId: /^[0-9a-f-]{36}$/i.test(sp.bien ?? "") ? sp.bien! : "",
                }}
              />
            ) : (
              <p role="status" className="rounded-lg chip-warning-soft px-3 py-2.5 text-[13px]">Le service ouvre bientôt.</p>
            )}
          </CardContent>
        </Card>

        <aside aria-label="Ce qui est inclus" className="lg:sticky lg:top-8 lg:self-start">
          <h2 className="font-[family-name:var(--font-display)] text-[24px] font-medium leading-tight tracking-[-0.015em] text-foreground">Ce qui est inclus</h2>
          <ul className="mt-5 divide-y border-y">
            {[
              { icon: Sparkles, t: "Garantie de remise", d: "Le nettoyage de fin de bail est refait si la régie le refuse à l'état des lieux (selon l'artisan, précisé dans son devis)." },
              { icon: Truck, t: "Tout en une fois", d: "Nettoyage, transport, débarras, peinture, garde-meubles." },
              { icon: Clock3, t: "Devis rapides", d: "Les artisans vous contactent directement." },
              { icon: ShieldCheck, t: "Vos coordonnées protégées", d: "Transmises à trois artisans au plus, jamais revendues ailleurs." },
            ].map(({ icon: Icon, t, d }) => (
              <li key={t} className="flex gap-3.5 py-4">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-medium text-foreground">{t}</span>
                  <span className="mt-1 block text-[14px] leading-relaxed text-muted-foreground">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {requests.length > 0 && (
        <section className="mt-14" aria-labelledby="mes-demenagements">
          <h2 id="mes-demenagements" className="mb-4 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Vos demandes</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="min-w-0 flex-1">{r.services.map((s) => SERVICE_LABEL[s]).join(", ")} · {r.fromCity}{r.moveDate ? ` · ${frDay(r.moveDate)}` : ""}</span>
                <StatusBadge tone="neutral">{MOVE_STATUS_LABEL[r.status]}</StatusBadge>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 max-w-2xl text-[12px] leading-relaxed text-muted-foreground">
        E-Dome transmet votre demande ; le contrat se conclut directement entre vous et l&apos;artisan choisi. Vous pouvez
        demander l&apos;effacement de votre demande à tout moment (page Contact).
      </p>
    </div>
  );
}
