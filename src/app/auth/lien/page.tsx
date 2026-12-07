import type { Metadata } from "next";
import { EmailLinkForm } from "@/components/auth/email-link";
import { parseEmailLink } from "@/lib/auth-intent";

/* Le jeton est dans l'adresse : elle ne doit partir vers aucun autre site. */
export const metadata: Metadata = { title: "Ouvrir mon lien", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function EmailLinkPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <EmailLinkForm link={parseEmailLink(await searchParams)} />;
}
