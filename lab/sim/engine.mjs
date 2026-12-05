// Niveau 0 — moteur de simulation à pas de temps, sans navigateur ni LLM
// (docs/LABO-IA.md §2 « Niveau 0 », §4.3 ; boucle inspirée d'OASIS : activation par pas).
//
// 1 pas = 1 heure simulée. Chaque agent est un persona du générateur commun
// (lab/personas/generate.mjs, même graine) ; il est « activé » aux heures où il ouvre
// une session. Pendant une session, il parcourt le graphe d'états de sim/model/site.mjs :
//   - transitions entre pages étalonnées par rôle sur le niveau 1 (calibration.json),
//     lissées vers la moyenne tous rôles puis vers les liens déclarés du graphe ;
//   - patience, frustration, boucle, absence de progrès et récupération : les MÊMES
//     fonctions que le niveau 1 (lab/policies/decide.mjs, lab/policies/goals.mjs) ;
//   - murs d'inscription (page /auth/* ou boîte d'inscription intégrée sur place :
//     publier, recommander, alerte, favori ; sim/model/site.mjs : wallKind), confirmation d'e-mail, marché vide, fonctions soumises aux
//     migrations : paramètres du scénario ; probabilités humaines : hypothèses
//     documentées (sim/model/assumptions.mjs).
// Effets de réseau : partages des apporteurs → visiteurs recommandés ; annonces → arrivées
// directes sur une fiche ; nouvelles annonces → alertes « Prévenez-moi » → retours.
//
// Déterministe : aucune horloge réelle, aucun Math.random ; même graine + mêmes
// paramètres = même résultat (empreinte `fingerprint`).
import { createRng, hash32, hashJson } from "../core/rng.mjs";
import { generatePopulation, makePersona } from "../personas/generate.mjs";
import { CANTONS } from "../personas/data-ch.mjs";
import { initState, addFrustration, spendPatience, shouldAbandon, readOnlyOutcome } from "../policies/decide.mjs";
import { goalSuccess, progression, pendingTargets } from "../policies/goals.mjs";
import { PAGES, FEATURES, FEATURES_BY_PAGE, CONTEXTS_BY_EVENT, contextApplies, featureAvailable, wallIntent, wallKind, PUBLISHERS, entryWeights, discoveryReached, isAuthPage } from "./model/site.mjs";

export const STAGES = ["arrivee", "decouverte", "intention", "inscription", "action_cle", "succes"];
export const STAGE_LABELS = {
  arrivee: "Arrivée",
  decouverte: "Découverte",
  intention: "Intention",
  inscription: "Inscription (ou non requise)",
  action_cle: "Action clé",
  succes: "Succès",
};
const S_ARR = 0, S_DEC = 1, S_INT = 2, S_INS = 3, S_ACT = 4, S_SUC = 5;
const BUYERS = new Set(["acheteur", "locataire"]);
const SIM_EPOCH = Date.parse("2026-12-05T00:00:00.000Z");
/** Profil horaire des découvertes du premier jour (HYPOTHÈSE : soirée plus chargée). */
const HOURLY = [0.2, 0.1, 0.05, 0.05, 0.05, 0.1, 0.4, 0.9, 1.2, 1.2, 1.1, 1.1, 1.3, 1.2, 1.0, 1.0, 1.1, 1.3, 1.6, 1.9, 2.0, 1.7, 1.1, 0.5];
/** Échelle des délais de lecture du niveau 1 (lab/config/limits.json : humanDelayScale). */
const L1_DELAY_SCALE = 0.3;
const DEFAULT_DWELL_MS = 3000;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const txOf = (role) => (role === "acheteur" ? "vente" : role === "locataire" ? "location" : null);

function poisson(rng, lambda) {
  if (lambda <= 0) return 0;
  if (lambda > 30) return Math.max(0, Math.round(rng.normal(lambda, Math.sqrt(lambda))));
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng.next();
  } while (p > L);
  return k - 1;
}
const geometricHours = (rng, mean) => 1 + Math.floor(-Math.log(Math.max(rng.next(), 1e-12)) * Math.max(0.01, mean));

/**
 * Tables de transition par rôle. P(tous rôles) ∝ comptes + β·uniforme(liens déclarés) ;
 * P(rôle) ∝ comptes du rôle + α·P(tous rôles). Renvoie { role: { page: [[dest, p], …] } }.
 */
