import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getEmailNotifications } from "@/lib/supabase/notification-actions";
import { EmailToggle } from "@/components/settings/email-toggle";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };

/* ── /parametres/notifications — la page vers laquelle pointent les e-mails ── */
export default async function NotificationsSettingsPage() {
  const on = await getEmailNotifications();
  if (on === null) redirect("/auth/connexion?redirect=%2Fparametres%2Fnotifications");

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        className="mb-8"
        back={
          <Link href="/parametres" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground md:min-h-9">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Réglages
          </Link>
        }
        title="Notifications"
        description="Ce qu'E-Dome vous envoie par e-mail, et quand."
      />

      <Card className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <label htmlFor="email-notifications" className="block cursor-pointer text-[15px] font-semibold leading-snug tracking-[-0.01em]">
              E-mails importants
            </label>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">Un e-mail court quand :</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-secondary-text marker:text-muted-foreground">
              <li>quelqu&apos;un vous écrit ou demande une visite pour un de vos biens ;</li>
              <li>un apporteur vous présente un contact, ou quelqu&apos;un répond à votre recherche ;</li>
              <li>votre mise en relation ou votre proposition est acceptée (ou refusée).</li>
            </ul>
            <p className="mt-4 border-t pt-4 text-[12px] leading-relaxed text-muted-foreground">Jamais de publicité. Les coordonnées d&apos;un tiers ne figurent jamais dans un e-mail : elles restent dans votre espace.</p>
          </div>
          <EmailToggle id="email-notifications" initial={on} />
        </div>
      </Card>
    </div>
  );
}
