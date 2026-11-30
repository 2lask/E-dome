import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Mail } from "lucide-react";
import { PageHero } from "@/components/marketing/blocks";
import { ContactForm } from "@/components/marketing/contact-form";
import { CopyEmail } from "@/components/marketing/copy-email";

export const metadata: Metadata = {
  title: "Contact",
  description: "Une question, une suggestion ou un problème ? Écrivez à l'équipe E-Dome.",
};

/* ── /contact ────────────────────────────────────────────────────────────────
   Server Component ; seul le formulaire est interactif. Retirés : le
   téléphone, l'adresse postale, les horaires du support et les liens vers des
   réseaux sociaux, qui n'existaient pas (la société n'est pas encore
   constituée, voir la politique de confidentialité), ainsi que le faux envoi
   et la promesse d'un e-mail de confirmation. */

const SUPPORT_EMAIL = "support@edome.world";

const QUICK = [
  { q: "Est-ce gratuit ?", href: "/aide#demarrer" },
  { q: "Comment publier un bien ?", href: "/aide#publier-et-vendre" },
  { q: "Quand la commission est-elle due ?", href: "/aide#la-commission-et-les-apporteurs" },
  { q: "Comment supprimer mon compte ?", href: "/aide#confidentialite" },
];

export default function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHero
        eyebrow="Contact"
        title="Contactez-nous. Nous sommes là pour vous aider."
        lead="Une question, une suggestion ou un problème ? Écrivez-nous : nous vous répondons par e-mail."
      />

      <div className="grid gap-6 pb-4 pt-10 md:pt-14 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-10">
        <ContactForm email={SUPPORT_EMAIL} />

        <aside className="space-y-4" aria-label="Autres moyens">
          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <Mail className="h-4 w-4 text-muted-foreground" aria-hidden /> Par e-mail
            </h2>
            <p className="mt-1 text-[14px] text-muted-foreground">Directement, sans passer par le formulaire.</p>
            <div className="mt-4"><CopyEmail email={SUPPORT_EMAIL} /></div>
          </div>

          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden /> Avant d&apos;écrire
            </h2>
            <p className="mt-1 text-[14px] text-muted-foreground">La réponse est peut-être déjà dans l&apos;aide.</p>
            <ul className="mt-3 divide-y border-t">
              {QUICK.map((it) => (
                <li key={it.q}>
                  <Link href={it.href} className="flex min-h-11 items-center justify-between gap-3 py-2 text-[14px] font-medium text-foreground transition-colors duration-150 hover:text-leman">
                    {it.q}
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <p className="px-1 text-[13px] leading-relaxed text-muted-foreground">
            Pour exercer vos droits sur vos données, voyez la <Link href="/confidentialite" className="font-medium text-leman underline underline-offset-2">politique de confidentialité</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}
