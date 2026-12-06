import { ImageResponse } from "next/og";
import { getSearch } from "@/lib/supabase/search-actions";
import { formatNumber } from "@/lib/format";
import { searchTitle } from "@/lib/recherches";

/* ── Aperçu partagé d'une recherche ──────────────────────────────────────────
   Ce qui circule dans les groupes : « Récompense 500 CHF — Logement à louer ·
   Lausanne ». Pas de photo : la récompense est le visuel. Léger par nature.

   Rendu clair et sobre (DESIGN.md) : fond papier, carte blanche bordée,
   texte encre, repère léman, laiton réservé au montant de la récompense.
   Satori : positions et dimensions explicites, jamais d'inset. */

export const alt = "Recherche à récompense sur E-Dome";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAPER = "#f5f6f8";
const SURFACE = "#ffffff";
const LINE = "#e2e5ea";
const INK = "#15171b";
const SECONDARY = "#3b414a";
const MUTED = "#5d646e";
const LEMAN = "#0d5f58";
const LAITON = "#86590b";
const LAITON_SOFT = "#f8f0dd";
const LAITON_BORDER = "#e8d6ad";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSearch(id);
  const title = s ? searchTitle(s) : "Recherche à récompense";
  const reward = s ? `${formatNumber(s.rewardChf)} CHF` : "";
  const line = s ? s.description.slice(0, 120) + (s.description.length > 120 ? "…" : "") : "";

  return new ImageResponse(
    (
      <div style={{ position: "relative", width: 1200, height: 630, display: "flex", background: PAPER, color: INK }}>
        <div
          style={{
            position: "absolute",
            top: 48,
            left: 48,
            width: 1104,
            height: 534,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: SURFACE,
            border: `1px solid ${LINE}`,
            borderRadius: 20,
            padding: "48px 56px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: LEMAN, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 12, height: 12, borderRadius: 3, background: SURFACE }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: -0.5 }}>E-Dome</div>
            <div style={{ marginLeft: "auto", fontSize: 20, color: MUTED }}>Recherche à récompense</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {reward ? (
              <div
                style={{
                  display: "flex",
                  alignSelf: "flex-start",
                  background: LAITON_SOFT,
                  color: LAITON,
                  border: `1px solid ${LAITON_BORDER}`,
                  borderRadius: 10,
                  padding: "8px 18px",
                  fontSize: 34,
                  fontWeight: 600,
                }}
              >
                {`Récompense ${reward}`}
              </div>
            ) : null}
            <div style={{ fontSize: 52, fontWeight: 600, lineHeight: 1.12, letterSpacing: -1.2 }}>{title}</div>
            <div style={{ fontSize: 26, color: SECONDARY, lineHeight: 1.4 }}>{line}</div>
          </div>
          <div style={{ display: "flex", borderTop: `1px solid ${LINE}`, paddingTop: 22, fontSize: 22, color: SECONDARY }}>
            Vous connaissez la bonne personne ou le bon bien ? Proposez-le sur E-Dome.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
