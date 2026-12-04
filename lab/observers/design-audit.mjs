// Audit design automatique (option --design-audit) : défauts visuels et d'ergonomie
// mesurables, relevés dans la page par un seul page.evaluate, une fois par page
// distincte (URL normalisée) et par largeur d'écran. Voir lab/README.md.
//
// Constats : contraste WCAG AA, cibles tactiles (mobile), texte < 12 px, débordements,
// images (alt, cassées, déformées), CLS, titres, champs sans libellé, et cohérence avec
// DESIGN.md (couleurs, rayons, polices comparés aux tokens de src/app/globals.css).
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { REPO_DIR } from "../core/env.mjs";
import { normalizePath, pathOf } from "../core/paths.mjs";
import { INJECTED_HELPERS, parseDesignTokens } from "./design-math.mjs";
import { DESIGN_RULES, COHERENCE_RULES, designSeverity } from "../analysis/design-rules.mjs";
import { signatureOf } from "../analysis/signature.mjs";
import { SEVERITIES } from "../analysis/signature.mjs";

/** Tokens lus au démarrage dans src/app/globals.css (lecture seule). */
export function loadDesignTokens(file = join(REPO_DIR, "src", "app", "globals.css")) {
  if (!existsSync(file)) return { colors: [], radii: [0, 6, 10, 14], fonts: [], fontVars: [], source: null };
  return { ...parseDesignTokens(readFileSync(file, "utf8")), source: "src/app/globals.css" };
}

/* ── Décalages de mise en page : observateur posé avant le chargement ───────── */
function installShiftObserver() {
  try {
    if (window.__labShifts) return;
    const list = (window.__labShifts = []);
    const sel = (n) => {
      if (!n || n.nodeType !== 1) return null;
      let s = n.tagName.toLowerCase();
      if (n.id) return `${s}#${n.id}`;
      const cls = [...n.classList].filter((c) => /^[a-z][\w-]*$/i.test(c)).slice(0, 2);
      return cls.length ? `${s}.${cls.join(".")}` : s;
    };
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (list.length > 400) return;
        list.push({ t: e.startTime, value: e.value, input: e.hadRecentInput, path: location.pathname, sources: (e.sources || []).slice(0, 3).map((s) => sel(s.node)).filter(Boolean) });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    /* navigateur sans layout-shift : CLS non mesuré */
  }
}
export const SHIFT_INIT_SCRIPT = `(${installShiftObserver.toString()})();`;

