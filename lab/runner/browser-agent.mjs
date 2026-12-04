// Niveau 1 — un agent = un BrowserContext Playwright isolé, en LECTURE SEULE.
// Il découvre le site par les liens visibles, utilise la recherche et les filtres,
// remplit des champs SANS jamais soumettre. Toute requête d'écriture est coupée
// au niveau du réseau du navigateur et journalisée « bloquée par le labo ».
import { join } from "node:path";
import { createRng } from "../core/rng.mjs";
import { classifyRequest, isAllowedNavigation } from "../core/safety.mjs";
import { normalizePath, pathOf, hostOf } from "../core/paths.mjs";
import { attachObserver } from "../observers/page-observer.mjs";
import { GOALS, reachedSteps, goalSuccess, goalBlocked } from "../policies/goals.mjs";
import { initState, addFrustration, spendPatience, updateProgress, stateFingerprint, shouldAbandon, readOnlyOutcome, chooseAction, candidateKey, readingDelay } from "../policies/decide.mjs";
import { isForbiddenButton, isSkippedField, isSearchField, valueFor, readOnlyIntentOf, dialogIntentOf } from "../policies/forms.mjs";
import { signatureOf, isProblem } from "../analysis/signature.mjs";
import { SHIFT_INIT_SCRIPT } from "../observers/design-audit.mjs";

const DEVICES = {
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  tablette: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  bureau: { viewport: { width: 1366, height: 900 } },
};

/**
 * Options du contexte selon le persona (appareil, langue, basse vision = zoom 200 %).
 * Avec l'audit design (designWidths), les écrans non mobiles prennent la plus grande
 * largeur auditée (1440 px) pour que leurs pages soient auditées.
 */
export function contextOptions(persona, campaign, { designWidths } = {}) {
  const d = DEVICES[persona.device] ?? DEVICES.bureau;
  const opts = { ...d, viewport: { ...d.viewport }, locale: persona.langue, timezoneId: "Europe/Zurich", serviceWorkers: "block", acceptDownloads: false };
  if (designWidths?.length && persona.device !== "mobile") opts.viewport = { width: Math.max(...designWidths), height: 900 };
  if (persona.accessibilite === "basse_vision") {
    opts.viewport = { width: Math.round(d.viewport.width / 2), height: Math.round(d.viewport.height / 2) };
    opts.deviceScaleFactor = 2;
  }
  return opts;
}

/** Choix du point d'entrée (accueil surtout, parfois un lien direct comme depuis un moteur de recherche). */
export function entryPath(persona, rng) {
  const pairs = [["/", 0.6], ["/explorer", 0.18], ["/ville/neuchatel", 0.06], ["/ville/lausanne", 0.06], ["/apporteurs", persona.role === "apporteur" ? 0.2 : 0.05], ["/vendre", ["vendeur", "bailleur"].includes(persona.role) ? 0.15 : 0.03]];
  return rng.weighted(pairs);
}

