// Observateur d'une page Playwright : console, pageerror, réponses 4xx/5xx du même
// hôte, requêtes échouées. Les effets du blocage du labo (requête interrompue,
// « Failed to fetch » juste après) sont marqués labInduced et exclus des problèmes.
import { pathOf, hostOf, normalizePath } from "../core/paths.mjs";

const LAB_INDUCED_WINDOW_MS = 2500;
const LAB_INDUCED_MSG = /ERR_BLOCKED_BY_CLIENT|failed to fetch|networkerror|network error|load failed|fetch failed|TypeError: Failed/i;

/**
 * @param page   page Playwright
 * @param ctx    { appHosts, noise: RegExp[], requestNoise: RegExp[], lastBlockedAt: () => number,
 *                 currentPage: () => string, breaker, onProblem(evt) }
 * @param emit   (type, page, data) => evt
 */
export function attachObserver(page, ctx, emit) {
  const recentlyBlocked = () => Date.now() - ctx.lastBlockedAt() < LAB_INDUCED_WINDOW_MS;
  const isNoise = (msg) => ctx.noise.some((re) => re.test(msg));
  // Page réelle au moment de l'événement (pendant une navigation côté client,
  // l'état de l'agent peut encore pointer vers la page précédente).
  const livePage = () => {
    const u = page.url();
    return /^https?:/.test(u) ? normalizePath(u) : ctx.currentPage();
  };
  const report = (type, data, at) => {
    const evt = emit(type, at ?? livePage(), data);
    if (!data.ignored && !data.labInduced) ctx.onProblem?.(evt);
  };

  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const message = m.text().slice(0, 300);
    const loc = m.location();
    const labInduced = LAB_INDUCED_MSG.test(message) && recentlyBlocked();
    const ignored = isNoise(message);
    report("console_error", { message, source: loc?.url ? normalizePath(loc.url) : null, ...(labInduced ? { labInduced: true } : {}), ...(ignored ? { ignored: true } : {}) });
  });

  page.on("pageerror", (err) => {
    const message = String(err?.message ?? err).slice(0, 300);
    const labInduced = LAB_INDUCED_MSG.test(message) && recentlyBlocked();
    report("page_error", { message, name: err?.name ?? "Error", ...(labInduced ? { labInduced: true } : {}) });
  });

  page.on("response", (res) => {
    const url = res.url();
    const host = new URL(url).hostname;
    if (!ctx.appHosts.includes(host)) return;
    const status = res.status();
    const req = res.request();
    const kind = req.resourceType();
    if (["document", "fetch", "xhr"].includes(kind)) ctx.breaker?.record(status);
    if (status < 400) return;
    report("http_error", { method: req.method(), path: pathOf(url), status, resource: kind }, kind === "document" ? normalizePath(url) : undefined);
  });

  page.on("requestfailed", (req) => {
    const error = req.failure()?.errorText ?? "inconnu";
    if (/ERR_BLOCKED_BY_CLIENT/.test(error)) return; // bloquée par le labo : déjà journalisée en blocked_request
    if (ctx.requestNoise.some((re) => re.test(error))) {
      ctx.onIgnored?.();
      return; // annulée par une navigation (préchargement, vidéo) : bruit compté, non journalisé
    }
    report("request_failed", { method: req.method(), host: hostOf(req.url()), path: pathOf(req.url()), error });
  });
}