export function buildTransitions(calibration, params, roles) {
  const alpha = params.lissageRole;
  const beta = params.lissageGraphe;
  const counts = calibration?.transitions ?? { global: {}, byRole: {} };
  const from = new Set([...Object.keys(PAGES), ...Object.keys(counts.global ?? {})]);
  const glob = {};
  for (const f of from) {
    const c = counts.global?.[f] ?? {};
    const links = PAGES[f]?.links ?? [];
    const n = Object.values(c).reduce((s, x) => s + x, 0);
    const denom = n + (links.length ? beta : 0);
    if (!denom) continue;
    const probs = {};
    for (const d of new Set([...Object.keys(c), ...links])) probs[d] = ((c[d] ?? 0) + (links.includes(d) ? beta / links.length : 0)) / denom;
    glob[f] = probs;
  }
  const out = { _global: {} };
  for (const f of Object.keys(glob)) out._global[f] = Object.entries(glob[f]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (const role of roles) {
    out[role] = {};
    const rc = counts.byRole?.[role] ?? {};
    for (const f of Object.keys(glob)) {
      const c = rc[f] ?? {};
      const n = Object.values(c).reduce((s, x) => s + x, 0);
      const probs = {};
      for (const d of new Set([...Object.keys(glob[f]), ...Object.keys(c)])) probs[d] = ((c[d] ?? 0) + alpha * (glob[f][d] ?? 0)) / (n + alpha);
      out[role][f] = Object.entries(probs).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    }
  }
  return out;
}

/** Simule un scénario. scenario = { id, params } (paramètres déjà résolus). */
export function simulate(scenario, { agents = 10000, seed = 42, calibration = null, limits = {}, journal = null, journalClock = null, records = false } = {}) {
  const P = scenario.params;
  const simLimits = limits.sim ?? {};
  const maxAgents = simLimits.agents?.max ?? 100000;
  const maxDays = simLimits.jours?.max ?? 30;
  const maxSessions = simLimits.maxSessionsParAgent ?? 6;
  const maxSteps = limits.maxStepsPerSession ?? 40;
  if (!Number.isInteger(agents) || agents < 1) throw new Error("agents doit être un entier ≥ 1");
  if (agents > maxAgents) throw new Error(`agents (${agents}) dépasse le plafond ${maxAgents}`);
  const days = Math.min(maxDays, Math.max(1, Math.round(P.jours)));
  const H = days * 24;
  const maxReferred = Math.floor((simLimits.recommandesParAgentMax ?? 3) * agents);
  const mimic = !!P.mimiqueNiveau1;
  const canSignup = !!P.inscriptionPossible && !mimic;
  const network = !!P.reseau && !mimic;
  const returns = !!P.retours && !mimic;
  const M = P.migrations ?? {};
  const pageStats = calibration?.pages ?? {};
  const authFrustrationRate = calibration?.authFrustrationRate ?? 0.9;
  const contactFill = calibration?.contactFillRate ?? {};
  // Part des vendeurs et bailleurs du niveau 1 arrivés sur /publier qui atteignent la
  // boîte d'inscription au clic sur « Publier le bien » (mesurée dès qu'une campagne
  // le permet : calibration.json, publishWallRate). Sans mesure : 1, la page n'ayant
  // pas d'autre but pour eux (HYPOTHÈSE, dite dans le rapport d'étalonnage).
  const publishWall = calibration?.publishWallRate ?? {};
  // Orientation vers l'objectif : même forme que la pertinence du niveau 1
  // (lab/policies/decide.mjs : +2 vers une cible en attente, −0,8 vers une page vue),
  // appliquée en facteur exp(κ·bonus) aux transitions mesurées. κ est ajusté sur le
  // niveau 1 par le mode calibrate (calibration.json : kappa) ; 1 sans étalonnage.
  const kappa = calibration?.kappa ?? 1;

  const pop = generatePopulation({ seed, count: agents, campaign: `sim-${scenario.id}` });
  const roles = [...new Set(pop.personas.map((p) => p.role))].sort();
  const T = buildTransitions(calibration, P, ["acheteur", "locataire", "vendeur", "bailleur", "apporteur", "curieux"]);

  /* ── État global ────────────────────────────────────────────────────── */
  const supplyRng = createRng(hash32(`${seed}:offre`));
  const netRng = createRng(hash32(`${seed}:reseau`));
  const alertRng = createRng(hash32(`${seed}:alertes`));
  const queue = Array.from({ length: H + 1 }, () => []);
  const agentsList = [];
  const listings = [];
  const live = new Map(); // "canton|tx" → [listing]
  const alerts = new Map(); // "canton|tx" → [{agent, t}]
  const emailsPerHour = new Map();
  const K = {
    sessions: 0, sessionsEnded: 0, steps: 0, leads: 0, leadsBy: { organique: 0, apporteur: 0, alerte: 0, annonce: 0 },
    signupsDecided: 0, signupDialogs: 0, signupsFormOk: 0, signupsConfirmed: 0, members: 0, confirmationsPending: 0, emailsCapped: 0,
    links: 0, sharers: 0, shares: 0, referredClicks: 0, referredSpawned: 0, referredDropped: 0,
    alerts: 0, alertsOnEmpty: 0, alertNotifications: 0, favorites: 0, publications: 0, publicationFailures: 0,
    emptySearches: 0, searches: 0, noFitSearches: 0, replies: 0, intentions: {}, intentionsAccepted: {}, intentionsRefused: {},
    maxSessionsSeen: 0, maxStepsSeen: 0, durationsMs: [],
  };
  const pageVisits = {};
  const pageAgents = {};
  const featureSeen = {};
  const featureUsed = {};
  const demand = {};
  const daily = Array.from({ length: days }, () => ({ arrivals: 0, sessions: 0, leads: 0, leadsApporteur: 0, listings: 0, signups: 0 }));
  const sessionRecords = [];
  const clockAt = (t, minute = 0) => new Date(SIM_EPOCH + t * 3600000 + minute * 60000);
  let journalT = 0;
  let journalMin = 0;
  const jw = journal
    ? (agent, sid, type, page, data) => {
        if (journalClock) journalClock.now = clockAt(journalT, journalMin);
        journal.write(agent, sid, type, page, data);
      }
    : null;

  const liveCount = () => listings.length;
  const keyOf = (canton, tx) => `${canton}|${tx}`;
  const fits = (agent, listing) => hash32(`${agent.persona.seed}:${listing.id}`) / 4294967296 < P.tauxAdequation;

  function publishListing(canton, tx, t, owner, origin) {
    const l = { id: `b-${listings.length}`, canton, tx, t, owner: owner ? owner.idx : null, origin, leads: 0, leadsApporteur: 0 };
    listings.push(l);
    const k = keyOf(canton, tx);
    if (!live.has(k)) live.set(k, []);
    live.get(k).push(l);
    if (t < H) daily[Math.floor(t / 24)].listings++;
    // Alertes « Prévenez-moi » : un nouveau bien adéquat déclenche l'e-mail d'alerte.
    const list = alerts.get(k);
    if (list && M["015"] && returns) {
      for (const a of list) {
        const ag = agentsList[a.agent];
        if (!fits(ag, l)) continue;
        K.alertNotifications++;
        if (alertRng.next() < P.probaOuvertureAlerte) schedule(ag, t + alertRng.int(1, 12), { kind: "alerte", entry: "/explorer/[id]", listing: l, match: true });
      }
    }
    return l;
  }

  function schedule(agent, t, ctx) {
    if (t > H) return false;
    if (agent.scheduled + agent.sessions >= maxSessions) return false;
    agent.scheduled++;
    queue[t].push([agent.idx, ctx]);
    return true;
  }

  function newAgent(persona, kind, extra = {}) {
    const a = {
      idx: agentsList.length, persona, kind, role: persona.role, rng: createRng(persona.seed).fork("sim"),
      // Flux à part pour la découverte contextuelle : le reste de la simulation n'en dépend pas.
      ctxRng: createRng(persona.seed).fork("contexte"),
      stage: S_ARR, arrived: false, sessions: 0, scheduled: 0, member: false, signedUp: false, pendingConfirm: false,
      visited: new Set(), features: new Set(), refused: new Set(), blocker: null, lastEnd: null, lastEndPage: null,
      lead: false, replied: false, ownListings: [], linkListing: null, shared: false, leadsViaLink: 0, alerts: 0, favorites: 0,
      searchCanton: persona.canton, tx: txOf(persona.role), ...extra,
    };
    if (a.kind === "organique" && a.rng.next() < P.rechercheHorsCanton) a.searchCanton = a.rng.weighted(CANTONS.map((c) => [c.code, c.weight]));
    agentsList.push(a);
    return a;
  }

  const setStage = (a, s) => {
    if (s > a.stage) a.stage = s;
  };
  const friction = (a, reason, page) => {
    a.blocker = { reason, page, stage: a.stage };
  };
  const countIntent = (o, k) => {
    o[k] = (o[k] ?? 0) + 1;
  };

  /* ── Population de départ ───────────────────────────────────────────── */
  for (const p of pop.personas) {
    const a = newAgent(p, "organique");
    const hour = a.rng.weighted(HOURLY.map((w, h) => [h, w]));
    schedule(a, hour, { kind: "decouverte" });
  }
  for (const [canton, byTx] of Object.entries(P.annonces ?? {})) {
    for (const [tx, n] of Object.entries(byTx)) for (let i = 0; i < n; i++) publishListing(canton, tx, 0, null, "depart");
  }
  // Annonces exogènes : réparties sur l'horizon (heures tirées), cantons selon le paramètre.
  if (!mimic && P.nouvellesAnnoncesParJour > 0) {
    const regions = P.regionsNouvellesAnnonces === "toutes" ? CANTONS.map((c) => [c.code, c.weight]) : P.regionsNouvellesAnnonces.map((c) => [c, 1]);
    for (let d = 0; d < days; d++) {
      const n = poisson(supplyRng, P.nouvellesAnnoncesParJour);
      for (let i = 0; i < n; i++) queue[d * 24 + supplyRng.int(0, 23)].push([-1, { kind: "offre", canton: supplyRng.weighted(regions), tx: supplyRng.chance(0.5) ? "vente" : "location" }]);
    }
  }
  // Ambassadeurs : comptes existants, lien pris le premier jour, partages étalés.
  const ambassadors = [];
  if (!mimic && P.ambassadeurs > 0) {
    for (let i = 0; i < P.ambassadeurs; i++) {
      const a = newAgent(makePersona(agents + i, "apporteur", null, `${seed}:ambassadeurs`, `sim-${scenario.id}`), "ambassadeur", { member: true, signedUp: true });
      a.stage = S_INS;
      ambassadors.push(a);
      queue[Math.min(H, 1 + (i % 12))].push([-2, { kind: "ambassadeur", agent: a.idx }]);
    }
  }

  /* ── Réseau : partages et visiteurs recommandés ─────────────────────── */
  function scheduleShares(a, t, mean) {
    if (!network || !a.linkListing) return;
    const n = poisson(netRng, mean);
    if (n > 0) {
      a.shared = true;
      K.sharers++;
    }
    for (let i = 0; i < n; i++) {
      K.shares++;
      const ts = t + netRng.int(1, Math.min(72, Math.max(1, H - t)));
      const clicks = poisson(netRng, P.porteeParPartage * P.tauxClic);
      for (let c = 0; c < clicks; c++) {
        K.referredClicks++;
        const arrive = Math.min(H, ts + geometricHours(netRng, 6) - 1);
        if (arrive >= H) continue;
        if (K.referredSpawned >= maxReferred) {
          K.referredDropped++;
          continue;
        }
        const l = listings[a.linkListing];
        const role = l.tx === "vente" ? "acheteur" : "locataire";
        const persona = makePersona(agents + 1000000 + K.referredSpawned, role, null, `${seed}:recommandes`, `sim-${scenario.id}`);
        K.referredSpawned++;
        const r = newAgent(persona, "recommande", { searchCanton: l.canton, referrer: a.idx });
        schedule(r, arrive, { kind: "recommandation", entry: "/explorer/[id]", listing: l, ref: a.idx, match: netRng.next() < P.pertinenceRecommandation });
      }
    }
  }

  /* ── Session d'un agent ─────────────────────────────────────────────── */
  function runSession(a, t, ctx) {
    const persona = a.persona;
    const rng = a.rng;
    const role = a.role;
    const sid = `s-${a.idx}-${a.sessions + 1}`;
    a.sessions++;
    a.scheduled--;
    K.sessions++;
    K.maxSessionsSeen = Math.max(K.maxSessionsSeen, a.sessions);
    if (t < H) daily[Math.floor(t / 24)].sessions++;
    if (!a.arrived) {
      a.arrived = true;
      if (a.kind === "organique" && t < H) daily[Math.floor(t / 24)].arrivals++;
    }
    const st = initState(persona);
    // Plafond dur du nombre de pas par session (lab/config/limits.json : maxStepsPerSession).
    const spend = (k) => {
      for (let i = 0; i < k && st.steps < maxSteps; i++) spendPatience(st, persona);
    };
    const goals = persona.goals;
    const arrivals = [];
    let arrivedFlag = false;
    let pendingExtra = 0;
    let end = null;
    let ficheListing = null;
    let ficheMatch = false;
    let searchFit = null; // annonce adéquate trouvée par la recherche de cette session
    let searchDone = false;
    let dwellMs = 0;
    let page = ctx.entry;
    if (jw) {
      journalT = t;
      journalMin = 0;
      jw(persona.id, sid, "session_start", page, { kind: a.kind, role, ctx: ctx.kind, member: a.member });
    }

    let ctxListingUsed = false;
    const visitListing = () => {
      if (ctx.listing && !ctxListingUsed) {
        ctxListingUsed = true;
        ficheListing = ctx.listing;
        ficheMatch = !!ctx.match;
        return;
      }
      if (searchFit) {
        ficheListing = searchFit;
        ficheMatch = true;
        return;
      }
      ficheListing = listings.length ? listings[rng.int(0, listings.length - 1)] : null;
      ficheMatch = !!ficheListing && BUYERS.has(role) && ficheListing.tx === a.tx && ficheListing.canton === a.searchCanton && fits(a, ficheListing);
    };

    const discover = (pg, emptySearch) => {
      const ids = FEATURES_BY_PAGE[pg];
      if (!ids) return;
      for (const id of ids) {
        if (a.features.has(id)) continue;
        const f = FEATURES[id];
        if (!featureAvailable(id, M)) continue;
        if (f.onlyEmpty && !emptySearch) continue;
        if (id === "alerte" && emptySearch) continue;
        if (f.account && f.page.startsWith("/") && PAGES[f.page]?.access === "member" && !a.member) continue;
        if (rng.next() < clamp01(f.visibility * (0.6 + 0.8 * persona.curiosite))) {
          a.features.add(id);
          featureSeen[id] = (featureSeen[id] ?? 0) + 1;
        }
      }
    };
    /** Découverte contextuelle (sim/model/site.mjs : CONTEXTS). info.tx : type du bien. */
    const discoverContext = (event, info = {}) => {
      for (const c of CONTEXTS_BY_EVENT[event] ?? []) {
        if (a.features.has(c.feature) || !featureAvailable(c.feature, M)) continue;
        if (!contextApplies(c, { member: a.member, tx: info.tx, replied: a.replied })) continue;
        if (a.ctxRng.next() < clamp01(c.visibility * (0.6 + 0.8 * persona.curiosite))) {
          a.features.add(c.feature);
          featureSeen[c.feature] = (featureSeen[c.feature] ?? 0) + 1;
        }
      }
    };
    const used = (id) => {
      featureUsed[id] = (featureUsed[id] ?? 0) + 1;
      if (!a.features.has(id)) {
        a.features.add(id);
        featureSeen[id] = (featureSeen[id] ?? 0) + 1;
      }
    };

    const progressNow = () => progression(goals, st) + (mimic ? 0 : a.stage * 0.1);
    const updateProgress = () => {
      const p = progressNow();
      if (p > st.lastProgress + 1e-9) {
        st.lastProgress = p;
        st.sinceProgress = 0;
      } else st.sinceProgress++;
    };

    const createLead = (listing, via) => {
      K.leads++;
      K.leadsBy[via]++;
      listing.leads++;
      if (via === "apporteur") {
        listing.leadsApporteur++;
        const ref = agentsList[ctx.ref];
        if (ref) ref.leadsViaLink++;
      }
      if (t < H) {
        daily[Math.floor(t / 24)].leads++;
        if (via === "apporteur") daily[Math.floor(t / 24)].leadsApporteur++;
      }
      a.lead = true;
      setStage(a, S_ACT);
      const reply = M["016"] ? P.reponseProprietaire.avecMessagerie : P.reponseProprietaire.sansMessagerie;
      if (rng.next() < reply) {
        a.replied = true;
        K.replies++;
        if (BUYERS.has(role)) setStage(a, S_SUC);
        if (M["016"] && a.member) {
          used("messagerie");
          if (rng.next() < 0.5) used("creneaux_visite");
        }
      } else if (BUYERS.has(role)) friction(a, "pas_de_reponse", "/explorer/[id]");
      discoverContext("demande_envoyee", { tx: listing.tx });
      if (role === "curieux") setStage(a, S_SUC);
      jw?.(persona.id, sid, "goal_progress", "/explorer/[id]", { goal: "lead", via, listing: listing.id, reply: a.replied });
    };

    /** Réalise une intention (compte actif). Renvoie true si la session se termine sur un succès. */
    const performIntent = (intent, { formDone = false } = {}) => {
      countIntent(K.intentionsAccepted, intent);
      if (intent === "publier") {
        st.visited.add("/publier");
        a.visited.add("/publier");
        used("publier");
        // Visiteur : le formulaire est rempli AVANT la boîte d'inscription (formDone).
        let p = formDone ? 1 : P.reussitePublication + 0.3 * persona.aisance;
        if (!formDone && persona.frustrations.includes("formulaire_long")) p *= 0.85;
        if (!formDone) spend(5);
        if (rng.next() < clamp01(p)) {
          const tx = role === "bailleur" ? "location" : role === "vendeur" ? "vente" : rng.chance(0.5) ? "vente" : "location";
          const l = publishListing(persona.canton, tx, t, a, "membre");
          a.ownListings.push(l.id);
          K.publications++;
          setStage(a, S_ACT);
          if (role === "curieux") setStage(a, S_SUC);
          jw?.(persona.id, sid, "goal_progress", "/publier", { goal: "publication", listing: l.id, canton: l.canton, tx });
          return true;
        }
        K.publicationFailures++;
        friction(a, "echec_publication", "/publier");
        return "fin";
      }
      if (intent === "recommander") {
        if (!listings.length) {
          friction(a, "aucune_annonce_a_recommander", "/apporteurs");
          return "fin";
        }
        const l = ficheListing ?? listings[rng.int(0, listings.length - 1)];
        a.linkListing = Number(l.id.slice(2));
        K.links++;
        used("recommander");
        setStage(a, S_ACT);
        if (role === "curieux") setStage(a, S_SUC);
        jw?.(persona.id, sid, "goal_progress", page, { goal: "lien_apporteur", listing: l.id });
        if (rng.next() < P.probaPartage) scheduleShares(a, t, P.partagesParApporteur);
        else friction(a, "lien_non_partage", page);
        return true;
      }
      if (intent === "alerte") {
        if (!M["015"]) return false;
        const k = keyOf(a.searchCanton, a.tx ?? (rng.chance(0.5) ? "vente" : "location"));
        if (!alerts.has(k)) alerts.set(k, []);
        alerts.get(k).push({ agent: a.idx, t });
        a.alerts++;
        K.alerts++;
        const empty = !(live.get(k)?.length);
        if (empty) K.alertsOnEmpty++;
        const d = (demand[k] ??= { canton: k.split("|")[0], tx: k.split("|")[1], alertes: 0, surMarcheVide: 0 });
        d.alertes++;
        if (empty) d.surMarcheVide++;
        used(empty ? "prevenez_moi" : "alerte");
        setStage(a, S_ACT);
        if (role === "curieux") setStage(a, S_SUC);
        if (BUYERS.has(role) && !a.lead) friction(a, "alerte_sans_suite", "/explorer");
        jw?.(persona.id, sid, "goal_progress", "/explorer", { goal: "alerte", canton: k.split("|")[0], tx: k.split("|")[1], marcheVide: empty });
        return true;
      }
      if (intent === "favori") {
        if (!M["015"]) return false;
        a.favorites++;
        K.favorites++;
        used("favori");
        setStage(a, S_ACT);
        if (role === "curieux") setStage(a, S_SUC);
        if (BUYERS.has(role) && !a.lead) friction(a, "favori_sans_contact", "/explorer/[id]");
        return false;
      }
      // membre : ouvre un espace membre, découvre le tableau de bord.
      used("tableau_de_bord");
      a.visited.add("/tableau-de-bord");
      return false;
    };

    /**
     * Mur d'inscription. Renvoie { navigate: page|null, end: résultat|null }.
     * dialog : boîte d'inscription intégrée, sur place (toPage = null) ; elle ne change
     * pas de page, la frustration « inscription forcée » s'applique au même taux
     * mesuré qu'une arrivée sur /auth/*. formDone : formulaire de publication déjà rempli.
     */
    const wall = (fromPage, toPage, intent, { dialog = false, formDone = false } = {}) => {
      countIntent(K.intentions, intent);
      if (intent === "publier") st.flags.publishAttempt = true;
      // Un clic de curiosité vers un espace membre n'est pas une intention métier.
      if (intent !== "membre") setStage(a, S_INT);
      const stay = dialog ? null : toPage;
      if (a.member) {
        const r = performIntent(intent, { formDone });
        if (r === true) return { end: "succes" };
        if (r === "fin") return { end: "echec_action" };
        return { navigate: null };
      }
      if (dialog) {
        K.signupDialogs++;
        st.flags.loginWall = true;
        st.flags.signupDialog = true;
        if (rng.next() < authFrustrationRate) addFrustration(st, persona, "login_wall");
      }
      if (!canSignup) {
        // Lecture seule : au clic sur « Publier le bien », l'intention est atteinte et arrêtée.
        if (dialog && intent === "publier") st.flags.publishBlocked = true;
        return { navigate: stay };
      }
      if (a.refused.has(intent) || a.pendingConfirm) return { navigate: stay };
      const fi = P.forceIntention;
      let force;
      if (intent === "publier") force = fi.publier[role] ?? fi.publier.autres;
      else if (intent === "recommander") force = (fi.recommander[role] ?? fi.recommander.autres) * (0.6 + 0.6 * persona.litteratie);
      else force = fi[intent] ?? fi.membre;
      const p = clamp01(force * (1 - 0.5 * persona.mefiance) * (persona.frustrations.includes("inscription_forcee") ? 0.7 : 1));
      if (rng.next() >= p) {
        a.refused.add(intent);
        countIntent(K.intentionsRefused, intent);
        friction(a, "refus_inscription", toPage ?? fromPage);
        return { navigate: stay };
      }
      // Formulaire d'inscription (page /auth/inscription, ou la boîte : prénom, e-mail, mot de passe).
      K.signupsDecided++;
      if (!dialog) {
        st.visited.add("/auth/inscription");
        a.visited.add("/auth/inscription");
      }
      spend(dialog ? 2 : 3);
      const pForm = clamp01(P.reussiteFormulaireInscription + 0.1 * persona.aisance - (persona.device === "mobile" ? 0.05 : 0));
      if (rng.next() >= pForm) {
        addFrustration(st, persona, "form_long");
        friction(a, "echec_formulaire_inscription", dialog ? fromPage : "/auth/inscription");
        a.refused.add(intent);
        return { navigate: dialog ? null : "/auth/inscription" };
      }
      K.signupsFormOk++;
      a.signedUp = true;
      if (t < H) daily[Math.floor(t / 24)].signups++;
      jw?.(persona.id, sid, "goal_progress", "/auth/inscription", { goal: "inscription", intent, confirmation: P.confirmationEmail });
      if (P.confirmationEmail === "bloquante") {
        if (P.plafondEmailsParHeure != null) {
          const n = emailsPerHour.get(t) ?? 0;
          if (n >= P.plafondEmailsParHeure) {
            K.emailsCapped++;
            friction(a, "email_confirmation_non_envoye", "/auth/inscription");
            a.pendingConfirm = true;
            return { end: "attente_confirmation" };
          }
          emailsPerHour.set(t, n + 1);
        }
        a.pendingConfirm = true;
        friction(a, "confirmation_jamais_faite", "/auth/inscription");
        if (returns && rng.next() < P.probaConfirmation) schedule(a, t + geometricHours(rng, P.delaiConfirmationHeures), { kind: "confirmation", entry: "/bienvenue", intent });
        return { end: "attente_confirmation" };
      }
      a.member = true;
      K.members++;
      setStage(a, S_INS);
      if (rng.next() >= P.repriseSansConfirmation) {
        friction(a, "intention_perdue", "/bienvenue");
        return { end: "sortie" };
      }
      const r = performIntent(intent, { formDone });
      if (r === true) return { end: "succes" };
      if (r === "fin") return { end: "echec_action" };
      return { navigate: null };
    };

    /**
     * /publier, ouvert aux visiteurs : un vendeur ou un bailleur remplit l'annonce
     * (réussite du formulaire, hypothèse), puis clique « Publier le bien » : la boîte
     * d'inscription s'ouvre. Imitation du niveau 1 : la boîte est atteinte au taux
     * mesuré (publishWall), sans remplir le formulaire (lecture seule).
     */
    let publishTried = false;
    const onPublishPage = (pg) => {
      if (publishTried || !PUBLISHERS.has(role)) return null;
      publishTried = true;
      st.flags.publishAttempt = true;
      if (a.member) {
        const r = wall(pg, null, "publier", { dialog: true });
        return r.end ?? null;
      }
      if (mimic) {
        const pw = publishWall[role] ?? publishWall._all ?? 1;
        if (rng.next() >= pw) return null;
        wall(pg, null, "publier", { dialog: true, formDone: true });
        return null;
      }
      used("publier");
      let p = P.reussitePublication + 0.3 * persona.aisance;
      if (persona.frustrations.includes("formulaire_long")) p *= 0.85;
      spend(5);
      if (rng.next() >= clamp01(p)) {
        K.publicationFailures++;
        friction(a, "echec_formulaire_publication", pg);
        return null;
      }
      const r = wall(pg, null, "publier", { dialog: true, formDone: true });
      return r.end ?? null;
    };

    /** Arrivée sur une page : visite, fonctions, incidents, murs, crochets métier. */
    const onArrive = (pg) => {
      arrivedFlag = true;
      st.visited.add(pg);
      a.visited.add(pg);
      pageVisits[pg] = (pageVisits[pg] ?? 0) + 1;
      if (a.kind === "organique") (pageAgents[pg] ??= new Set()).add(a.idx);
      const ps = pageStats[pg];
      dwellMs += (ps?.dwellMs ?? DEFAULT_DWELL_MS) / L1_DELAY_SCALE;
      const extra = ps?.extraActions ?? 0.3;
      pendingExtra = Math.floor(extra) + (rng.next() < extra - Math.floor(extra) ? 1 : 0);
      if (ps?.missingRate && rng.next() < ps.missingRate) addFrustration(st, persona, "element_missing");
      if (isAuthPage(pg) && rng.next() < authFrustrationRate) {
        st.flags.loginWall = true;
        addFrustration(st, persona, "login_wall");
      }
      if (discoveryReached(role, a.visited)) setStage(a, S_DEC);
      let emptySearch = false;
      if (pg === "/explorer" && !mimic && BUYERS.has(role) && !searchDone) {
        searchDone = true;
        K.searches++;
        const list = live.get(keyOf(a.searchCanton, a.tx)) ?? [];
        const fitting = list.filter((l) => fits(a, l));
        if (!list.length) {
          emptySearch = true;
          K.emptySearches++;
        } else if (!fitting.length) K.noFitSearches++;
        searchFit = fitting.length ? fitting[rng.int(0, fitting.length - 1)] : null;
        discover(pg, emptySearch);
        if (emptySearch) {
          if (featureAvailable("prevenez_moi", M) && a.features.has("prevenez_moi") && rng.next() < P.probaPrevenezMoi) {
            const r = wall(pg, null, "alerte", { dialog: true });
            if (r.end) return r.end;
            if (r.navigate) return { goto: r.navigate };
          } else {
            st.frustration = Math.round((st.frustration + P.frustrationRechercheVide * (persona.aisance < 0.3 ? 1.3 : 1)) * 100) / 100;
            friction(a, "recherche_vide", pg);
          }
        } else if (!searchFit) friction(a, "aucun_bien_adequat", pg);
        else if (featureAvailable("alerte", M) && a.features.has("alerte") && rng.next() < P.probaAlerteAvecResultats) {
          const r = wall(pg, null, "alerte", { dialog: true });
          if (r.end) return r.end;
          if (r.navigate) return { goto: r.navigate };
        }
        return null;
      }
      discover(pg, false);
      if (pg === "/" && a.member) discoverContext("accueil_membre");
      if (pg === "/publier") return onPublishPage(pg);
      if (pg === "/explorer/[id]") {
        visitListing();
        if (ficheListing) discoverContext("fiche", { tx: ficheListing.tx });
        if (mimic) {
          if (rng.next() < (contactFill[role] ?? 0)) {
            st.flags.contactFilled = true;
            setStage(a, S_INT);
          }
          return null;
        }
        if (!ficheListing) return null;
        // Hors acheteurs et locataires, seul un bien jugé adéquat peut déclencher un contact (taux « autres »).
        const pc = ficheMatch ? P.probaContactAdequat[role] ?? P.probaContactAdequat.autres : BUYERS.has(role) ? P.probaContactInadequat : 0;
        if (!a.lead && rng.next() < pc) {
          countIntent(K.intentions, "contact");
          countIntent(K.intentionsAccepted, "contact");
          setStage(a, S_INS);
          st.flags.contactFilled = true;
          used("contact");
          if (rng.next() < 0.3) used("demande_visite");
          spend(2);
          const via = ctx.kind === "recommandation" ? "apporteur" : ctx.kind === "alerte" ? "alerte" : ctx.kind === "annonce" ? "annonce" : "organique";
          createLead(ficheListing, via);
          return "succes";
        }
        if (ficheMatch && featureAvailable("favori", M) && a.features.has("favori") && rng.next() < P.probaFavori) {
          const r = wall(pg, null, "favori", { dialog: true });
          if (r.end) return r.end;
          if (r.navigate) return { goto: r.navigate };
        }
        if (ficheMatch && !a.lead) friction(a, "bien_vu_sans_contact", pg);
      }
      return null;
    };

    const sampleNext = (pg) => {
      const table = T[role]?.[pg] ?? T._global[pg] ?? [["/", 1]];
      const noFit = !mimic && BUYERS.has(role) && searchDone && !searchFit;
      if (!mimic && rng.next() < P.explorationLibre * persona.curiosite) {
        const links = (PAGES[pg]?.links ?? []).filter((d) => d !== "/explorer/[id]" || listings.length);
        if (links.length) return links[rng.int(0, links.length - 1)];
      }
      let total = 0;
      const pending = kappa ? pendingTargets(goals, st) : null;
      const w = table.map(([d, p]) => {
        let x = p;
        if (kappa) {
          const bonus = (pending.has(d) ? 2 : 0) - (st.visited.has(d) ? 0.8 : 0);
          if (bonus) x *= Math.exp(kappa * bonus);
        }
        if (d === "/explorer/[id]" && !listings.length) x = 0;
        else if (d === "/explorer/[id]" && noFit) x *= P.ouvertureFicheInadequate;
        if (PAGES[d]?.access === "member") x = 0;
        total += x;
        return [d, x];
      });
      if (total <= 0) return "/";
      let r = rng.next() * total;
      for (const [d, x] of w) {
        r -= x;
        if (r < 0) return d;
      }
      return w[w.length - 1][0];
    };

    /* Déroulé (même ordre que lab/runner/browser-agent.mjs). */
    spend(1);
    if (ctx.kind === "confirmation") {
      a.pendingConfirm = false;
      a.member = true;
      K.members++;
      K.signupsConfirmed++;
      setStage(a, S_INS);
      st.visited.add("/bienvenue");
      a.visited.add("/bienvenue");
      if (rng.next() < P.repriseApresConfirmation) {
        const r = performIntent(ctx.intent);
        end = r === true ? "succes" : r === "fin" ? "echec_action" : null;
        if (!end) page = "/";
      } else {
        friction(a, "intention_perdue_apres_confirmation", "/bienvenue");
        end = "sortie";
      }
    }
    if (!end) {
      const r = onArrive(page);
      if (typeof r === "string") end = r;
      else if (r?.goto) {
        page = r.goto;
        spend(1);
        const r2 = onArrive(page);
        if (typeof r2 === "string") end = r2;
      }
      updateProgress();
    }
    while (!end) {
      if (st.steps >= maxSteps) {
        end = "pas_max";
        break;
      }
      let loopCount = 0;
      if (arrivedFlag) {
        arrivedFlag = false;
        arrivals.push(page);
        if (arrivals.length > 6) arrivals.shift();
        loopCount = arrivals.filter((x) => x === page).length;
      }
      if (mimic && goals.every((g) => goalSuccess(g, st))) {
        end = "success";
        break;
      }
      if (!mimic && progression(goals, st) >= 1 && rng.next() < P.sortieApresDecouverte) {
        end = "sortie_informee";
        break;
      }
      const why = shouldAbandon(st, { loopCount });
      if (why) {
        if ((why === "sans_progres" || why === "boucle") && !st.recovered && persona.aisance >= 0.6) {
          st.recovered = true;
          st.sinceProgress = 0;
          arrivals.length = 0;
          page = rng.chance(0.5) ? "/aide" : "/";
          spend(1);
          const r = onArrive(page);
          if (typeof r === "string") end = r;
          else if (r?.goto) {
            page = r.goto;
            onArrive(page);
          }
          continue;
        }
        // Lecture seule : un vendeur arrêté à la boîte d'inscription n'abandonne pas.
        end = readOnlyOutcome(st, why) ? "bloque" : `abandon:${why}`;
        break;
      }
      if (pendingExtra > 0) {
        pendingExtra--;
        spend(1);
        updateProgress();
        continue;
      }
      let next = sampleNext(page);
      if (isAuthPage(next) && !isAuthPage(page)) {
        const intent = wallIntent(page, role, M);
        const kind = wallKind(page, intent);
        if (kind === "formulaire") next = "/publier"; // le CTA « Publier » ouvre le formulaire, sans compte
        else {
          const r = wall(page, kind === "dialogue" ? null : next, intent, { dialog: kind === "dialogue" });
          if (r.end) {
            end = r.end;
            break;
          }
          if (!r.navigate) {
            spend(1);
            updateProgress();
            continue;
          }
          next = r.navigate;
        }
      }
      spend(1);
      page = next;
      const r = onArrive(page);
      updateProgress();
      if (typeof r === "string") end = r;
      else if (r?.goto) {
        page = r.goto;
        onArrive(page);
      }
    }

    /* Fin de session. */
    K.sessionsEnded++;
    K.steps += st.steps;
    K.maxStepsSeen = Math.max(K.maxStepsSeen, st.steps);
    if (K.durationsMs.length < 50000) K.durationsMs.push(dwellMs);
    a.lastEnd = end;
    a.lastEndPage = page;
    if (records) {
      const result = end === "success" ? "success" : end.startsWith("abandon:") ? "abandon" : end === "pas_max" ? "timeout" : end === "bloque" ? "blocked" : end;
      sessionRecords.push({
        role, kind: a.kind, result, reason: end.startsWith("abandon:") ? end.slice(8) : end === "pas_max" ? "pas_max" : end === "bloque" ? "inscription_au_publier" : null, endPage: page, steps: st.steps,
        pagesCount: st.visited.size, discovered: discoveryReached(role, st.visited), intention: !!(st.flags.contactFilled || st.flags.publishAttempt || st.flags.loginWall), wall: !!st.flags.loginWall,
      });
    }
    if (jw) {
      journalMin = Math.min(59, Math.round(dwellMs / 60000));
      jw(persona.id, sid, "session_end", page, { result: end, steps: st.steps, pages: [...st.visited], stage: STAGES[a.stage], frustration: st.frustration, durationMs: Math.round(dwellMs) });
    }
    // Retours (hors étalonnage) : habitude, ou rare retour après frustration.
    if (returns && !a.pendingConfirm && a.kind !== "ambassadeur") {
      const frustrated = end === "abandon:frustration";
      const p = frustrated ? P.retourApresFrustration : persona.habitudes.includes("revient_souvent") ? P.retourHabitude.revient_souvent : P.retourHabitude.autres;
      if (rng.next() < p) schedule(a, t + rng.int(12, 72), { kind: "habitude", entry: "/" });
    }
  }

  /* ── Boucle principale : 1 pas = 1 heure ────────────────────────────── */
  for (let t = 0; t <= H; t++) {
    const bucket = queue[t];
    for (let i = 0; i < bucket.length; i++) {
      const [idx, ctx] = bucket[i];
      if (idx === -1) {
        publishListing(ctx.canton, ctx.tx, t, null, "exogene");
        continue;
      }
      if (idx === -2) {
        const amb = agentsList[ctx.agent];
        if (!listings.length) {
          if (t + 24 <= H) queue[t + 24].push([-2, ctx]);
          continue;
        }
        amb.linkListing = netRng.int(0, listings.length - 1);
        K.links++;
        amb.stage = S_ACT;
        scheduleShares(amb, t, P.partagesParAmbassadeur);
        continue;
      }
      const a = agentsList[idx];
      let c = ctx;
      if (c.kind === "decouverte") {
        // Attraction des annonces : une part des découvertes arrive directement sur une fiche.
        const n = liveCount();
        if (network && n > 0 && a.rng.next() < P.attractionAnnonce * (1 - Math.exp(-n / 20))) {
          const l = listings[a.rng.int(0, n - 1)];
          c = { kind: "annonce", entry: "/explorer/[id]", listing: l, match: BUYERS.has(a.role) && l.tx === a.tx && l.canton === a.searchCanton && fits(a, l) };
        } else {
          let entry = a.rng.weighted(entryWeights(a.persona));
          c = { kind: "decouverte", entry };
        }
      }
      if (c.entry === "/explorer/[id]" && !listings.length) c = { ...c, entry: "/explorer" };
      runSession(a, t, c);
    }
    bucket.length = 0;
  }

  return summarize();

  /* ── Agrégation ─────────────────────────────────────────────────────── */
  function summarize() {
    const finals = { organique: 0, recommande: 0, ambassadeur: 0 };
    const funnels = {};
    const referredFunnel = STAGES.map(() => 0);
    const drops = new Map();
    let pendingNever = 0;
    for (const a of agentsList) {
      // Succès différés : vendeurs (annonce avec lead) et apporteurs (lead via le lien).
      if ((a.role === "vendeur" || a.role === "bailleur") && a.ownListings.some((id) => listings[Number(id.slice(2))].leads > 0)) setStage(a, S_SUC);
      if (a.role === "apporteur" && a.leadsViaLink > 0) setStage(a, S_SUC);
      if (a.pendingConfirm) pendingNever++;
      finals[a.kind]++;
      if (a.kind === "recommande") {
        for (let s = 0; s <= a.stage; s++) referredFunnel[s]++;
        continue;
      }
      if (a.kind !== "organique") continue;
      const f = (funnels[a.role] ??= { agents: 0, stages: STAGES.map(() => 0), contactSansCompte: 0 });
      f.agents++;
      for (let s = 0; s <= a.stage; s++) f.stages[s]++;
      if (a.lead && !a.signedUp) f.contactSansCompte++;
      if (a.stage < S_SUC) {
        let reason;
        let pg;
        if (a.stage === S_ACT) {
          if (BUYERS.has(a.role)) reason = a.lead ? "pas_de_reponse" : a.alerts ? "alerte_sans_suite" : "favori_sans_contact";
          else if (a.role === "vendeur" || a.role === "bailleur") reason = a.ownListings.length ? "annonce_sans_lead" : a.blocker?.reason ?? "action_sans_suite";
          else if (a.role === "apporteur") reason = a.linkListing === null ? a.blocker?.reason ?? "action_sans_suite" : a.shared ? "partages_sans_lead" : "lien_non_partage";
          else reason = "action_sans_suite";
          pg = a.blocker?.page ?? a.lastEndPage;
        } else if (a.blocker && a.blocker.stage >= a.stage) {
          reason = a.blocker.reason;
          pg = a.blocker.page;
        } else {
          reason = a.lastEnd ?? "jamais_arrive";
          pg = a.lastEndPage;
        }
        const k = `${a.role}|${STAGES[a.stage]}|${reason}|${pg}`;
        drops.set(k, (drops.get(k) ?? 0) + 1);
      }
    }
    const organic = agentsList.filter((a) => a.kind === "organique");
    const withoutSession = agentsList.filter((a) => a.kind !== "ambassadeur" && a.sessions === 0).length;
    const allStages = STAGES.map((_, s) => organic.filter((a) => a.stage >= s).length);
    const dropList = [...drops.entries()].map(([k, n]) => {
      const [role, stage, reason, page] = k.split("|");
      return { role, stage, reason, page, count: n };
    });
    dropList.sort((x, y) => y.count - x.count || (x.role + x.reason < y.role + y.reason ? -1 : 1));
    const dropByReason = {};
    for (const d of dropList) {
      const k = `${d.stage}|${d.reason}`;
      (dropByReason[k] ??= { stage: d.stage, reason: d.reason, count: 0, pages: {}, roles: {} }).count += d.count;
      dropByReason[k].pages[d.page] = (dropByReason[k].pages[d.page] ?? 0) + d.count;
      dropByReason[k].roles[d.role] = (dropByReason[k].roles[d.role] ?? 0) + d.count;
    }
    const features = Object.fromEntries(
      Object.entries(FEATURES).map(([id, f]) => [id, { label: f.label, page: f.page, available: featureAvailable(id, M), seen: featureSeen[id] ?? 0, used: featureUsed[id] ?? 0, src: f.src }]),
    );
    const durations = [...K.durationsMs].sort((x, y) => x - y);
    const amb = ambassadors.map((x) => ({ links: x.linkListing === null ? 0 : 1, shared: x.shared, leads: x.leadsViaLink }));
    const apporteursOrganic = organic.filter((x) => x.role === "apporteur");
    const sellers = organic.filter((x) => x.role === "vendeur" || x.role === "bailleur");
    const result = {
      scenario: scenario.id,
      label: scenario.label ?? scenario.id,
      seed,
      agents,
      days,
      populationFingerprint: pop.fingerprint,
      totals: {
        agents: agentsList.length,
        organic: finals.organique,
        referred: finals.recommande,
        ambassadors: finals.ambassadeur,
        sessions: K.sessions,
        sessionsEnded: K.sessionsEnded,
        steps: K.steps,
        maxSessionsSeen: K.maxSessionsSeen,
        maxStepsSeen: K.maxStepsSeen,
        medianSessionMs: durations.length ? durations[Math.floor(durations.length / 2)] : 0,
      },
      conservation: { spawned: agentsList.length, accounted: finals.organique + finals.recommande + finals.ambassadeur, withoutSession, sessionsStarted: K.sessions, sessionsEnded: K.sessionsEnded },
      caps: { maxSessions, maxSteps, maxReferred, maxAgents, maxDays, referredSpawned: K.referredSpawned, referredDropped: K.referredDropped },
      funnel: { stages: allStages, byRole: funnels, referred: referredFunnel },
      drops: dropList.slice(0, 60),
      dropsByReason: Object.values(dropByReason).sort((x, y) => y.count - x.count),
      kpis: {
        leads: K.leads,
        leadsBy: K.leadsBy,
        leadsViaApporteur: K.leadsBy.apporteur,
        replies: K.replies,
        signupsDecided: K.signupsDecided,
        signupsFormOk: K.signupsFormOk,
        signupsConfirmed: K.signupsConfirmed,
        members: K.members,
        confirmationsNeverDone: pendingNever,
        emailsCapped: K.emailsCapped,
        links: K.links,
        sharers: K.sharers,
        shares: K.shares,
        referredClicks: K.referredClicks,
        referredVisitors: K.referredSpawned,
        alerts: K.alerts,
        alertsOnEmpty: K.alertsOnEmpty,
        alertNotifications: K.alertNotifications,
        favorites: K.favorites,
        publications: K.publications,
        publicationFailures: K.publicationFailures,
        signupDialogs: K.signupDialogs,
        listingsStart: listings.filter((l) => l.origin === "depart").length,
        listingsEnd: listings.length,
        listingsWithLead: listings.filter((l) => l.leads > 0).length,
        searches: K.searches,
        emptySearches: K.emptySearches,
        noFitSearches: K.noFitSearches,
        sellersWithLead: sellers.filter((x) => x.stage === S_SUC).length,
        apporteursWithLink: apporteursOrganic.filter((x) => x.linkListing !== null).length,
        apporteursWithLead: apporteursOrganic.filter((x) => x.leadsViaLink > 0).length,
        intentions: K.intentions,
        intentionsAccepted: K.intentionsAccepted,
        intentionsRefused: K.intentionsRefused,
      },
      ambassadors: { count: amb.length, links: amb.reduce((s, x) => s + x.links, 0), shared: amb.filter((x) => x.shared).length, leads: amb.reduce((s, x) => s + x.leads, 0) },
      demand: Object.values(demand).sort((x, y) => y.alertes - x.alertes),
      features,
      pages: Object.fromEntries(Object.keys({ ...PAGES, ...pageVisits }).sort().map((p) => [p, { visits: pageVisits[p] ?? 0, agents: pageAgents[p]?.size ?? 0 }])),
      daily,
      roles,
    };
    result.fingerprint = hashJson({ ...result, totals: { ...result.totals } });
    if (records) result.records = sessionRecords;
    return result;
  }
}