/* Script exécuté dans la page : liste les actions visibles et les marque (data-lab-idx). */
function collectCandidates() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
    if (el.closest('[aria-hidden="true"],[inert]')) return false;
    if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    // Contenu d'un <details> fermé : non rendu, même s'il a une boîte englobante.
    const closed = el.closest("details:not([open])");
    if (closed && !el.closest("summary")) return false;
    return true;
  };
  // Fenêtre modale ouverte : seules ses actions sont accessibles (aria-modal ou superposition plein écran).
  const modals = [...document.querySelectorAll('[aria-modal="true"],dialog[open]')].filter((m) => m.getBoundingClientRect().width > 2);
  let modal = modals.length ? modals[modals.length - 1] : null;
  if (!modal) {
    let top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    while (top && top !== document.body) {
      const st = getComputedStyle(top);
      if (st.position === "fixed") {
        const r = top.getBoundingClientRect();
        if (r.width * r.height > 0.8 * innerWidth * innerHeight) modal = top;
        break;
      }
      top = top.parentElement;
    }
  }
  const nameOf = (el) => {
    const al = el.getAttribute("aria-label");
    if (al) return al;
    const lb = el.getAttribute("aria-labelledby");
    if (lb) {
      const t = lb.split(/\s+/).map((id) => document.getElementById(id)?.innerText || "").join(" ").trim();
      if (t) return t;
    }
    if (el.labels && el.labels.length) return el.labels[0].innerText;
    return el.innerText || el.getAttribute("title") || el.getAttribute("placeholder") || "";
  };
  document.querySelectorAll("[data-lab-idx]").forEach((e) => e.removeAttribute("data-lab-idx"));
  const out = [];
  const els = document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=combobox]');
  let i = 0;
  for (const el of els) {
    if (out.length >= 150) break;
    if (el.disabled || !visible(el)) continue;
    if (modal && !modal.contains(el)) continue;
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute("type") || (tag === "button" ? el.type : "") || "").toLowerCase();
    let kind = tag === "a" ? "link" : tag === "select" ? "select" : tag === "input" || tag === "textarea" ? "field" : "button";
    if (tag === "input" && ["checkbox", "radio"].includes(type)) kind = "toggle";
    if (tag === "input" && ["submit", "button", "image", "reset"].includes(type)) kind = "button";
    const name = nameOf(el).replace(/\s+/g, " ").trim().slice(0, 80);
    const role = el.getAttribute("role") || (tag === "input" && type === "search" ? "searchbox" : "");
    const region = el.closest("main") ? "main" : el.closest("footer") ? "footer" : el.closest("nav,aside,header,[role=navigation]") ? "nav" : "autre";
    el.setAttribute("data-lab-idx", String(i));
    out.push({ idx: i, kind, tag, type, name, href: tag === "a" ? el.getAttribute("href") : null, role, region, submit: (tag === "button" && el.type === "submit") || type === "submit" });
    i++;
  }
  const main = document.querySelector("main") || document.body;
  return { candidates: out, h1: document.querySelectorAll("h1").length, title: document.title, textLen: (main.innerText || "").length, dialog: !!modal || !!document.querySelector('[role="dialog"]:not([aria-hidden="true"]),dialog[open]') };
}

/** La boîte d'inscription intégrée est-elle ouverte ? (fenêtre modale avec les
    onglets « Compte » de inline-auth.tsx, ou un champ de mot de passe). */
export function signupDialogOpen() {
  const modals = [...document.querySelectorAll('[aria-modal="true"],[role="dialog"],dialog[open]')].filter((m) => m.getBoundingClientRect().width > 2);
  return modals.some((m) => !!m.querySelector('[role="tablist"][aria-label="Compte"],input[type="password"]'));
}

function domSignature() {
  // États de bascule (puce pressée, case cochée, onglet choisi) : un bouton à
  // bascule change d'état sans changer la taille du DOM ; sans eux, il passait
  // pour un « bouton sans effet » (faux positif, frustration indue).
  const on = document.querySelectorAll('[aria-pressed="true"],[aria-checked="true"],[aria-selected="true"],[aria-expanded="true"],input:checked,option:checked').length;
  return `${location.href}|${document.body ? document.body.innerHTML.length : 0}|${document.querySelectorAll("*").length}|${document.activeElement ? document.activeElement.tagName : ""}|${on}`;
}

/** Script injecté en mode « bug injecté » (--inject-bug) : erreurs sur /tarifs et /aide, lien mort ajouté. */
export const INJECT_BUG_SCRIPT = `(() => {
  let last = "";
  const tick = () => {
    const p = location.pathname;
    if (p === last) return;
    last = p;
    if (p === "/tarifs" || p === "/aide") {
      console.error("[labo] erreur console injectée volontairement");
      setTimeout(() => { throw new Error("[labo] exception injectée volontairement"); }, 300);
    }
    if (p === "/aide") setTimeout(() => {
      if (document.getElementById("labo-lien-mort")) return;
      const a = document.createElement("a");
      a.id = "labo-lien-mort"; a.href = "/labo-lien-mort"; a.textContent = "Lien cassé (injecté par le labo)";
      a.style.cssText = "position:fixed;left:8px;bottom:80px;z-index:99999;background:#fff;padding:8px;border:1px solid #c00";
      document.body.appendChild(a);
    }, 1200);
  };
  setInterval(tick, 400);
  document.addEventListener("DOMContentLoaded", tick);
})();`;

/**
 * Barrière réseau d'un contexte : lecture seule (GET/HEAD vers l'application, lectures
 * publiques Supabase), tout le reste coupé ; WebSocket coupés. onBlocked(data) reçoit
 * chaque requête coupée (journalisée « bloquée par le labo »).
 */
