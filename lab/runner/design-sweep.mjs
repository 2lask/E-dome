// Balayage design (option --design-sweep, utilisée par npm run lab:design) : après les
// agents, visite en lecture seule chaque page publique connue (config/routes.json) et
// une fiche d'annonce, à chaque largeur auditée, pour les pages que les agents n'ont pas
// atteintes. Même barrière réseau que les agents ; aucune action, aucun formulaire.
import { installReadOnlyGuard } from "./browser-agent.mjs";
import { isAllowedNavigation } from "../core/safety.mjs";
import { SHIFT_INIT_SCRIPT } from "../observers/design-audit.mjs";

const LISTING = /^\/explorer\/[0-9a-f]{8}-[0-9a-f]{4}-/i;

export async function runDesignSweep(browser, runtime, { paths, maxMs = 300000 } = {}) {
  const { design, target, journal, safetyCtx, stop, limiter } = runtime;
  const t0 = Date.now();
  const done = { audited: 0, skipped: 0, failed: 0 };
  // Une fiche d'annonce : un lien découvert par les agents, sinon cherché sur /explorer.
  let listing = [...runtime.links.keys()].map((u) => new URL(u).pathname).find((p) => LISTING.test(p)) ?? null;
  for (const width of design.widths) {
    if (stop.stopped || Date.now() - t0 > maxMs) break;
    const mobile = width <= 500;
    const session = `sweep-${width}`;
    const emit = journal.session("labo", session);
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 844 : 900 },
      isMobile: mobile,
      hasTouch: mobile,
      locale: "fr-CH",
      timezoneId: "Europe/Zurich",
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    context.setDefaultTimeout(runtime.cfg.limits.actionTimeoutMs);
    context.setDefaultNavigationTimeout(runtime.cfg.limits.navTimeoutMs);
    await installReadOnlyGuard(context, runtime, (data) => emit("blocked_request", null, data));
    await context.addInitScript(SHIFT_INIT_SCRIPT);
    const page = await context.newPage();
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    const queue = [...paths];
    if (listing) queue.push(listing);
    try {
      for (let i = 0; i < queue.length; i++) {
        if (stop.stopped || Date.now() - t0 > maxMs) break;
        const path = queue[i];
        const url = new URL(path, target).href;
        if (!isAllowedNavigation(url, target, safetyCtx) || !design.shouldAudit(url, width)) {
          done.skipped++;
          continue;
        }
        try {
          await limiter();
          await page.goto(url, { waitUntil: "domcontentloaded" });
          await page.waitForFunction(() => !!document.querySelector("h1"), null, { timeout: 6000, polling: 200 }).catch(() => {});
          if (!design.shouldAudit(page.url(), width)) {
            done.skipped++; // redirection vers une page déjà auditée
            continue;
          }
          const res = await design.audit(page, { width, emit });
          if (res) done.audited++;
          else done.failed++;
          if (!listing && new URL(page.url()).pathname === "/explorer") {
            listing = await page.evaluate(() => [...document.querySelectorAll('a[href^="/explorer/"]')].map((a) => a.getAttribute("href").split(/[?#]/)[0]).find((h) => /^\/explorer\/[0-9a-f]{8}-/i.test(h)) ?? null).catch(() => null);
            if (listing) queue.push(listing);
          }
        } catch {
          done.failed++;
        }
      }
    } finally {
      await context.close().catch(() => {});
    }
  }
  journal.campaignEvent("design_audit", { sweep: true, ...done, durationMs: Date.now() - t0 });
  return done;
}
