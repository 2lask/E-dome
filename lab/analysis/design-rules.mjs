// Règles de l'audit design : libellés, règle attendue, gravité, score de page.
// Gravités : bloquant, majeur, mineur, et « coherence » (écart à DESIGN.md, avertissement).

export const DESIGN_RULES = {
  contrast: { label: "Contraste insuffisant", expected: "WCAG AA 1.4.3 : 4,5:1 (texte normal), 3:1 (grand texte)" },
  touch_target: { label: "Cible tactile trop petite", expected: "44 × 44 px sur mobile (DESIGN.md §5.2 ; WCAG 2.5.5)" },
  small_text: { label: "Texte trop petit", expected: "12 px au moins pour du texte courant (DESIGN.md §1.5)" },
  page_overflow: { label: "Débordement horizontal de la page", expected: "aucun défilement horizontal (DESIGN.md §10 ; WCAG 1.4.10)" },
  element_overflow: { label: "Élément qui dépasse de son conteneur", expected: "le contenu tient dans son conteneur" },
  img_alt: { label: "Image sans attribut alt", expected: "alt descriptif, ou alt=\"\" si décorative (WCAG 1.1.1)" },
  img_stretched: { label: "Image déformée", expected: "ratio affiché = ratio naturel (± 5 %), ou object-fit" },
  img_broken: { label: "Image cassée", expected: "image chargée (naturalWidth > 0)" },
  layout_shift: { label: "Décalage de mise en page (CLS)", expected: "CLS ≤ 0,1 (Web Vitals)" },
  heading_h1_missing: { label: "Titres : aucun h1", expected: "un h1 par page" },
  heading_h1_multiple: { label: "Titres : plusieurs h1", expected: "un seul h1 par page" },
  heading_skip: { label: "Titres : niveau sauté", expected: "pas de saut de niveau (h1 → h2 → h3)" },
  field_label: { label: "Champ sans libellé accessible", expected: "libellé visible lié au champ (DESIGN.md §5.3 ; WCAG 1.3.1, 4.1.2)" },
  palette: { label: "Couleur hors palette", expected: "une couleur des tokens de src/app/globals.css (DESIGN.md §1)" },
  radius: { label: "Rayon hors système", expected: "un rayon des tokens (--radius-*), 0 ou plein (DESIGN.md §4)" },
  font: { label: "Police hors liste", expected: "Geist ou Geist Mono (DESIGN.md §2)" },
};

export const COHERENCE_RULES = new Set(["palette", "radius", "font"]);

/** Règles pour lesquelles une valeur plus petite est plus grave. */
export const LOWER_IS_WORSE = new Set(["contrast", "touch_target", "small_text"]);

/** Gravité d'un constat (data d'un événement design_issue). */
export function designSeverity(rule, d = {}) {
  const v = Number(d.value);
  switch (rule) {
    case "contrast":
      if (v < 1.5) return "bloquant";
      return (d.required ?? 4.5) - v >= 1 ? "majeur" : "mineur";
    case "touch_target":
      return v < 24 && !d.spaced ? "majeur" : "mineur";
    case "small_text":
      return v < 10 ? "majeur" : "mineur";
    case "page_overflow":
      return d.scrollable === false ? "mineur" : "majeur";
    case "img_alt":
    case "img_broken":
      return "majeur";
    case "img_stretched":
      return v > 0.15 ? "majeur" : "mineur";
    case "layout_shift":
      return v > 0.25 ? "majeur" : "mineur";
    case "field_label":
      return d.placeholderOnly ? "mineur" : "majeur";
    case "palette":
    case "radius":
    case "font":
      return "coherence";
    default:
      return "mineur";
  }
}

export const SCORE_PENALTY = { bloquant: 20, majeur: 8, mineur: 3, coherence: 0.5 };

/** Score d'une page (0 à 100) à partir des gravités de ses constats uniques. La cohérence pèse 10 points au plus. */
export function pageScore(severities) {
  let p = 0;
  let coh = 0;
  for (const s of severities) {
    if (s === "coherence") coh += SCORE_PENALTY.coherence;
    else p += SCORE_PENALTY[s] ?? 3;
  }
  return Math.max(0, Math.round(100 - p - Math.min(10, coh)));
}