export async function installReadOnlyGuard(context, runtime, onBlocked) {
  const { campaign, safetyCtx, stats } = runtime;
  await context.route("**/*", async (route) => {
    const req = route.request();
    const verdict = classifyRequest({ method: req.method(), url: req.url(), headers: req.headers() }, safetyCtx);
    if (!verdict.allow) {
      stats.blocked++;
      stats.blockedByRule[verdict.rule] = (stats.blockedByRule[verdict.rule] ?? 0) + 1;
      onBlocked({ method: req.method(), host: hostOf(req.url()), path: pathOf(req.url()), rule: verdict.rule, resource: req.resourceType(), note: "bloquée par le labo" });
      return route.abort("blockedbyclient").catch(() => {});
    }
    stats.allowed++;
    if (safetyCtx.appHosts.includes(new URL(req.url()).hostname)) {
      return route.continue({ headers: { ...req.headers(), "x-edome-lab": campaign } }).catch(() => {});
    }
    return route.continue().catch(() => {});
  });
  await context.routeWebSocket(/.*/, (ws) => {
    stats.blocked++;
    stats.blockedByRule.websocket = (stats.blockedByRule.websocket ?? 0) + 1;
    onBlocked({ method: "WS", host: hostOf(ws.url()), path: pathOf(ws.url()), rule: "websocket", note: "bloquée par le labo" });
    ws.close().catch?.(() => {});
  });
}

/**
 * Lance une session d'agent.
 * runtime : { campaign, target, cfg, journal, safetyCtx, stop, deadline, sessionCapMs, limiter,
 *             shots, stats, links, breaker, injectBug, runDir }
 */