/* ── Script exécuté dans la page ──────────────────────────────────────────── */
// Utilise les fonctions de design-math.mjs injectées à côté (parseCssColor, compositeOver…).
function auditInPage(opts) {
  const t0 = performance.now();
  const html = document.documentElement;
  const W = html.clientWidth;
  const H = innerHeight;
  const IGNORE = "[data-lab-ignore],.maplibregl-map,.leaflet-container,nextjs-portal,iframe";
  const ignoreRoots = [...document.querySelectorAll(IGNORE)];
  const ignored = (el) => ignoreRoots.some((r) => r.contains(el));
  document.querySelectorAll("[data-lab-design]").forEach((e) => e.removeAttribute("data-lab-design"));

  /* Styles et couleurs, avec caches */
  const styles = new Map();
  const cs = (el) => {
    let s = styles.get(el);
    if (!s) styles.set(el, (s = getComputedStyle(el)));
    return s;
  };
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  const colors = new Map();
  const rgba = (str) => {
    let c = colors.get(str);
    if (c) return c;
    c = parseCssColor(str);
    if (!c) {
      // oklch(), lab(), color(), color-mix() : conversion sRGB par le canevas
      cx.clearRect(0, 0, 1, 1);
      cx.fillStyle = "#000";
      cx.fillStyle = str;
      cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data;
      c = { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    }
    colors.set(str, c);
    return c;
  };
  const opac = new Map();
  const effOpacity = (el) => {
    if (!el || el.nodeType !== 1) return 1;
    if (opac.has(el)) return opac.get(el);
    const v = parseFloat(cs(el).opacity) * effOpacity(el.parentElement);
    opac.set(el, v);
    return v;
  };
  const visible = (el) => (el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true);

  /* Sélecteur CSS court : repère (header, nav, main, footer, dialogue) + 3 niveaux, classes sémantiques seulement */
  const UTIL = /^-?(m|p)[xytrblse]?-|^(w|h|min|max|size|text|bg|border|rounded|flex|grid|gap|items|justify|font|leading|tracking|shadow|hidden|block|inline|absolute|relative|fixed|sticky|static|top|left|right|bottom|inset|z|overflow|space|divide|ring|transition|duration|ease|delay|opacity|cursor|select|pointer|object|aspect|col|row|order|self|place|content|truncate|line|whitespace|break|underline|uppercase|lowercase|capitalize|sr|not|group|peer|shrink|grow|basis|outline|decoration|tabular|antialiased|container|italic|isolate|contents|table|list|fill|stroke|origin|scale|rotate|translate|transform|animate|backdrop|blur|from|via|to|lg|md|sm|xl|2xl|hover|focus|active|disabled|dark|data|aria|first|last|odd|even|mx|my|mt|mb|ml|mr|px|py|pt|pb|pl|pr|align|indent|will|touch|resize|appearance|columns|float|clear|visible|invisible|collapse|backface|snap|scroll|antialiased|subpixel|normal|lining|slashed|ordinal|proportional|diagonal|stacked|box|sr-only|not-sr-only)(-|$)/;
  const part = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id && /^[a-z][\w-]{0,30}$/i.test(el.id) && !/^(radix|headlessui|r\d)/i.test(el.id)) return { s: `${s}#${el.id}`, stop: true };
    if (/^(NAV|ASIDE|HEADER|FOOTER|SECTION)$/.test(el.tagName) && el.getAttribute("aria-label")) return { s: `${s}[aria-label="${el.getAttribute("aria-label").slice(0, 30).replace(/"/g, "")}"]` };
    const slot = el.getAttribute("data-slot");
    if (slot && /^[\w-]{1,30}$/.test(slot)) return { s: `${s}[data-slot="${slot}"]` };
    const cls = [...el.classList].filter((c) => /^[a-z][a-z0-9-]*$/i.test(c) && c.length <= 28 && !UTIL.test(c)).slice(0, 2);
    return { s: cls.length ? `${s}.${cls.join(".")}` : s };
  };
  const LANDMARK = "header,nav,main,footer,aside,dialog,[role=dialog]";
  const selOf = (el) => {
    const parts = [];
    let cur = el;
    for (let i = 0; cur && cur !== document.body && cur !== html && i < 3; i++) {
      const p = part(cur);
      parts.unshift(p.s);
      if (p.stop) break;
      if (cur.matches(LANDMARK)) break;
      cur = cur.parentElement;
    }
    const lm = el.closest(LANDMARK);
    if (lm && cur !== lm && !(lm.id && parts[0].includes(`#${lm.id}`))) parts.unshift(`${part(lm).s} …`);
    return parts.join(" > ").replace(" … > ", " … ");
  };
  // texte court normalisé (chiffres neutralisés) : distingue deux cibles au même sélecteur
  // (le logo et un badge cliquable). Texte et contraste se regroupent par style : sélecteur seul.
  const tag = (el) => (el ? ` « ${textOf(el).slice(0, 30).replace(/d+/g, "n")} »` : "");
  const textOf = (el) => (el.innerText || el.getAttribute("aria-label") || el.getAttribute("alt") || el.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 50);

  /* Constats regroupés dans la page : règle + clé ; on garde l'exemple le plus grave. */
  const groups = new Map();
  const LOWER = { contrast: 1, touch_target: 1, small_text: 1 };
  let markIdx = 0;
  const add = (rule, key, el, f) => {
    const k = `${rule}|${key}`;
    let g = groups.get(k);
    if (!g) {
      if (groups.size >= opts.maxGroups) return;
      g = { rule, key, count: 0 };
      groups.set(k, g);
    }
    g.count++;
    const worse = g.value === undefined || (LOWER[rule] ? f.value < g.value : f.value > g.value);
    if (!worse) return;
    Object.assign(g, f);
    if (el) {
      if (g.el) g.el.removeAttribute("data-lab-design");
      g.el = el;
      g.selector = f.selector ?? selOf(el);
      g.sample = f.sample ?? textOf(el);
    }
  };

  const stats = { elements: 0, texts: 0, targets: 0, images: 0, fields: 0, indeterminate: { image: 0, gradient: 0, superposition: 0, filtre: 0, texte_degrade: 0 }, truncated: false, blockedImages: 0 };

  /* ── Passe 1 : parcours unique des éléments ───────────────────────────── */
  const all = document.body ? document.body.getElementsByTagName("*") : [];
  const SKIP_TAG = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, LINK: 1, META: 1, BR: 1, WBR: 1, OPTION: 1, OPTGROUP: 1, TITLE: 1 };
  const texts = [];
  const overlays = [];
  const offenders = new Set();
  const palette = opts.palette;
  const usage = { text: {}, fond: {} };
  const scrollClip = new Map();
  const inClipContainer = (el) => {
    // ancêtre (hors html et body) qui coupe ou fait défiler horizontalement
    const chain = [];
    let cur = el.parentElement;
    let res = false;
    while (cur && cur !== document.body && cur !== html) {
      if (scrollClip.has(cur)) {
        res = scrollClip.get(cur);
        break;
      }
      chain.push(cur);
      if (cs(cur).overflowX !== "visible" || cs(cur).position === "fixed") {
        res = true;
        break;
      }
      cur = cur.parentElement;
    }
    for (const c of chain) scrollClip.set(c, res);
    return res;
  };
  const checkColor = (kind, c, el) => {
    if (!c || c.a <= 0) return;
    const hex = toHex(c);
    usage[kind][hex] = (usage[kind][hex] ?? 0) + 1;
    if (!palette.length) return;
    const { color, dist } = nearestPaletteColor(c, palette);
    if (dist <= 3) return;
    add("palette", `${kind} ${hex}`, el, { value: 1, measured: `${hex} (${kind === "text" ? "texte" : "fond"})`, nearest: color ? `${color.hex} ${color.names[0]}` : null, kind, hex });
  };
  const n = Math.min(all.length, opts.maxElements);
  stats.truncated = all.length > opts.maxElements;
  for (let i = 0; i < n; i++) {
    const el = all[i];
    if (SKIP_TAG[el.tagName]) continue;
    if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
    if (ignoreRoots.length && ignored(el)) continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    stats.elements++;
    const s = cs(el);
    const tag = el.tagName;
    // couleurs de fond utilisées
    const bg = rgba(s.backgroundColor);
    if (bg.a > 0.02 && r.width * r.height >= 16) checkColor("fond", bg, el);
    // rayons
    if (r.width >= 8 && r.height >= 8) {
      for (const corner of [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]) {
        const px = parseFloat(corner);
        if (!isAllowedRadius(px, opts.radii, r.width, r.height)) {
          const v = Math.round(px * 10) / 10;
          add("radius", `${v}px`, el, { value: v, measured: `${v} px`, px: v });
          break;
        }
      }
    }
    // superpositions (média ou calque positionné) pour le contraste
    const media = tag === "IMG" || tag === "VIDEO" || tag === "CANVAS" || tag === "PICTURE";
    if (r.width * r.height >= 400 && s.position !== "fixed" && s.position !== "sticky") {
      if (media) overlays.push({ el, r, kind: "image" });
      else if (s.position === "absolute" && (s.backgroundImage !== "none" || bg.a > 0.05)) overlays.push({ el, r, kind: s.backgroundImage !== "none" ? (/gradient/.test(s.backgroundImage) ? "gradient" : "image") : "superposition" });
    }
    // débordement hors de l'écran
    if ((r.right > W + 1 || r.left < -1) && s.position !== "fixed" && !inClipContainer(el)) offenders.add(el);
    // texte direct
    if (tag !== "TEXTAREA" && tag !== "SELECT") {
      for (const node of el.childNodes) {
        if (node.nodeType === 3 && /\S/.test(node.nodeValue)) {
          texts.push({ el, node, s });
          break;
        }
      }
    }
    if (tag === "IMG") {
      stats.images++;
      const role = el.getAttribute("role");
      if (!el.hasAttribute("alt") && role !== "presentation" && role !== "none" && !el.closest('[aria-hidden="true"]')) {
        add("img_alt", selOf(el), el, { value: 1, measured: "attribut alt absent", sample: (el.currentSrc || el.getAttribute("src") || "").split("?")[0].split("/").pop().slice(0, 50) });
      }
      const src = el.currentSrc || el.getAttribute("src") || "";
      const lazy = el.getAttribute("loading") === "lazy";
      let foreign = false;
      try {
        foreign = !!src && !src.startsWith("data:") && new URL(src, location.href).host !== location.host;
      } catch {
        foreign = false;
      }
      if (src && el.complete && el.naturalWidth === 0 && foreign) {
        stats.blockedImages++; // hôte tiers coupé par le labo (lecture seule) : non compté
      } else if (src && el.complete && el.naturalWidth === 0 && (!lazy || r.top < H)) {
        add("img_broken", selOf(el), el, { value: 1, measured: `naturalWidth 0 (${src.split("?")[0].split("/").pop().slice(0, 50)})` });
      } else if (el.naturalWidth > 0 && el.naturalHeight > 0 && s.objectFit === "fill" && !/\.svg($|\?)|^data:image\/svg/i.test(src)) {
        const pw = parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth);
        const ph = parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth);
        const cw = r.width - pw;
        const ch = r.height - ph;
        if (cw >= 16 && ch >= 16) {
          const distortion = Math.abs(cw / ch / (el.naturalWidth / el.naturalHeight) - 1);
          if (distortion > 0.05) {
            const d = Math.round(distortion * 1000) / 1000;
            add("img_stretched", selOf(el), el, { value: d, measured: `affichée ${Math.round(cw)}×${Math.round(ch)}, naturelle ${el.naturalWidth}×${el.naturalHeight} (écart de ratio ${Math.round(d * 100)} %)` });
          }
        }
      }
    }
  }

  /* ── Passe 2 : textes (contraste, taille, couleur, police) ────────────── */
  // Polices permises en PREMIÈRE famille : celles des tokens --font-* (Geist, Geist Mono…),
  // résolues dans la page (next/font les définit à l'exécution). Une famille de secours
  // (ui-sans-serif, system-ui…) en tête signifie que la police du système n'est pas appliquée.
  const allowedFonts = new Set();
  const famList = (val) => String(val || "").split(",").map((f) => f.trim().replace(/^["']|["']$/g, "").toLowerCase()).filter(Boolean);
  for (const v of opts.fontVars) for (const host of [document.body, html]) famList(getComputedStyle(host).getPropertyValue(v)).filter((f) => !f.startsWith("var(")).forEach((f) => allowedFonts.add(f));
  for (const t of opts.fontTokens) {
    if (t.first) allowedFonts.add(t.first);
    const first = famList(getComputedStyle(document.body).getPropertyValue(t.name))[0];
    if (first && !first.startsWith("var(")) allowedFonts.add(first);
  }
  const fontCheck = allowedFonts.size > 0;
  const rng = document.createRange();
  const clippedOut = (el, tr) => {
    let cur = el;
    for (let i = 0; cur && cur !== html && i < 25; i++, cur = cur.parentElement) {
      const s = cs(cur);
      if (s.clip && s.clip !== "auto") return true;
      if (s.clipPath && /inset\(\s*50%/.test(s.clipPath)) return true;
      if (s.overflowX !== "visible" || s.overflowY !== "visible") {
        const a = cur.getBoundingClientRect();
        const ix = Math.min(a.right, tr.right) - Math.max(a.left, tr.left);
        const iy = Math.min(a.bottom, tr.bottom) - Math.max(a.top, tr.top);
        if (ix < 2 || iy < 2) return true;
      }
    }
    return false;
  };
  const maxTexts = Math.min(texts.length, opts.maxTexts);
  for (let i = 0; i < maxTexts; i++) {
    const { el, node, s } = texts[i];
    rng.selectNodeContents(node);
    const tr = rng.getBoundingClientRect();
    if (tr.width < 1 || tr.height < 1) continue;
    if (tr.right <= 0 || tr.bottom + scrollY <= 0 || tr.left >= W) continue;
    if (clippedOut(el, tr)) continue;
    stats.texts++;
    const px = parseFloat(s.fontSize);
    const weight = parseFloat(s.fontWeight) || 400;
    const raw = node.nodeValue.replace(/\s+/g, " ").trim();
    const sample = raw.slice(0, 50);
    const letters = (raw.match(/\p{L}/gu) || []).length;
    // police
    const fam = s.fontFamily.split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase();
    if (fontCheck && fam && !allowedFonts.has(fam)) add("font", fam, el, { value: 1, measured: `${s.fontFamily.split(",")[0].trim()} en tête de font-family`, expected: `une police des tokens en tête : ${[...allowedFonts].slice(0, 4).join(", ")}` });
    // couleur de texte
    const fgRaw = rgba(s.color);
    checkColor("text", fgRaw, el);
    // texte trop petit (texte courant : au moins 3 lettres, ni exposant ni touche)
    if (px < 12 && letters >= 3 && !el.closest("sup,sub,kbd")) add("small_text", `${selOf(el)} ${Math.round(px * 10) / 10}px`, el, { value: Math.round(px * 10) / 10, measured: `${Math.round(px * 10) / 10} px`, sample });
    // texte qui sort de sa boîte
    if (s.display !== "inline" && s.overflowX === "visible" && el.clientWidth > 0) {
      const er = el.getBoundingClientRect();
      const over = Math.round(Math.max(tr.right - er.right, er.left - tr.left));
      if (over > 3 && !offenders.has(el)) add("element_overflow", selOf(el), el, { value: over, measured: `le texte dépasse sa boîte de ${over} px`, sample });
    }
    // contraste
    // exceptions WCAG : composant inactif, texte décoratif masqué aux technologies d'assistance
    if (el.closest(':disabled,[aria-disabled="true"],[aria-hidden="true"]')) continue;
    if (!letters && !/\d/.test(raw)) continue;
    const op = effOpacity(el);
    if (op < 0.1 || fgRaw.a * op < 0.1) continue;
    if (s.webkitTextFillColor && rgba(s.webkitTextFillColor).a === 0) {
      stats.indeterminate.texte_degrade++;
      continue;
    }
    const layers = [];
    let reason = null;
    let stop = null;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const st = cs(cur);
      if (st.mixBlendMode !== "normal" || (st.filter !== "none" && cur !== el && /invert|contrast|brightness|hue/.test(st.filter))) {
        reason = "filtre";
        break;
      }
      if (st.backgroundImage !== "none") {
        reason = /gradient/.test(st.backgroundImage) ? "gradient" : "image";
        break;
      }
      const c = rgba(st.backgroundColor);
      if (c.a > 0) {
        const a = c.a * effOpacity(cur);
        layers.push({ r: c.r, g: c.g, b: c.b, a });
        if (a >= 0.995) {
          stop = cur;
          break;
        }
      }
    }
    if (!reason) {
      const area = tr.width * tr.height;
      for (const o of overlays) {
        if (o.el === el || o.el.contains(el) || el.contains(o.el)) continue;
        if (stop && stop !== html && stop !== document.body && !stop.contains(o.el)) continue;
        const ix = Math.min(o.r.right, tr.right) - Math.max(o.r.left, tr.left);
        const iy = Math.min(o.r.bottom, tr.bottom) - Math.max(o.r.top, tr.top);
        if (ix > 0 && iy > 0 && ix * iy >= 0.3 * area) {
          reason = o.kind;
          break;
        }
      }
    }
    if (reason) {
      stats.indeterminate[reason] = (stats.indeterminate[reason] ?? 0) + 1;
      continue;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (let k = layers.length - 1; k >= 0; k--) base = compositeOver(layers[k], base);
    const fg = compositeOver({ r: fgRaw.r, g: fgRaw.g, b: fgRaw.b, a: fgRaw.a * op }, base);
    const ratio = contrastRatio(fg, base);
    const required = requiredRatio(px, weight);
    if (ratio < required) {
      const v = Math.round(ratio * 100) / 100;
      add("contrast", `${selOf(el)} ${toHex(fg)}/${toHex(base)}`, el, { value: v, required, measured: `${String(v).replace(".", ",")}:1 (${toHex(fg)} sur ${toHex(base)}, ${Math.round(px)} px${weight >= 700 ? " gras" : ""})`, expected: `≥ ${String(required).replace(".", ",")}:1 (${required === 3 ? "grand texte" : "texte normal"}, WCAG AA)`, sample });
    }
  }

  /* ── Passe 3 : cibles tactiles (mobile seulement) ─────────────────────── */
  const INTERACTIVE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[tabindex]:not([tabindex="-1"])';
  if (opts.mobile) {
    const targets = [];
    for (const el of document.querySelectorAll(INTERACTIVE)) {
      if (ignoreRoots.length && ignored(el)) continue;
      if (el.disabled || el.closest('[aria-disabled="true"],[aria-hidden="true"],[inert]')) continue;
      if (el.parentElement && el.parentElement.closest(INTERACTIVE)) continue; // imbriqué : la cible est le parent
      if (el.closest("details:not([open])") && !el.closest("summary")) continue;
      let r = el.getBoundingClientRect();
      const isInput = el.tagName === "INPUT";
      const tiny = r.width <= 2 || r.height <= 2 || !visible(el);
      if (isInput && el.labels && el.labels.length) {
        const lr = el.labels[0].getBoundingClientRect();
        if (lr.width > 2 && lr.height > 2) {
          if (tiny) r = lr;
          else if (el.labels[0].contains(el) || Math.abs(lr.top - r.top) < 40) {
            const left = Math.min(r.left, lr.left), top = Math.min(r.top, lr.top);
            r = { left, top, right: Math.max(r.right, lr.right), bottom: Math.max(r.bottom, lr.bottom), width: Math.max(r.right, lr.right) - left, height: Math.max(r.bottom, lr.bottom) - top };
          }
        } else if (tiny) continue;
      } else if (tiny) continue;
      if (r.right <= 0 || r.left >= W || r.bottom + scrollY <= 0) continue;
      if (clippedOut(el, r)) continue;
      stats.targets++;
      // lien dans une phrase : exception « en ligne » de WCAG 2.5.8
      if ((el.tagName === "A" || el.getAttribute("role") === "link") && cs(el).display === "inline") {
        const block = el.parentElement;
        const own = (el.innerText || "").length;
        if (block && (block.innerText || "").length > own + 15) continue;
      }
      // zone de clic agrandie par un pseudo-élément positionné : taille réelle inconnue, ignorée
      const after = getComputedStyle(el, "::after");
      const before = getComputedStyle(el, "::before");
      if ((after.content !== "none" && after.position === "absolute") || (before.content !== "none" && before.position === "absolute")) continue;
      targets.push({ el, r });
    }
    for (const t of targets) {
      const { el, r } = t;
      if (r.width >= 44 && r.height >= 44) continue;
      // espacement (WCAG 2.5.8) : cercle de 24 px centré sans autre cible
      const cxp = r.left + r.width / 2, cyp = r.top + r.height / 2;
      let spaced = true;
      for (const o of targets) {
        if (o === t) continue;
        const dx = Math.max(o.r.left - cxp, 0, cxp - o.r.right);
        const dy = Math.max(o.r.top - cyp, 0, cyp - o.r.bottom);
        if (Math.hypot(dx, dy) < 12) {
          spaced = false;
          break;
        }
      }
      const w = Math.round(r.width), h = Math.round(r.height);
      add("touch_target", selOf(el) + tag(el), el, { value: Math.min(w, h), spaced, measured: `${w} × ${h} px${spaced ? " (bien espacée)" : ""}` });
    }
  }

  /* ── Passe 4 : débordement de la page et des conteneurs ───────────────── */
  const sw = document.scrollingElement ? document.scrollingElement.scrollWidth : html.scrollWidth;
  const clipX = (e) => /hidden|clip/.test(cs(e).overflowX);
  const scrollable = sw > W + 1 && !clipX(html) && !(document.body && clipX(document.body));
  const outer = [...offenders].filter((el) => !offenders.has(el.parentElement));
  if (sw > W + 1 || outer.length) {
    for (const el of outer.slice(0, 4)) {
      const r = el.getBoundingClientRect();
      if (!scrollable && (r.left >= W || r.right <= 0)) continue; // hors écran et coupé : non visible
      if (!scrollable && (el.getAttribute("aria-hidden") === "true" || !(el.innerText || "").trim())) continue;
      const over = Math.round(Math.max(r.right - W, -r.left));
      add("page_overflow", selOf(el), el, { value: over, scrollable, measured: `${scrollable ? `page large de ${sw} px pour un écran de ${W} px ; ` : "coupé au bord de l'écran ; "}l'élément dépasse de ${over} px` });
    }
    if (scrollable && !outer.length) add("page_overflow", "page", null, { value: sw - W, scrollable, selector: "html", sample: "", measured: `page large de ${sw} px pour un écran de ${W} px` });
  }
  // élément plus large que son parent (en flux, marges positives, parent non défilant)
  for (const { el, s } of texts.slice(0, maxTexts)) {
    const p = el.parentElement;
    if (!p || p === document.body || s.position === "absolute" || s.position === "fixed" || s.display === "inline") continue;
    if (parseFloat(s.marginLeft) < 0 || parseFloat(s.marginRight) < 0 || s.transform !== "none") continue;
    const ps = cs(p);
    if (ps.overflowX !== "visible" || ps.display === "inline" || ps.display === "contents") continue;
    const r = el.getBoundingClientRect();
    const pr = p.getBoundingClientRect();
    const over = Math.round(Math.max(r.right - pr.right, pr.left - r.left));
    if (over > 3 && pr.width > 0 && !offenders.has(el)) add("element_overflow", selOf(el), el, { value: over, measured: `dépasse son conteneur (${selOf(p).split(" > ").pop()}) de ${over} px` });
  }

  /* ── Titres ────────────────────────────────────────────────────────────── */
  const heads = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")].filter((h) => !(h.checkVisibility && !h.checkVisibility()) && !h.closest('[aria-hidden="true"]') && !ignored(h));
  const levels = heads.map((h) => (/^H[1-6]$/.test(h.tagName) ? Number(h.tagName[1]) : Number(h.getAttribute("aria-level")) || 2));
  const h1s = heads.filter((h, i) => levels[i] === 1);
  if (!h1s.length) add("heading_h1_missing", "", null, { value: 1, selector: "—", sample: document.title.slice(0, 50), measured: `aucun h1 (${heads.length} titre(s) de niveau 2 à 6)` });
  if (h1s.length > 1) add("heading_h1_multiple", "", h1s[1], { value: h1s.length, measured: `${h1s.length} h1` });
  for (let i = 1; i < heads.length; i++) {
    if (levels[i] > levels[i - 1] + 1) add("heading_skip", `h${levels[i - 1]}→h${levels[i]} ${selOf(heads[i])}`, heads[i], { value: levels[i] - levels[i - 1], measured: `h${levels[i - 1]} → h${levels[i]}` });
  }

  /* ── Champs de formulaire ─────────────────────────────────────────────── */
  for (const el of document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]),select,textarea,[role=textbox],[role=combobox],[role=searchbox]')) {
    if (ignoreRoots.length && ignored(el)) continue;
    if (el.checkVisibility && !el.checkVisibility()) continue;
    // pot de miel et champs retirés de l'accessibilité : masqués, hors écran, hors tabulation
    if (el.closest('[aria-hidden="true"],[inert]')) continue;
    const fr = el.getBoundingClientRect();
    if (el.tabIndex < 0 && (fr.right <= 0 || fr.width < 2 || fr.height < 2)) continue;
    stats.fields++;
    const lb = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean).map((id) => (document.getElementById(id)?.textContent || "").trim()).join(" ").trim();
    const native = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
    const name = lb || (el.getAttribute("aria-label") || "").trim() || (el.labels && [...el.labels].map((l) => l.textContent.trim()).join(" ").trim()) || (el.getAttribute("title") || "").trim() || (!native ? (el.textContent || "").trim() : "");
    if (name) continue;
    const ph = (el.getAttribute("placeholder") || "").trim();
    add("field_label", selOf(el), el, { value: 1, placeholderOnly: !!ph, measured: ph ? `indication de saisie seulement (« ${ph.slice(0, 40)} »)` : "aucun libellé, aria-label ni aria-labelledby", sample: ph.slice(0, 50) || el.getAttribute("name") || el.type || "" });
  }

  /* ── CLS de la page courante ──────────────────────────────────────────── */
  const shifts = (window.__labShifts || []).filter((e) => e.path === location.pathname);
  const cls = clsFromEntries(shifts);
  if (cls > opts.clsThreshold) {
    const src = {};
    for (const e of shifts) if (!e.input) for (const s of e.sources) src[s] = (src[s] ?? 0) + e.value;
    const top = Object.entries(src).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    add("layout_shift", "", null, { value: cls, selector: top[0] ?? "—", sample: top.join(", "), measured: `CLS ${String(cls).replace(".", ",")}${top.length ? ` (sources : ${top.join(", ")})` : ""}` });
  }

  /* Marques pour les captures ciblées */
  const findings = [];
  for (const g of groups.values()) {
    let mark = null;
    if (g.el && g.el.isConnected) {
      mark = String(markIdx++);
      g.el.setAttribute("data-lab-design", mark);
    }
    const { el, ...rest } = g;
    findings.push({ ...rest, mark });
  }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 15);
  return { width: W, path: location.pathname, findings, cls: window.__labShifts ? cls : null, shiftsMeasured: !!window.__labShifts, stats, colorsUsed: { text: top(usage.text), fond: top(usage.fond) }, durationMs: Math.round(performance.now() - t0) };
}

