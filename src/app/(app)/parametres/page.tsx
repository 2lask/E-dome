import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, Download, FileText, Wallet, type LucideIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { EmailForm, PasswordForm, ProfileForm } from "@/components/settings/account-forms";
import { DeleteAccount } from "@/components/settings/delete-account";
import { LogoutButton } from "@/components/auth/logout-button";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Réglages", robots: { index: false, follow: false } };

/* ── /parametres — les réglages du compte ────────────────────────────────────
   Uniquement ce qui a un effet réel EN BASE : le profil public, l'adresse et
   le mot de passe, les e-mails, une copie de ses données, la suppression du
   compte. Les interrupteurs « profil public », « afficher l'e-mail », les
   rôles et le téléphone ont été retirés le 06.12.2026 : ils ne vivaient que
   dans le navigateur et laissaient croire à une protection inexistante. */

const SECTIONS = [
  { key: "profil", label: "Profil" },
  { key: "compte", label: "Connexion" },
  { key: "donnees", label: "Données et confidentialité" },
] as const;
type Key = (typeof SECTIONS)[number]["key"];

function Row({ href, icon: Icon, title, hint }: { href: string; icon: LucideIcon; title: string; hint: string }) {
  return (
    <Link href={href} className="card-lift flex min-h-14 items-center gap-3 rounded-xl border bg-card p-4 sm:p-5">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{hint}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold leading-snug tracking-[-0.015em]">{title}</h2>
      {hint && <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{hint}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
}

export default async function ParametresPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fparametres");
  const asked = (await searchParams).section;
  const section: Key = SECTIONS.find((s) => s.key === asked)?.key ?? (asked === "confidentialite" ? "donnees" : "profil");

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader className="mb-8" title="Réglages" description="Votre profil, votre connexion et vos données." />
      <div className="flex flex-col gap-6 md:flex-row md:gap-10">
        <nav aria-label="Sections des réglages" className="md:w-56 md:shrink-0">
          <ul className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:sticky md:top-6 md:mx-0 md:flex-col md:px-0">
            {SECTIONS.map((s) => (
              <li key={s.key} className="shrink-0">
                <Link
                  href={`/parametres?section=${s.key}`}
                  scroll={false}
                  aria-current={section === s.key ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-sm transition-colors duration-150 md:min-h-9",
                    section === s.key ? "bg-subtle font-medium text-foreground" : "text-secondary-text hover:bg-subtle/60 hover:text-foreground",
                  )}
                >
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 flex-1 space-y-5">
          {section === "profil" && (
            <>
              <Panel title="Profil public" hint="Les visiteurs voient votre photo, votre nom, votre ville, votre présentation et vos biens en ligne. Jamais votre e-mail.">
                <ProfileForm key={`${user.firstName}|${user.lastName}|${user.city}|${user.bio}`} user={user} />
              </Panel>
              <Button asChild variant="link"><Link href={`/profil/${user.id}`}>Voir mon profil public <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link></Button>
            </>
          )}

          {section === "compte" && (
            <>
              <Panel title="Adresse e-mail" hint="Elle sert à vous connecter et à recevoir vos notifications."><EmailForm email={user.email ?? ""} /></Panel>
              <Panel title="Mot de passe"><PasswordForm /></Panel>
              <Row href="/parametres/notifications" icon={Bell} title="Notifications par e-mail" hint="Demandes, messages, décisions, paiements" />
              <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <p className="text-[14px] text-secondary-text">Se déconnecter de cet appareil</p>
                <LogoutButton className="min-h-11 shrink-0 rounded-lg md:min-h-10" />
              </Card>
            </>
          )}

          {section === "donnees" && (
            <>
              <div className="grid gap-3 lg:grid-cols-2">
                <Row href="/reglements" icon={Wallet} title="Règlements" hint="Commissions et coordonnées de versement" />
                <Row href="/factures" icon={FileText} title="Factures" hint="La part d'E-Dome sur vos commissions" />
              </div>
              <Panel title="Une copie de vos données" hint="Un fichier avec votre profil, vos annonces, vos demandes, vos messages, vos règlements et vos alertes.">
                <Button asChild variant="outline"><a href="/api/mes-donnees" download><Download className="h-4 w-4" aria-hidden /> Télécharger mes données</a></Button>
              </Panel>
              <Panel title="Supprimer mon compte" hint="Nous vérifions d'abord qu'aucun règlement n'est en cours, puis nous vous disons ce qui est effacé. Les factures sont gardées dix ans, comme la loi l'exige.">
                <DeleteAccount />
              </Panel>
              <Button asChild variant="link"><Link href="/confidentialite">Politique de confidentialité</Link></Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