export async function runAgent(browser, persona, runtime) {
  const { campaign, target, cfg, journal, safetyCtx, stats } = runtime;
  const L = cfg.limits;
  const sessionId = `s-${persona.id.slice(2)}-1`;
  const rawEmit = journal.session(persona.id, sessionId);
  const recent = [];
  const emit = (type, page, data) => {
    const evt = rawEmit(type, page, data);
    recent.push(type);
    if (recent.length > 8) recent.shift();
    return evt;
  };
  const rng = createRng(persona.seed).fork("session-1");
  const goals = persona.goals;
  const state = initState(persona);
  const slowMs = L.slowPageMs[persona.device] ?? 3000;
  const scale = L.humanDelayScale ?? 1;
  const startedAt = Date.now();
  const sessionDeadline = Math.min(runtime.deadline, startedAt + runtime.sessionCapMs);
  const pendingProblems = [];
  const reportedSteps = new Set();
  const h1Reported = new Set();
  let lastBlockedAt = 0;
  let current = "/";
  let result = null;
  let reason = null;
  let navSlow = false;
  let arrived = false;
  const arrivals = [];

  emit("session_start", null, { goals, entryDevice: persona.device, sessionCapMs: Math.round(sessionDeadline - startedAt) });

  const context = await browser.newContext(contextOptions(persona, campaign, { designWidths: runtime.design?.widths }));
  context.setDefaultTimeout(L.actionTimeoutMs);
  context.setDefaultNavigationTimeout(L.navTimeoutMs);

  /* ── Barrière réseau : lecture seule ────────────────────────────────────── */
  await installReadOnlyGuard(context, runtime, (data) => {
    lastBlockedAt = Date.now();
    emit("blocked_request", current, data);
  });
  if (runtime.design) await context.addInitScript(SHIFT_INIT_SCRIPT);
  if (runtime.injectBug) await context.addInitScript(INJECT_BUG_SCRIPT);
  let page = null;
  context.on("page", (p) => {
    if (page && p !== page) p.close().catch(() => {}); // pas d'onglets annexes
  });
  page = await context.newPage();
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  attachObserver(
    page,
    {
      appHosts: safetyCtx.appHosts,
      noise: (cfg.noise.console ?? []).map((s) => new RegExp(s, "i")),
      requestNoise: (cfg.noise.requestFailed ?? []).map((s) => new RegExp(s, "i")),
      lastBlockedAt: () => lastBlockedAt,
      currentPage: () => current,
      breaker: runtime.breaker,
      onIgnored: () => stats.ignored++,
      onProblem: (evt) => {
        pendingProblems.push(evt);
        if (evt.type === "page_error") addFrustration(state, persona, "page_error");
        else if (evt.type === "http_error" && evt.data.resource === "document") addFrustration(state, persona, "http_error");
        else if (evt.type === "console_error") addFrustration(state, persona, "console_error");
      },
    },
    emit,
  );

  const problem = (type, data) => {
    const evt = emit(type, current, data);
    pendingProblems.push(evt);
    return evt;
  };

  const flushShots = async () => {
    while (pendingProblems.length) {
      const evt = pendingProblems.shift();
      if (!isProblem(evt)) continue;
      const sig = signatureOf(evt);
      const file = runtime.shots.claim(sig);
      if (!file) continue;
      try {
        await page.screenshot({ path: join(runtime.runDir, file), type: "jpeg", quality: 60 });
        emit("screenshot", current, { signature: sig, file });
      } catch {
        runtime.shots.release(sig);
      }
    }
  };

  /* Attend le contenu (h1) après une navigation : une navigation côté client
     change l'URL avant que la page ne soit rendue (squelette de chargement). */
  const waitForContent = async () => {
    if (h1Reported.has(normalizePath(page.url()))) return;
    await page.waitForFunction(() => !!document.querySelector("h1"), null, { timeout: 6000, polling: 200 }).catch(() => {});
  };

  /* Boîte d'inscription intégrée atteinte (src/components/auth/inline-auth.tsx).
     Même frustration qu'un renvoi vers /auth (« inscription forcée ») : c'est
     le même mur, sans changement de page. Au clic sur « Publier le bien », un
     vendeur a atteint son intention : `publishBlocked`. Une fois par intention. */
  const reachWall = (intent, { opened, button }) => {
    if (state.walls.has(intent)) return;
    state.walls.add(intent);
    state.flags.loginWall = true;
    state.flags.signupDialog = true;
    if (intent === "publier") {
      state.flags.publishAttempt = true;
      state.flags.publishBlocked = true;
    }
    emit("signup_dialog", current, { intent, opened, button, note: opened ? "boîte d'inscription ouverte, jamais remplie (lecture seule)" : "boîte d'inscription au clic, non ouverte : lecture seule" });
    emit("frustration", current, { delta: addFrustration(state, persona, "login_wall"), total: state.frustration, cause: "inscription_forcee", intent, dialog: true });
  };

  const onNavigated = (from, to, info) => {
    arrived = true;
    const p = normalizePath(to);
    current = p;
    state.current = p;
    state.visited.add(p);
    const u = new URL(to);
    const redirect = u.searchParams.get("redirect") ?? "";
    if (p.startsWith("/auth/") && redirect) {
      state.flags.loginWall = true;
      if (redirect.startsWith("/publier")) state.flags.publishAttempt = true;
      emit("frustration", p, { delta: addFrustration(state, persona, "login_wall"), total: state.frustration, cause: "inscription_forcee", redirect });
    }
    emit("navigate", p, { from: normalizePath(from), to: p, path: pathOf(to), status: info.status ?? null, loadMs: info.loadMs, redirected: !!info.redirected, via: info.via });
    if (info.loadMs > slowMs) {
      navSlow = true;
      problem("slow_page", { loadMs: info.loadMs, thresholdMs: slowMs, device: persona.device });
      emit("frustration", p, { delta: addFrustration(state, persona, "slow_page"), total: state.frustration, cause: "chargement_lent" });
    }
    return info.loadMs > slowMs;
  };

  const go = async (path, via) => {
    const url = new URL(path, target).href;
    if (!isAllowedNavigation(url, target, safetyCtx)) {
      emit("blocked_request", current, { method: "GET", host: hostOf(url), path: pathOf(url), rule: "navigation-interdite", note: "bloquée par le labo" });
      return false;
    }
    const from = page.url() === "about:blank" ? url : page.url();
    const t0 = Date.now();
    try {
      await runtime.limiter();
      const res = await page.goto(url, { waitUntil: "domcontentloaded" });
      await waitForContent();
      const loadMs = Date.now() - t0;
      const slow = onNavigated(from, page.url(), { status: res?.status() ?? null, loadMs, redirected: page.url() !== url, via });
      navSlow = false;
      spendPatience(state, persona, { slow });
      return true;
    } catch (e) {
      problem("element_missing", { kind: "navigation", name: pathOf(url), error: String(e.message).split("\n")[0].slice(0, 160) });
      addFrustration(state, persona, "element_missing");
      return false;
    }
  };

  const observe = async () => {
    for (let k = 0; k < 4; k++) {
      try {
        return await page.evaluate(collectCandidates);
      } catch {
        await page.waitForTimeout(500);
      }
    }
    return { candidates: [], h1: 0, title: "", textLen: 0, dialog: false };
  };

  const waitForChange = async (before, maxMs) => {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      await page.waitForTimeout(300);
      const now = await page.evaluate(domSignature).catch(() => "nav");
      if (now !== before) return true;
    }
    return false;
  };

  const press = async (loc) => {
    if (persona.accessibilite === "clavier_seul") {
      await loc.focus();
      await page.keyboard.press("Enter");
    } else {
      await loc.click();
    }
  };

  const act = async (c) => {
    const before = page.url();
    const loc = page.locator(`[data-lab-idx="${c.idx}"]`).first();
    const t0 = Date.now();
    try {
      if (c.kind === "back") {
        await page.goBack({ waitUntil: "domcontentloaded" }).catch(() => null);
        emit("action", current, { kind: "back", ms: Date.now() - t0 });
        if (page.url() !== before) {
          await waitForContent();
          onNavigated(before, page.url(), { loadMs: Date.now() - t0, via: "retour" });
        }
        return;
      }
      if (c.kind === "intent") {
        /* Bouton qui, pour un visiteur, ouvre la boîte d'inscription : JAMAIS
           pressé en lecture seule. L'intention est atteinte, et arrêtée là. */
        reachWall(c.intent, { opened: false, button: c.name });
        return;
      }
      if (c.kind === "key") {
        await page.keyboard.press("Escape");
        emit("action", current, { kind: "key", name: "Échap", ms: Date.now() - t0 });
        return;
      }
      if (c.kind === "link") {
        const dest = new URL(c.href, before);
        const b = new URL(before);
        const samePage = dest.pathname + dest.search === b.pathname + b.search;
        if (/\/publier|redirect=%2Fpublier|redirect=\/publier/.test(c.href)) state.flags.publishAttempt = true;
        await press(loc);
        emit("action", current, { kind: "click", role: "link", name: c.name, href: pathOf(dest.href) });
        if (samePage) return;
        try {
          await page.waitForURL((u) => u.href !== before, { timeout: L.stallMs });
        } catch {
          problem("stall", { name: c.name, href: pathOf(dest.href), waitedMs: L.stallMs });
          emit("frustration", current, { delta: addFrustration(state, persona, "stall"), total: state.frustration, cause: "lien_sans_effet" });
          return;
        }
        await page.waitForLoadState("domcontentloaded").catch(() => {});
        await waitForContent();
        onNavigated(before, page.url(), { loadMs: Date.now() - t0, via: "lien" });
        return;
      }
      if (c.kind === "field") {
        const value = valueFor(c, persona, rng);
        if (persona.aisance < 0.4) {
          await loc.click();
          await loc.pressSequentially(value, { delay: Math.round(40 * scale) });
        } else await loc.fill(value);
        const search = isSearchField(c);
        emit("action", current, { kind: "fill", role: c.role || c.type || c.tag, name: c.name, ms: Date.now() - t0 });
        if (search) {
          await page.keyboard.press("Enter");
          if (current === "/explorer" || /recherch|commande/i.test(c.name)) state.flags.searched = true;
          await page.waitForURL((u) => u.href !== before, { timeout: 2500 }).catch(() => {});
          if (page.url() !== before) {
            await waitForContent();
            onNavigated(before, page.url(), { loadMs: Date.now() - t0, via: "recherche" });
            if (normalizePath(page.url()) === "/explorer") state.flags.searched = true;
          }
        } else {
          if (current === "/explorer" && /budget/i.test(c.name)) state.flags.filtered = true;
          if (current === "/explorer/[id]" && /nom|e-mail|message|téléphone/i.test(c.name)) state.flags.contactFilled = true;
          if (current === "/publier") state.flags.publishForm = true;
          emit("form_fill", current, { fields: [c.name], submitted: false, note: "rempli sans soumettre (lecture seule)" });
        }
        return;
      }
      if (c.kind === "select") {
        const opts = await loc.evaluate((el) => [...el.options].map((o, i) => ({ i, sel: o.selected, dis: o.disabled })));
        const choices = opts.filter((o) => !o.sel && !o.dis);
        if (!choices.length) return;
        const pick = rng.pick(choices);
        await loc.selectOption({ index: pick.i });
        if (current === "/explorer") state.flags.filtered = true;
        if (current === "/publier") state.flags.publishForm = true;
        emit("action", current, { kind: "select", name: c.name, option: pick.i, ms: Date.now() - t0 });
        await page.waitForTimeout(600);
        if (page.url() !== before) {
          await waitForContent();
          onNavigated(before, page.url(), { loadMs: Date.now() - t0, via: "filtre" });
        }
        return;
      }
      // bouton, onglet, case à cocher
      const sig = await page.evaluate(domSignature).catch(() => "");
      await press(loc);
      if (current === "/explorer") state.flags.filtered = true;
      if (current === "/publier" && c.region === "main") state.flags.publishForm = true; // équipements, type de bien… : le formulaire
      emit("action", current, { kind: "click", role: c.kind === "toggle" ? c.type : "button", name: c.name, ms: Date.now() - t0 });
      const changed = await waitForChange(sig, L.stallMs);
      if (!changed) {
        problem("stall", { name: c.name, waitedMs: L.stallMs });
        emit("frustration", current, { delta: addFrustration(state, persona, "stall"), total: state.frustration, cause: "bouton_sans_effet" });
      } else if (await page.evaluate(signupDialogOpen).catch(() => false)) {
        /* Favori, alerte… : la boîte d'inscription intégrée s'est ouverte sur
           place (elle remplace l'ancien renvoi vers /auth). */
        reachWall(dialogIntentOf(c.name), { opened: true, button: c.name });
      }
      if (page.url() !== before) {
          await waitForContent();
          onNavigated(before, page.url(), { loadMs: Date.now() - t0, via: "bouton" });
        }
    } catch (e) {
      problem("element_missing", { kind: c.kind, name: c.name, href: c.href ? pathOf(new URL(c.href, before).href) : null, error: String(e.message).split("\n")[0].slice(0, 160) });
      emit("frustration", current, { delta: addFrustration(state, persona, "element_missing"), total: state.frustration, cause: "element_introuvable" });
    }
  };

  const filterCandidates = (obs) => {
    const out = [];
    for (const c of obs.candidates) {
      if (c.kind === "link") {
        const h = c.href ?? "";
        if (!h || /^(mailto|tel|sms|javascript):/i.test(h)) continue;
        if (h.startsWith("#")) {
          c.kind = "link";
          out.push(c);
          continue;
        }
        const abs = new URL(h, page.url()).href;
        if (!isAllowedNavigation(abs, target, safetyCtx)) continue; // externe ou interdit
        const key = abs.split("#")[0];
        if (!runtime.links.has(key)) runtime.links.set(key, current);
        out.push(c);
      } else if (c.kind === "button" || c.kind === "toggle") {
        if (!isForbiddenButton(c)) out.push(c);
        else {
          const intent = readOnlyIntentOf(c, current);
          if (intent) out.push({ ...c, kind: "intent", intent });
        }
      } else if (c.kind === "field") {
        if (!isSkippedField(c)) out.push(c);
      } else out.push(c);
    }
    if (obs.dialog) out.push({ idx: -1, kind: "key", name: "Échap", region: "autre" });
    if (state.steps > 1) out.push({ idx: -1, kind: "back", name: "Retour", region: "autre" });
    return out;
  };

  const checkGoals = () => {
    for (const g of goals) {
      for (const st of reachedSteps(g, state)) {
        const k = `${g}:${st}`;
        if (reportedSteps.has(k)) continue;
        reportedSteps.add(k);
        emit("goal_progress", current, { goal: g, step: st, label: GOALS[g].steps.find((s) => s.id === st)?.label });
      }
    }
    return goals.every((g) => goalSuccess(g, state));
  };

  try {
    const entry = runtime.injectBug && persona.index % 4 === 0 ? "/labo-page-inexistante" : entryPath(persona, rng);
    await go(entry, "entree");
    updateProgress(state, goals);
    let lastObs = null;
    for (;;) {
      await flushShots();
      if (runtime.stop.stopped) {
        result = "killed";
        reason = runtime.stop.reason;
        break;
      }
      if (Date.now() > sessionDeadline) {
        result = "timeout";
        reason = "duree";
        break;
      }
      if (state.steps >= L.maxStepsPerSession) {
        result = "timeout";
        reason = "pas_max";
        break;
      }
      if (runtime.design) {
        const vp = page.viewportSize();
        if (vp && runtime.design.shouldAudit(page.url(), vp.width)) await runtime.design.audit(page, { width: vp.width, emit });
      }
      const obs = await observe();
      lastObs = obs;
      if (obs.h1 === 0 && !h1Reported.has(current)) {
        h1Reported.add(current);
        problem("missing_h1", { title: obs.title.slice(0, 120) });
      }
      const cands = filterCandidates(obs);
      emit("observe", current, { actions: cands.length, raw: obs.candidates.length, textLen: obs.textLen, h1: obs.h1, dialog: obs.dialog });
      const fp = stateFingerprint(page.url(), cands.map((c) => c.name));
      let loopCount = 0;
      if (arrived) {
        // Boucle = même état d'arrivée 3 fois parmi les 6 dernières navigations.
        arrived = false;
        arrivals.push(fp);
        if (arrivals.length > 6) arrivals.shift();
        loopCount = arrivals.filter((x) => x === fp).length;
      }
      if (loopCount === 3) problem("loop_detected", { repeats: loopCount, fingerprint: fp });
      if (checkGoals()) {
        result = "success";
        break;
      }
      const why = shouldAbandon(state, { loopCount });
      if (why) {
        if ((why === "sans_progres" || why === "boucle") && !state.recovered && persona.aisance >= 0.6) {
          state.recovered = true;
          state.sinceProgress = 0;
          arrivals.length = 0;
          const to = rng.chance(0.5) ? "/aide" : "/";
          emit("decision", current, { recovery: true, cause: why, choice: { kind: "goto", href: to } });
          await go(to, "recuperation");
          continue;
        }
        const blocked = readOnlyOutcome(state, why);
        result = blocked?.result ?? "abandon";
        reason = blocked?.reason ?? why;
        break;
      }
      if (!cands.length) {
        problem("element_missing", { kind: "action", name: "aucune action possible sur la page" });
        addFrustration(state, persona, "element_missing");
        await go("/", "secours");
        updateProgress(state, goals);
        continue;
      }
      const d = chooseAction(cands, state, persona, goals, rng);
      emit("decision", current, { step: state.steps, epsilon: d.epsilon, explored: d.explored, progression: d.progression, top3: d.top3, choice: { kind: d.choice.kind, name: d.choice.name, href: d.choice.href } });
      state.tried.add(candidateKey(d.choice));
      await runtime.limiter();
      navSlow = false;
      await act(d.choice);
      spendPatience(state, persona, { slow: navSlow });
      updateProgress(state, goals);
      await page.waitForTimeout(readingDelay(obs.textLen, persona, scale));
    }
    if (result === "abandon") {
      const sig = signatureOf({ type: "session_end", page: current, data: { result, reason } });
      const file = runtime.shots.claim(sig);
      if (file) {
        await page.screenshot({ path: join(runtime.runDir, file), type: "jpeg", quality: 60 }).then(() => emit("screenshot", current, { signature: sig, file }), () => runtime.shots.release(sig));
      }
    }
    void lastObs;
  } catch (e) {
    result = runtime.stop.stopped ? "killed" : "error";
    reason = String(e?.message ?? e).split("\n")[0].slice(0, 200);
  } finally {
    const goalsOut = Object.fromEntries(goals.map((g) => [g, { success: goalSuccess(g, state), blocked: !goalSuccess(g, state) && goalBlocked(g, state), steps: reachedSteps(g, state) }]));
    emit("session_end", current, {
      result,
      reason,
      steps: state.steps,
      durationMs: Date.now() - startedAt,
      pages: [...state.visited],
      goals: goalsOut,
      frustration: state.frustration,
      patienceLeft: state.patienceLeft,
      flags: state.flags,
      lastEvents: [...recent].slice(-5),
    });
    await context.close().catch(() => {});
  }
  return { result, reason };
}
