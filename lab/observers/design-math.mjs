// Calculs purs de l'audit design : couleurs, composition alpha, contraste WCAG,
// rayons, CLS, lecture des tokens de src/app/globals.css.
//
// Les fonctions marquées « injectée » sont recopiées telles quelles dans la page
// (Function.prototype.toString) par design-audit.mjs : elles ne doivent dépendre
// d'aucune autre variable que les autres fonctions injectées.

/* ── Couleurs (injectées) ─────────────────────────────────────────────────── */

/** Analyse une couleur CSS sRGB : #rgb, #rgba, #rrggbb, #rrggbbaa, rgb()/rgba() (syntaxes ancienne et moderne), transparent. */
export function parseCssColor(input) {
  const s = String(input ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (s[0] === "#") {
    const h = s.slice(1);
    if (!/^[0-9a-f]+$/.test(h)) return null;
    if (h.length === 3 || h.length === 4) {
      const v = h.split("").map((c) => parseInt(c + c, 16));
      return { r: v[0], g: v[1], b: v[2], a: h.length === 4 ? v[3] / 255 : 1 };
    }
    if (h.length === 6 || h.length === 8) {
      const v = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16));
      return { r: v[0], g: v[1], b: v[2], a: h.length === 8 ? v[3] / 255 : 1 };
    }
    return null;
  }
  const m = s.match(/^rgba?\(\s*([^)]*)\)$/);
  if (!m) return null;
  const parts = m[1].replace(/\s*\/\s*/, " / ").split(/\s*,\s*|\s+/).filter((x) => x && x !== "/");
  if (parts.length < 3) return null;
  const chan = (x) => (x.endsWith("%") ? (parseFloat(x) * 255) / 100 : parseFloat(x));
  const alpha = (x) => (x === undefined ? 1 : x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x));
  const c = { r: chan(parts[0]), g: chan(parts[1]), b: chan(parts[2]), a: alpha(parts[3]) };
  if ([c.r, c.g, c.b, c.a].some((x) => Number.isNaN(x))) return null;
  return c;
}

/** Composition « source over » : couleur fg (avec alpha) posée sur bg. */
export function compositeOver(fg, bg) {
  const a = fg.a + bg.a * (1 - fg.a);
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  const ch = (f, b) => (f * fg.a + b * bg.a * (1 - fg.a)) / a;
  return { r: ch(fg.r, bg.r), g: ch(fg.g, bg.g), b: ch(fg.b, bg.b), a };
}

