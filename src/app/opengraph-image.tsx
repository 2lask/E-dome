import { ImageResponse } from "next/og";

/* ── Aperçu partagé par défaut (pages publiques sans aperçu propre) ─────────
   Langage des pages de marque v3 (« Graphite & verre ») : obsidienne,
   halos froids diffus, titre blanc très serré, accent léman clair, un filet.
   Aucune photo, aucun chiffre. (Valeurs en clair : `ImageResponse` ne lit
   pas les variables CSS ; ce sont celles de globals.css.) Les segments qui ont leur propre opengraph-image
   (fiche d'un bien, recherche) le remplacent. */

export const alt = "E-Dome — l'immobilier en Suisse romande, recommandé par votre réseau";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const C = { obsidian: "#0a0b0d", white: "#ffffff", silver: "#c3c9d1", mist: "#8d949e", lemanBright: "#5cc2b3" };

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", background: C.obsidian, backgroundImage: "radial-gradient(60% 55% at 15% 0%, rgba(92,194,179,0.18), transparent 70%), radial-gradient(50% 50% at 90% 10%, rgba(140,160,190,0.16), transparent 70%)", padding: "56px 72px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 9, background: C.white, display: "flex", alignItems: "center", justifyContent: "center", color: C.obsidian, fontSize: 20, fontWeight: 600 }}>E</div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 600, letterSpacing: -0.5, color: C.white }}>E-Dome</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 500, color: C.lemanBright }}>Apport d&apos;affaires immobilier · Suisse romande</div>
          <div style={{ display: "flex", marginTop: 16, fontSize: 68, fontWeight: 600, lineHeight: 1.04, letterSpacing: -1.5, color: C.white, maxWidth: 1000 }}>
            Vendre et louer sans agence, recommandé par tout un réseau.
          </div>
          <div style={{ display: "flex", marginTop: 28, width: 96, height: 2, background: C.lemanBright }} />
        </div>
        <div style={{ display: "flex", fontSize: 24, color: C.silver }}>Neuchâtel · Lausanne</div>
      </div>
    ),
    size,
  );
}
