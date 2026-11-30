import Link from "next/link";

/* ── Ex-carte à halo : NEUTRALISÉE (DESIGN.md §8) ────────────────────────────
   Le halo qui suivait le pointeur est supprimé. Ces composants rendent une
   carte sobre (classe `.v3-card`, réduite dans globals.css à une surface
   blanche bordée dont seule la bordure se renforce au survol d'un lien).
   API conservée pour ne rien casser ; dans du code neuf, utiliser <Card>. */

export function SpotlightCard({
  className = "",
  children,
  as = "div",
}: {
  className?: string;
  children: React.ReactNode;
  as?: "div" | "li" | "article";
}) {
  const Comp = as;
  return <Comp className={`v3-card ${className}`}>{children}</Comp>;
}

export function SpotlightLink({
  href,
  className = "",
  children,
  ...rest
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children">) {
  return (
    <Link href={href} className={`v3-card ${className}`} {...rest}>
      {children}
    </Link>
  );
}
