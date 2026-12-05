import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { isAdminEmail } from "@/lib/supabase/admin-guard";
import { buildEmail } from "@/lib/email/templates";
import { EMAIL_SAMPLES } from "@/lib/email/samples";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Aperçu des e-mails", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /admin/emails — aperçu de chaque e-mail de notification ─────────────────
   Accès : EXACTEMENT le même contrôle que /admin/confiance — une personne
   connectée dont l'adresse figure dans EDOME_ADMIN_EMAILS. Rien n'est envoyé
   d'ici : la page rend les modèles (src/lib/email/templates.ts) sur des
   données d'exemple (src/lib/email/samples.ts). L'aperçu HTML est isolé dans
   une iframe `sandbox` vide (ni script, ni navigation, ni même origine). */

type Search = { type?: string; largeur?: string };

export default async function EmailsAdminPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fadmin%2Femails");
  if (!isAdminEmail(user.email)) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-[20px] font-semibold tracking-[-0.01em]">Accès réservé</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">
          Réservé à l&apos;équipe (variable <code className="rounded bg-subtle px-1">EDOME_ADMIN_EMAILS</code>).
        </p>
      </div>
    );
  }

  const { type, largeur } = await searchParams;
  const sample = EMAIL_SAMPLES.find((s) => s.id === type) ?? EMAIL_SAMPLES[0];
  const mobile = largeur === "mobile";
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://e-dome.example";
  const email = buildEmail(sample.notice, site);
  const href = (id: string, m = mobile) => `/admin/emails?type=${encodeURIComponent(id)}${m ? "&largeur=mobile" : ""}`;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow="Pilotage"
        title="Aperçu des e-mails"
        description={
          <>
            Chaque e-mail de notification, rendu sur un jeu de données d&apos;exemple. Rien n&apos;est envoyé depuis cette page.
          </>
        }
        actions={
          <nav aria-label="Pilotage" className="flex items-center gap-1 text-[14px]">
            <Link href="/admin/confiance" className="inline-flex h-10 items-center rounded-lg px-3 font-medium text-leman transition-colors duration-150 hover:bg-subtle max-md:h-11">Confiance</Link>
            <Link href="/admin/traction" className="inline-flex h-10 items-center rounded-lg px-3 font-medium text-leman transition-colors duration-150 hover:bg-subtle max-md:h-11">Traction</Link>
          </nav>
        }
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label="Types d'e-mail">
          <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-muted-foreground">{EMAIL_SAMPLES.length} e-mails</p>
          <ul className="grid gap-0.5 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {EMAIL_SAMPLES.map((s) => {
              const active = s.id === sample.id;
              return (
                <li key={s.id}>
                  <Link
                    href={href(s.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block rounded-lg px-3 py-2 text-[14px] leading-snug transition-colors duration-150 max-md:min-h-11",
                      active ? "bg-leman-soft font-medium text-leman-text" : "text-secondary-text hover:bg-subtle hover:text-foreground",
                    )}
                  >
                    {s.label}
                    <span className="block text-[12px] font-normal text-muted-foreground">{s.recipient}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section aria-labelledby="apercu-titre" className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="apercu-titre" className="text-[18px] font-semibold tracking-[-0.01em]">{sample.label}</h2>
            <span className="rounded-md chip-warning-soft px-2 py-0.5 text-[12px] font-medium">exemple</span>
          </div>
          <dl className="mt-4 grid gap-x-6 gap-y-2 rounded-lg border bg-card p-4 text-[14px] sm:grid-cols-[120px_minmax(0,1fr)]">
            <dt className="text-muted-foreground">Objet</dt>
            <dd className="font-medium">{email.subject}</dd>
            <dt className="text-muted-foreground">Destinataire</dt>
            <dd>{sample.recipient}</dd>
            <dt className="text-muted-foreground">Type</dt>
            <dd><code className="font-mono text-[13px]">{sample.kind}</code></dd>
            <dt className="text-muted-foreground">En-têtes</dt>
            <dd className="break-all font-mono text-[13px]">
              {email.headers ? Object.entries(email.headers).map(([k, v]) => `${k}: ${v}`).join(" · ") : "aucun (transactionnel)"}
            </dd>
            <dt className="text-muted-foreground">Liens vers</dt>
            <dd className="break-all font-mono text-[13px]">{site}</dd>
          </dl>

          <div className="mt-6 flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold">Version HTML</h3>
            <div role="group" aria-label="Largeur de l'aperçu" className="inline-flex rounded-lg bg-subtle p-0.5 text-[13px]">
              <Link href={href(sample.id, false)} aria-current={!mobile ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 max-md:min-h-11 max-md:py-3", !mobile ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>Bureau</Link>
              <Link href={href(sample.id, true)} aria-current={mobile ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 max-md:min-h-11 max-md:py-3", mobile ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>Mobile 375 px</Link>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto rounded-lg border bg-subtle p-3">
            <iframe
              title={`Aperçu de l'e-mail « ${sample.label} » (exemple)`}
              srcDoc={email.html}
              sandbox=""
              className="mx-auto block h-[760px] rounded-md border bg-white"
              style={{ width: mobile ? 375 : "100%", maxWidth: mobile ? 375 : 680 }}
            />
          </div>

          <h3 className="mt-8 text-[15px] font-semibold">Version texte</h3>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-lg border bg-card p-4 font-mono text-[13px] leading-relaxed text-secondary-text">{email.text}</pre>
        </section>
      </div>
    </div>
  );
}
