// Garde-fous du labo (docs/LABO-IA.md §7). Fonctions pures autant que possible,
// testées par lab/test/safety.test.mjs sans aucune requête réseau.
import { existsSync } from "node:fs";

export class SafetyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "SafetyError";
    this.code = code;
  }
}

function hostOf(value) {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Hôtes de production interdits : liste + suffixes + hôtes lus dans l'environnement. */
export function forbiddenHostsFrom(targets, env = {}) {
  const hosts = new Set((targets.forbiddenHosts ?? []).map((h) => h.toLowerCase()));
  for (const name of targets.forbiddenFromEnv ?? []) {
    const h = env[name] ? hostOf(env[name]) : null;
    if (h && !(targets.appHosts ?? []).includes(h)) hosts.add(h);
  }
  return hosts;
}

export function isProductionHost(host, targets, env = {}) {
  const h = String(host ?? "").toLowerCase();
  if (!h) return false;
  if ((targets.forbiddenHostSuffixes ?? []).some((s) => h === s.replace(/^\./, "") || h.endsWith(s))) return true;
  const forbidden = forbiddenHostsFrom(targets, env);
  for (const f of forbidden) if (h === f || h.endsWith(`.${f}`)) return true;
  return false;
}

/** Refuse toute cible qui n'est pas localhost / 127.0.0.1 (ou qui ressemble à la production). */
export function assertAllowedTarget(target, targets, env = {}) {
  let url;
  try {
    url = new URL(target);
  } catch {
    throw new SafetyError("target_invalid", `Cible invalide : « ${target} ».`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SafetyError("target_protocol", `Protocole refusé : ${url.protocol}`);
  }
  const host = url.hostname.toLowerCase();
  if (isProductionHost(host, targets, env)) {
    throw new SafetyError("target_production", `Cible refusée : ${host} est un domaine de production ou de déploiement. Le labo ne vise que localhost.`);
  }
  if (!(targets.appHosts ?? []).includes(host)) {
    throw new SafetyError("target_not_whitelisted", `Cible refusée : ${host} n'est pas dans la liste blanche (${(targets.appHosts ?? []).join(", ")}).`);
  }
  return url;
}

/** Refuse de démarrer si RESEND_API_KEY est présente (non vide) dans une source. N'affiche jamais la valeur. */
export function assertNoResend(sources) {
  const found = Object.entries(sources)
    .filter(([, env]) => env && typeof env.RESEND_API_KEY === "string" && env.RESEND_API_KEY.trim() !== "")
    .map(([name]) => name);
  if (found.length) {
    throw new SafetyError("resend_present", `Démarrage refusé : RESEND_API_KEY est définie (${found.join(", ")}). Le serveur testé pourrait envoyer de vrais e-mails. Retirez-la avant de lancer le labo.`);
  }
  return true;
}

/** Modes : « lecture » (défaut) ; « ecriture » exige LAB_ALLOW_WRITES=1 ET une cible de test reconnue (étape 6). */
export function assertMode(mode, env, targets, target) {
  if (mode === "lecture") return "lecture";
  if (mode !== "ecriture") throw new SafetyError("mode_unknown", `Mode inconnu : « ${mode} » (lecture | ecriture).`);
  if (env.LAB_ALLOW_WRITES !== "1") {
    throw new SafetyError("writes_not_allowed", "Mode écriture refusé : LAB_ALLOW_WRITES=1 manquant.");
  }
  const tests = targets.testTargets ?? [];
  if (!tests.length || !tests.includes(target)) {
    throw new SafetyError("no_test_target", "Mode écriture refusé : aucune cible de test reconnue (projet Supabase de test à créer, étape 6 de docs/LABO-IA.md).");
  }
  throw new SafetyError("writes_not_implemented", "Mode écriture non implémenté (étape 6).");
}

function intOr(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new SafetyError("limit_invalid", `Valeur invalide : « ${value} ».`);
  return n;
}

/** Ramène les options aux plafonds durs ; renvoie aussi les avertissements. */
export function clampOptions(opts, limits) {
  const warnings = [];
  const pick = (name) => {
    const lim = limits[name];
    const v = intOr(opts[name], lim.default);
    if (v > lim.max) {
      warnings.push(`${name} = ${v} ramené au plafond ${lim.max}`);
      return lim.max;
    }
    return name === "minutes" ? v : Math.floor(v);
  };
  const agents = pick("agents");
  const concurrency = Math.min(pick("concurrency"), agents);
  const minutes = pick("minutes");
  return { agents, concurrency, minutes, warnings };
}

/**
 * Classe une requête du navigateur : { allow: true } ou { allow: false, rule }.
 * ctx = { appHosts, supabaseHost, assetHosts, supabaseReadPaths, blockedAppPaths, forbidden(host) }
 */
export function classifyRequest({ method, url, headers = {} }, ctx) {
  const m = String(method || "GET").toUpperCase();
  let u;
  try {
    u = new URL(url);
  } catch {
    return { allow: false, rule: "url-invalide" };
  }
  if (u.protocol === "data:" || u.protocol === "blob:") return { allow: true };
  if (u.protocol !== "http:" && u.protocol !== "https:" && u.protocol !== "ws:" && u.protocol !== "wss:") {
    return { allow: false, rule: "schema-interdit" };
  }
  const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  if (h["next-action"]) return { allow: false, rule: "server-action" };
  const host = u.hostname.toLowerCase();
  if (ctx.forbidden?.(host)) return { allow: false, rule: "hote-production" };
  const isSupabase = !!ctx.supabaseHost && host === ctx.supabaseHost;
  if (m !== "GET" && m !== "HEAD") return { allow: false, rule: isSupabase ? "supabase-ecriture" : "methode-ecriture" };
  if ((ctx.appHosts ?? []).includes(host)) {
    const path = u.pathname;
    const base = (p) => p.replace(/\/+$/, "");
    if ((ctx.blockedAppPaths ?? []).some((p) => path === base(p) || path.startsWith(`${base(p)}/`))) {
      return { allow: false, rule: "chemin-interdit" };
    }
    return { allow: true };
  }
  if (isSupabase) {
    if ((ctx.supabaseReadPaths ?? []).some((p) => u.pathname.startsWith(p))) return { allow: true };
    return { allow: false, rule: "supabase-hors-lecture" };
  }
  if ((ctx.assetHosts ?? []).includes(host)) return { allow: true };
  return { allow: false, rule: "hote-hors-liste" };
}

/** Une navigation d'agent (clic sur lien, goto) : même origine que la cible, chemin non interdit. */
export function isAllowedNavigation(href, targetOrigin, ctx) {
  let u;
  try {
    u = new URL(href, targetOrigin);
  } catch {
    return false;
  }
  if (u.origin !== new URL(targetOrigin).origin) return false;
  return classifyRequest({ method: "GET", url: u.href }, ctx).allow;
}

export function buildRequestContext(targets, env) {
  const forbidden = forbiddenHostsFrom(targets, env);
  return {
    appHosts: targets.appHosts ?? [],
    supabaseHost: env.NEXT_PUBLIC_SUPABASE_URL ? hostOf(env.NEXT_PUBLIC_SUPABASE_URL) : null,
    assetHosts: targets.readOnlyAssetHosts ?? [],
    supabaseReadPaths: targets.supabaseReadPaths ?? [],
    blockedAppPaths: targets.blockedAppPaths ?? [],
    forbidden: (h) => isProductionHost(h, { ...targets, forbiddenHosts: [...forbidden] }, {}),
  };
}

/** Arrêt d'urgence : sonde un fichier STOP. */
export function createStopWatcher(stopFile, { pollMs = 1000, onStop = () => {} } = {}) {
  let stopped = false;
  let reason = null;
  const trigger = (why) => {
    if (stopped) return;
    stopped = true;
    reason = why;
    clearInterval(timer);
    onStop(why);
  };
  const timer = setInterval(() => {
    if (existsSync(stopFile)) trigger("fichier STOP");
  }, pollMs);
  timer.unref?.();
  return {
    get stopped() {
      return stopped;
    },
    get reason() {
      return reason;
    },
    trigger,
    dispose: () => clearInterval(timer),
  };
}

export function assertNoStopFile(stopFile) {
  if (existsSync(stopFile)) {
    throw new SafetyError("stop_present", `Démarrage refusé : le fichier d'arrêt d'urgence existe (${stopFile}). Supprimez-le pour relancer.`);
  }
}

/** Disjoncteur : taux de 5xx au-dessus du seuil sur une fenêtre glissante. */
export function createErrorBreaker({ windowMs = 60000, rate = 0.2, minSamples = 20 } = {}, now = () => Date.now()) {
  const samples = [];
  return {
    record(status) {
      const t = now();
      samples.push([t, status >= 500 ? 1 : 0]);
      while (samples.length && samples[0][0] < t - windowMs) samples.shift();
      return this.tripped();
    },
    tripped() {
      if (samples.length < minSamples) return false;
      const bad = samples.reduce((s, [, b]) => s + b, 0);
      return bad / samples.length > rate;
    },
    stats() {
      const bad = samples.reduce((s, [, b]) => s + b, 0);
      return { samples: samples.length, errors5xx: bad };
    },
  };
}

/** Limiteur de débit global (seau à jetons). */
export function createRateLimiter(rps, now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms))) {
  let tokens = rps;
  let last = now();
  return async function take() {
    for (;;) {
      const t = now();
      tokens = Math.min(rps, tokens + ((t - last) / 1000) * rps);
      last = t;
      if (tokens >= 1) {
        tokens -= 1;
        return;
      }
      await sleep(Math.ceil(((1 - tokens) / rps) * 1000));
    }
  };
}
