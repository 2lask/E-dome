import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, BookOpen, Mail } from "lucide-react";
import { PageHero } from "@/components/marketing/blocks";
import { ContactForm } from "@/components/marketing/contact-form";
import { CopyEmail } from "@/components/marketing/copy-email";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Une question, une suggestion ou un problème ? Écrivez à l'équipe E-Dome.",
  path: "/contact",
});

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

      <div className="grid gap-14 pb-4 pt-10 md:pt-16 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
        <ContactForm email={SUPPORT_EMAIL} />

        <aside className="space-y-12" aria-label="Autres moyens">
          <section aria-labelledby="contact-email" className="border-t pt-5">
            <Mail className="h-5 w-5 text-muted-foreground" aria-hidden />
            <h2 id="contact-email" className="mt-4 font-[family-name:var(--font-display)] text-[24px] font-medium leading-tight tracking-[-0.015em] text-foreground">Par e-mail</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-secondary-text">Directement, sans passer par le formulaire.</p>
            <div className="mt-5"><CopyEmail email={SUPPORT_EMAIL} /></div>
          </section>

          <section aria-labelledby="contact-aide" className="border-t pt-5">
            <BookOpen className="h-5 w-5 text-muted-foreground" aria-hidden />
            <h2 id="contact-aide" className="mt-4 font-[family-name:var(--font-display)] text-[24px] font-medium leading-tight tracking-[-0.015em] text-foreground">Avant d&apos;écrire</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-secondary-text">La réponse est peut-être déjà dans l&apos;aide.</p>
            <ul className="mt-4 divide-y border-y">
              {QUICK.map((it) => (
                <li key={it.q}>
                  <Link href={it.href} className="group/q flex min-h-12 items-center justify-between gap-3 rounded-md py-2.5 text-[14.5px] font-medium text-foreground transition-colors duration-150 hover:text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    {it.q}
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover/q:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Pour exercer vos droits sur vos données, voyez la <Link href="/confidentialite" className="font-medium text-leman underline underline-offset-2">politique de confidentialité</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}
