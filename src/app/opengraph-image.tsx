import { ImageResponse } from "next/og";

/* ── Aperçu partagé par défaut (pages publiques sans aperçu propre) ─────────
   Même langage que l'aperçu d'une annonce sans photo (explorer/[id]/
   opengraph-image.tsx) : fond clair, la marque, une phrase, un filet. Aucune
   photo, aucun chiffre. Les segments qui ont leur propre opengraph-image
   (fiche d'un bien, recherche) le remplacent. */

export const alt = "E-Dome — l'immobilier en Suisse romande, recommandé par votre réseau";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const C = { paper: "#f7f6f3", ink: "#1c1b18", secondary: "#4a4640", leman: "#0d5f58", lemanText: "#0b5049" };

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", background: C.paper, padding: "56px 72px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 9, background: C.ink, display: "flex", alignItems: "center", justifyContent: "center", color: C.paper, fontSize: 20, fontWeight: 600 }}>E</div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 600, letterSpacing: -0.5, color: C.ink }}>E-Dome</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 600, letterSpacing: 1.5, textTransform: "uppercase", color: C.lemanText }}>Suisse romande</div>
          <div style={{ display: "flex", marginTop: 16, fontSize: 64, fontWeight: 600, lineHeight: 1.1, letterSpacing: -1.5, color: C.ink, maxWidth: 1000 }}>
            Vendre et louer sans agence, recommandé par tout un réseau.
          </div>
          <div style={{ display: "flex", marginTop: 28, width: 96, height: 2, background: C.leman }} />
        </div>
        <div style={{ display: "flex", fontSize: 24, color: C.secondary }}>Neuchâtel · Lausanne</div>
      </div>
    ),
    size,
  );
}
