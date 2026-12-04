import { ImageResponse } from "next/og";
import { getPublicProperty } from "@/lib/supabase/property-actions";
import { coverOf, frDay, isDbPropertyId, repriseOf } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";

/* ── Aperçu partagé d'une annonce (WhatsApp, iMessage, Facebook, LinkedIn) ───
   Le levier d'acquisition n°1 : c'est cette image qui s'affiche quand un lien
   d'apporteur est collé dans une conversation. Format standard 1200×630,
   thème clair : à gauche type · ville, titre, prix et, s'il y en a une, la
   commission dans un petit badge laiton ; à droite la VRAIE photo, sans voile.
   Sans photo : un visuel typographique sur toute la largeur, jamais une image
   de banque d'images (elle ferait croire que c'est le bien).
   Satori : positions absolues explicites (top, left, width, height). */

export const alt = "Annonce immobilière sur E-Dome";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const UNIT: Record<string, string> = { vente: "", "location-lt": " / mois", "location-ct": " / nuit" };

/* Coupe au dernier mot entier : « …et vue… » plutôt que « …et vue pano… ». */
const clip = (s: string, n: number) => {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > n * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:·–-]+$/, "")}…`;
};

/* Palette du système (DESIGN.md §1) : satori n'a pas accès aux variables CSS. */
const C = {
  paper: "#f7f6f3", surface: "#ffffff", line: "#e4e1da", ink: "#1c1b18", muted: "#6b665e",
  secondary: "#4a4640", leman: "#0d5f58", lemanText: "#0b5049", laiton: "#86590b",
  laitonSoft: "#f8f0dd", laitonBorder: "#e8d6ad",
};

function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 36, height: 36, borderRadius: 9, background: C.ink, display: "flex", alignItems: "center", justifyContent: "center", color: C.paper, fontSize: 20, fontWeight: 600 }}>E</div>
      <div style={{ display: "flex", fontSize: 26, fontWeight: 600, letterSpacing: -0.5, color: C.ink }}>E-Dome</div>
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = isDbPropertyId(id) ? await getPublicProperty(id) : null;

  if (!p) {
    return new ImageResponse(
      (
        <div style={{ width: 1200, height: 630, display: "flex", alignItems: "center", justifyContent: "center", background: C.paper }}>
          <Brand />
        </div>
      ),
      size,
    );
  }

  const reprise = repriseOf(p);
  const label = reprise ? "Reprise de bail" : p.transactionType === "vente" ? "À vendre" : "À louer";
  const facts = [p.area > 0 ? `${formatNumber(p.area)} m²` : null, p.bedrooms > 0 ? `${p.bedrooms} ch.` : null].filter(Boolean).join(" · ");
  const commission = p.activePrimeChf
    ? p.commission?.kind === "pourcentage"
      ? `Commission ${String(p.commission.ratePct).replace(".", ",")} % du prix`
      : `Commission ${formatNumber(p.activePrimeChf)} CHF`
    : null;

  const cover = coverOf(p);
  const price = `CHF ${formatNumber(p.price)}${UNIT[p.transactionType] ?? ""}`;
  const footer = (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {commission ? (
        <div style={{ display: "flex" }}>
          <div style={{ display: "flex", alignItems: "center", background: C.laitonSoft, color: C.laiton, border: `1px solid ${C.laitonBorder}`, borderRadius: 8, padding: "8px 14px", fontSize: 22, fontWeight: 600 }}>
            {commission}
          </div>
        </div>
      ) : null}
      <div style={{ display: "flex", fontSize: 20, color: C.muted }}>Sans commission d&apos;agence · en direct du propriétaire</div>
    </div>
  );

  /* Sans photo : visuel typographique sobre. La marque, puis la localité en
     sur-titre, le titre en grand, un filet, le prix et les faits déclarés. */
  if (!cover) {
    return new ImageResponse(
      (
        <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", background: C.paper, padding: "56px 72px" }}>
          <Brand />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 24, fontWeight: 600, letterSpacing: 1.5, textTransform: "uppercase", color: C.lemanText }}>{`${label} · ${p.city}`}</div>
            <div style={{ display: "flex", marginTop: 16, fontSize: 60, fontWeight: 600, lineHeight: 1.1, letterSpacing: -1.5, color: C.ink, maxWidth: 1000 }}>{clip(p.title, 70)}</div>
            <div style={{ display: "flex", marginTop: 28, width: 96, height: 2, background: C.leman }} />
            <div style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: 28 }}>
              <div style={{ display: "flex", fontSize: 40, fontWeight: 600, letterSpacing: -0.8, color: C.ink }}>{price}</div>
              {facts ? <div style={{ display: "flex", fontSize: 24, color: C.secondary }}>{facts}</div> : null}
            </div>
            {reprise?.availableFrom ? <div style={{ display: "flex", marginTop: 8, fontSize: 22, color: C.lemanText }}>{`Libre dès le ${frDay(reprise.availableFrom)}`}</div> : null}
          </div>
          {footer}
        </div>
      ),
      size,
    );
  }

  /* Photo à droite (600 × 630), texte à gauche sur le fond clair : lisible
     quelle que soit la photo, sans voile ni dégradé. */
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", position: "relative", background: C.paper }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover} alt="" width={600} height={630} style={{ position: "absolute", top: 0, left: 600, width: 600, height: 630, objectFit: "cover" }} />
        <div style={{ position: "absolute", top: 0, left: 599, width: 1, height: 630, display: "flex", background: C.line }} />

        <div style={{ position: "absolute", top: 0, left: 0, width: 600, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 56px" }}>
          <Brand />

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 22, color: C.muted }}>{`${label} · ${p.city}`}</div>
            <div style={{ display: "flex", marginTop: 12, fontSize: 44, fontWeight: 600, lineHeight: 1.15, letterSpacing: -1, color: C.ink }}>{clip(p.title, 60)}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginTop: 24 }}>
              <div style={{ display: "flex", fontSize: 40, fontWeight: 600, letterSpacing: -0.8, color: C.ink }}>{price}</div>
            </div>
            {facts ? <div style={{ display: "flex", marginTop: 8, fontSize: 22, color: C.secondary }}>{facts}</div> : null}
            {reprise?.availableFrom ? <div style={{ display: "flex", marginTop: 8, fontSize: 22, color: C.lemanText }}>{`Libre dès le ${frDay(reprise.availableFrom)}`}</div> : null}
          </div>

          {footer}
        </div>
      </div>
    ),
    size,
  );
}
