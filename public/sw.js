/* ── E-Dome — service worker (site installable, sans notifications) ─────────

   Volontairement minimal. Il fait DEUX choses :
   1. une page hors ligne (/offline.html) quand une NAVIGATION échoue faute
      de réseau ;
   2. un cache des fichiers statiques versionnés de /_next/static (leur nom
      contient une empreinte : un fichier donné ne change jamais).

   Il ne met JAMAIS en cache :
   · les pages HTML (connecté ou non) : toujours le réseau, la page hors
     ligne seulement en cas d'échec. C'est ce qui avait coûté cher à
     l'ancien service worker (« edome-v10 »), qui servait des pages périmées ;
   · les appels /api, les données des pages (requêtes RSC), Supabase et
     tout autre domaine : la requête n'est même pas interceptée.

   Mise à jour : changer VERSION à chaque modification de ce fichier. Le
   navigateur le revérifie à chaque chargement (servi sans cache, voir
   next.config.ts) ; la nouvelle version attend, et la page lui demande de
   prendre la main (message SKIP_WAITING, src/components/pwa-register.tsx).
   À l'activation, les caches d'autres versions et ceux des anciens service
   workers sont supprimés. */

const VERSION = "2026-12-03.1";
const OFFLINE_CACHE = `edome-offline-${VERSION}`;
/* Un seul cache statique, gardé d'une version à l'autre : un onglet resté
   ouvert sur l'ancienne version retrouve ses fichiers. Taille bornée. */
const STATIC_CACHE = "edome-static";
const STATIC_MAX_ENTRIES = 300;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192x192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(OFFLINE_CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([OFFLINE_CACHE, STATIC_CACHE]);
      const names = await caches.keys();
      await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

async function trimStatic() {
  const cache = await caches.open(STATIC_CACHE);
  const keys = await cache.keys();
  /* Les plus anciennes entrées d'abord (ordre d'insertion). */
  for (let i = 0; i < keys.length - STATIC_MAX_ENTRIES; i++) await cache.delete(keys[i]);
}

async function staticFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  /* Seulement une réponse complète et réussie (pas de 206 partiel, pas d'erreur). */
  if (response.ok && response.status === 200 && response.type === "basic") {
    await cache.put(request, response.clone());
    trimStatic();
  }
  return response;
}

async function networkOrOffline(request) {
  try {
    return await fetch(request);
  } catch {
    const offline = await caches.match(OFFLINE_URL);
    return offline || new Response("Hors connexion", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  /* Autre domaine (Supabase, mesure d'audience, images externes) : pas touché. */
  if (url.origin !== self.location.origin) return;
  /* API : jamais interceptée. */
  if (url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(staticFirst(request));
    return;
  }

  /* Navigation (une page) : le réseau, toujours ; la page hors ligne en cas
     d'échec. Rien n'est mis en cache. */
  if (request.mode === "navigate") {
    event.respondWith(networkOrOffline(request));
  }
  /* Tout le reste (données RSC, images, manifeste…) : le navigateur seul. */
});