/** Luminance relative WCAG 2.x d'une couleur sRGB opaque. */
export function relativeLuminance(c) {
  const lin = (v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** Rapport de contraste WCAG entre deux couleurs opaques (1 à 21). */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** #rrggbb (alpha ignoré). */
export function toHex(c) {
  const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
}

/** Grand texte au sens WCAG : 24 px, ou 18,66 px (14 pt) en gras (700+). */
export function isLargeText(px, weight) {
  return px >= 24 || (px >= 18.66 && weight >= 700);
}

/** Contraste minimal WCAG AA (1.4.3). */
export function requiredRatio(px, weight) {
  return isLargeText(px, weight) ? 3 : 4.5;
}

/** Couleur de la palette la plus proche (écart maximal par canal, alpha ignoré). */
export function nearestPaletteColor(c, palette) {
  let best = null;
  let dist = Infinity;
  for (const p of palette) {
    const d = Math.max(Math.abs(c.r - p.r), Math.abs(c.g - p.g), Math.abs(c.b - p.b));
    if (d < dist) {
      dist = d;
      best = p;
    }
  }
  return { color: best, dist };
}

/** Rayon autorisé : 0, une valeur des tokens (± 0,5 px), ou rayon « plein » (pilule, cercle). */
export function isAllowedRadius(px, allowed, w, h) {
  if (!(px > 0.5)) return true;
  if (px >= 999 || px >= Math.min(w, h) / 2 - 0.5) return true;
  return allowed.some((a) => Math.abs(a - px) <= 0.5);
}

/**
 * CLS par fenêtres de session (Web Vitals) : décalages sans saisie récente, fenêtres
 * séparées par plus d'1 s de calme et longues de 5 s au plus ; on garde la pire.
 * entries : [{ t (ms), value, input }]
 */
export function clsFromEntries(entries) {
  let max = 0;
  let cur = 0;
  let start = -Infinity;
  let last = -Infinity;
  for (const e of [...entries].sort((x, y) => x.t - y.t)) {
    if (e.input) continue;
    if (e.t - last > 1000 || e.t - start > 5000) {
      cur = 0;
      start = e.t;
    }
    cur += e.value;
    last = e.t;
    if (cur > max) max = cur;
  }
  return Math.round(max * 1000) / 1000;
}

/** Fonctions recopiées dans la page par design-audit.mjs. */
export const INJECTED_HELPERS = [parseCssColor, compositeOver, relativeLuminance, contrastRatio, toHex, isLargeText, requiredRatio, nearestPaletteColor, isAllowedRadius, clsFromEntries];

/* ── Tokens de globals.css (Node seulement) ───────────────────────────────── */

/** Corps des blocs `:root { … }` et `@theme … { … }` (accolades équilibrées). */
function tokenBlocks(css) {
  const out = [];
  const re = /(^|[\s}])(:root|@theme[^{]*)\s*\{/g;
  let m;
  while ((m = re.exec(css))) {
    let depth = 1;
    let i = re.lastIndex;
    const from = i;
    while (i < css.length && depth > 0) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    out.push({ kind: m[2].startsWith(":root") ? "root" : "theme", body: css.slice(from, i - 1) });
    re.lastIndex = i;
  }
  return out;
}

const pxOf = (v) => {
  const m = String(v).trim().match(/^(-?[\d.]+)(px|rem)?$/);
  if (!m) return null;
  return m[2] === "rem" ? parseFloat(m[1]) * 16 : parseFloat(m[1]);
};

/**
 * Lit les tokens de design : couleurs (hex, rgb), rayons (--radius*), polices (--font-*).
 * Les définitions de :root priment sur celles de @theme (qui s'y réfèrent souvent).
 * Les références var() sont résolues ; celles qui restent inconnues (police chargée
 * par next/font, définie à l'exécution) sont renvoyées dans fontVars.
 */
export function parseDesignTokens(css) {
  const text = String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  const defs = new Map();
  const blocks = tokenBlocks(text).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "root" ? -1 : 1));
  for (const b of blocks) {
    for (const d of b.body.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)) {
      const name = d[1];
      const value = d[2].trim();
      if (!defs.has(name)) defs.set(name, value);
    }
  }
  const unresolved = new Set();
  const resolve = (value, seen = new Set()) =>
    value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (all, ref, fallback) => {
      if (seen.has(ref) || !defs.has(ref)) {
        if (fallback !== undefined) return fallback.trim();
        unresolved.add(ref);
        return all;
      }
      return resolve(defs.get(ref), new Set([...seen, ref]));
    });

  const colors = new Map();
  const radii = new Set();
  const fonts = new Set();
  const fontVars = new Set();
  const fontTokens = [];
  for (const [name, raw] of defs) {
    const value = resolve(raw, new Set([name]));
    if (name.startsWith("--radius")) {
      const px = pxOf(value);
      if (px !== null) radii.add(px);
      continue;
    }
    if (name.startsWith("--font-")) {
      const first = value.split(",")[0].trim();
      fontTokens.push({ name, first: first.startsWith("var(") ? null : first.replace(/^["']|["']$/g, "").toLowerCase() });
      for (const fam of value.split(",")) {
        const f = fam.trim();
        const v = f.match(/^var\(\s*(--[\w-]+)/);
        if (v) fontVars.add(v[1]);
        else if (f) fonts.add(f.replace(/^["']|["']$/g, "").toLowerCase());
      }
      continue;
    }
    const c = parseCssColor(value);
    if (c && c.a > 0) {
      const hex = toHex(c);
      if (!colors.has(hex)) colors.set(hex, { hex, r: c.r, g: c.g, b: c.b, names: [] });
      colors.get(hex).names.push(name);
    }
  }
  return {
    colors: [...colors.values()],
    radii: [...radii].sort((a, b) => a - b),
    fonts: [...fonts],
    fontVars: [...fontVars],
    fontTokens,
  };
}
