"use client";

import { useEffect } from "react";
import { captureInstallPrompt } from "@/components/pwa-install";

/* ── Service worker : enregistrement en production, nettoyage en développement

   POURQUOI IL SE DÉSINSTALLAIT. L'ancien service worker (cache
   « edome-v10 ») mettait les PAGES en cache (/dashboard en « réseau, sinon
   cache »). Après un déploiement, des visiteurs voyaient encore l'ancienne
   page servie par le cache. Il avait donc été remplacé par un interrupteur
   d'arrêt (désinscription + vidage des caches + un rechargement).

   AUJOURD'HUI. public/sw.js ne met JAMAIS de page en cache : seulement les
   fichiers statiques versionnés de /_next/static (leur nom change à chaque
   version) et la page hors ligne. Il est donc réenregistré, en PRODUCTION
   seulement.

   EN DÉVELOPPEMENT, le garde-fou reste : tout service worker trouvé est
   désinscrit et les caches vidés (un service worker gênerait le
   rechargement à chaud et servirait d'anciens fichiers). Un seul
   rechargement par session, pour ne jamais boucler.

   MISE À JOUR. Le navigateur revérifie sw.js à chaque chargement (servi
   sans cache, voir next.config.ts). Une nouvelle version attend ; on lui
   demande de prendre la main (SKIP_WAITING) : sans pages en cache, la
   bascule est sans risque et ne recharge rien. */

const RELOAD_FLAG = "edome-sw-killswitch-reloaded";

export function PWARegister() {
  useEffect(() => captureInstallPrompt(), []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      let didCleanup = false;
      Promise.all([
        navigator.serviceWorker.getRegistrations().then((registrations) =>
          Promise.all(
            registrations.map((r) => {
              didCleanup = true;
              return r.unregister();
            }),
          ),
        ),
        "caches" in window
          ? caches.keys().then((names) => {
              if (names.length > 0) didCleanup = true;
              return Promise.all(names.map((name) => caches.delete(name)));
            })
          : Promise.resolve([]),
      ])
        .then(() => {
          if (didCleanup && !sessionStorage.getItem(RELOAD_FLAG)) {
            sessionStorage.setItem(RELOAD_FLAG, "1");
            window.location.reload();
          }
        })
        .catch(() => {});
      return;
    }

    const activate = (worker: ServiceWorker | null) => worker?.postMessage({ type: "SKIP_WAITING" });
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        if (reg.waiting) activate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const next = reg.installing;
          next?.addEventListener("statechange", () => {
            /* « installed » avec une version déjà en place : c'est une mise à jour. */
            if (next.state === "installed" && navigator.serviceWorker.controller) activate(next);
          });
        });
      })
      .catch(() => {
        /* Enregistrement impossible (navigation privée, HTTP…) : le site
           fonctionne normalement, simplement sans page hors ligne. */
      });
  }, []);

  return null;
}