/** Source du script injecté : fonctions de calcul + audit, appelé avec ses options. */
export function auditScript(opts) {
  const helpers = INJECTED_HELPERS.map((f) => f.toString()).join("\n");
  return `(() => {\n${helpers}\nreturn (${auditInPage.toString()})(${JSON.stringify(opts)});\n})()`;
}

const SEV_RANK = (s) => (SEVERITIES.indexOf(s) < 0 ? 9 : SEVERITIES.indexOf(s));

/**
 * Auditeur partagé par tous les agents d'une campagne : cache par URL normalisée
 * et largeur, plafond de captures ciblées.
 */
export function createDesignAuditor({ tokens, widths = [1440, 390], maxShots = 30, maxShotsPerPage = 4, settleMs = 700, runDir, clsThreshold = 0.1 } = {}) {
  const cache = new Map();
  const attempts = new Map();
  const shotSigs = new Set();
  let shots = 0;
  let audits = 0;
  const opts = (mobile) => ({
    palette: tokens.colors,
    radii: tokens.radii,
    fonts: tokens.fonts,
    fontVars: tokens.fontVars,
    fontTokens: tokens.fontTokens ?? [],
    mobile,
    maxElements: 6000,
    maxTexts: 2500,
    maxGroups: 120,
    clsThreshold,
  });

  async function shoot(page, f, sig, path) {
    // numéro réservé avant toute attente : plusieurs agents capturent en parallèle
    shots++;
    shotSigs.add(sig);
    const file = `shots/design-${String(shots).padStart(2, "0")}.jpg`;
    const loc = page.locator(`[data-lab-design="${f.mark}"]`).first();
    await loc.scrollIntoViewIfNeeded({ timeout: 2000 });
    const box = await loc.boundingBox();
    const vp = page.viewportSize();
    if (!box || !vp) {
      shotSigs.delete(sig);
      return null;
    }
    const pad = 32;
    const x = Math.max(0, box.x - pad);
    const y = Math.max(0, box.y - pad);
    const w = Math.min(vp.width - x, box.width + 2 * pad);
    const h = Math.min(vp.height - y, Math.max(box.height + 2 * pad, 60));
    if (w < 8 || h < 8) {
      shotSigs.delete(sig);
      return null;
    }
    const prev = await loc.evaluate((el) => {
      const p = [el.style.outline, el.style.outlineOffset];
      el.style.outline = "3px solid #e11d48";
      el.style.outlineOffset = "2px";
      return p;
    });
    try {
      await page.screenshot({ path: join(runDir, file), type: "jpeg", quality: 70, clip: { x, y, width: w, height: h }, animations: "disabled" });
    } finally {
      await loc.evaluate((el, p) => {
        el.style.outline = p[0];
        el.style.outlineOffset = p[1];
      }, prev).catch(() => {});
    }
    return file;
  }

  return {
    widths,
    tokens,
    get shots() {
      return shots;
    },
    get audits() {
      return audits;
    },
    keyOf(url, width) {
      return `${normalizePath(url)}|${width}`;
    },
    shouldAudit(url, width) {
      return widths.includes(width) && !cache.has(this.keyOf(url, width));
    },
    /**
     * Audite la page courante si (URL normalisée, largeur) n'a pas encore été vue.
     * emit(type, page, data) écrit dans le journal de l'appelant (agent ou balayage).
     */
    async audit(page, { width, emit }) {
      const url = page.url();
      if (!/^https?:/.test(url)) return null;
      const key = this.keyOf(url, width);
      if (!widths.includes(width) || cache.has(key)) return null;
      cache.set(key, "en cours");
      const path = normalizePath(url);
      try {
        await page.waitForLoadState("load", { timeout: 4000 }).catch(() => {});
        await page.evaluate(() => (document.fonts ? document.fonts.ready.then(() => true) : true)).catch(() => {});
        await page.waitForTimeout(settleMs);
        if (normalizePath(page.url()) !== path) throw new Error("navigation pendant l'audit");
        const scrollY = await page.evaluate(() => scrollY);
        const res = await page.evaluate(auditScript(opts(width <= 500)));
        audits++;
        const events = [];
        for (const f of res.findings) {
          const rule = DESIGN_RULES[f.rule] ?? { label: f.rule, expected: "" };
          const data = {
            rule: f.rule,
            width,
            selector: f.selector ?? "—",
            sample: f.sample ?? "",
            measured: f.measured,
            expected: f.expected ?? rule.expected,
            value: f.value,
            occurrences: f.count,
            key: f.key,
            ...(f.required ? { required: f.required } : {}),
            ...(f.spaced !== undefined ? { spaced: f.spaced } : {}),
            ...(f.scrollable !== undefined ? { scrollable: f.scrollable } : {}),
            ...(f.placeholderOnly !== undefined ? { placeholderOnly: f.placeholderOnly } : {}),
            ...(f.nearest ? { nearest: f.nearest } : {}),
          };
          data.severity = designSeverity(f.rule, data);
          const evt = emit("design_issue", path, data);
          events.push({ evt, f });
        }
        emit("design_audit", path, {
          width,
          url: pathOf(url),
          durationMs: res.durationMs,
          findings: res.findings.length,
          cls: res.cls,
          shiftsMeasured: res.shiftsMeasured,
          ...res.stats,
          colorsUsed: res.colorsUsed,
        });
        // Captures ciblées : les plus graves d'abord, hors cohérence, une par signature.
        const shotable = events
          .filter(({ evt, f }) => f.mark !== null && !COHERENCE_RULES.has(f.rule) && evt)
          .sort((a, b) => SEV_RANK(a.evt.data.severity) - SEV_RANK(b.evt.data.severity));
        let onPage = 0;
        for (const { evt, f } of shotable) {
          if (shots >= maxShots || onPage >= maxShotsPerPage) break;
          const sig = signatureOf(evt);
          if (shotSigs.has(sig)) continue;
          try {
            const file = await shoot(page, f, sig, path);
            if (file) {
              onPage++;
              emit("screenshot", path, { signature: sig, file, design: true, width });
            }
          } catch {
            /* élément disparu : pas de capture */
          }
        }
        await page.evaluate((y) => {
          document.querySelectorAll("[data-lab-design]").forEach((e) => e.removeAttribute("data-lab-design"));
          window.scrollTo(0, y);
        }, scrollY).catch(() => {});
        cache.set(key, "fait");
        return res;
      } catch (e) {
        const n = (attempts.get(key) ?? 0) + 1;
        attempts.set(key, n);
        if (n < 2) cache.delete(key);
        else cache.set(key, "échec");
        return null;
      }
    },
  };
}
