import { jsonLdString } from "@/lib/seo";

/* Données structurées schema.org (guide JSON-LD de Next 16) : une balise
   <script type="application/ld+json"> native, rendue par le serveur, `<`
   échappé. Aucun rendu visuel. */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
