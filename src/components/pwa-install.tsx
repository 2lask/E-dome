"use client";

import { useEffect, useState } from "react";
import { Share, SquarePlus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/* ── « Installer l'application » (site installable, sans notifications) ──────

   · Chrome, Edge, Android : le navigateur émet `beforeinstallprompt` quand
     le site est installable. On le garde (PWARegister l'écoute dès le
     chargement de la page, avant que le menu du compte soit ouvert) et le
     bouton déclenche la vraie fenêtre d'installation du navigateur.
   · iPhone et iPad (Safari) : pas d'événement ; une aide explique le geste
     « Partager → Sur l'écran d'accueil ».
   · Application déjà installée (affichage autonome) ou navigateur sans
     installation : le bouton n'apparaît pas. */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const EVENT = "edome:install-available";
let deferred: InstallEvent | null = null;

/** À appeler une fois, au chargement (PWARegister). Renvoie le nettoyage. */
export function captureInstallPrompt(): () => void {
  const onPrompt = (e: Event) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    window.dispatchEvent(new Event(EVENT));
  };
  const onInstalled = () => {
    deferred = null;
    window.dispatchEvent(new Event(EVENT));
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

function isStandalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  /* iPadOS se présente comme un Mac : on le reconnaît à l'écran tactile. */
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export type InstallMode = "prompt" | "ios" | null;

function currentMode(): InstallMode {
  if (typeof window === "undefined" || isStandalone()) return null;
  if (deferred) return "prompt";
  return isIos() ? "ios" : null;
}

/** Le mode d'installation disponible, et l'action à déclencher. */
export function useInstallPrompt(): { mode: InstallMode; install: () => Promise<void> } {
  const [mode, setMode] = useState<InstallMode>(null);
  useEffect(() => {
    const update = () => setMode(currentMode());
    update();
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  const install = async () => {
    if (!deferred) return;
    const e = deferred;
    deferred = null;
    await e.prompt();
    await e.userChoice.catch(() => null);
    window.dispatchEvent(new Event(EVENT));
  };
  return { mode, install };
}

/** L'aide pour iPhone et iPad. */
export function IosInstallHelp({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Installer E-Dome</DialogTitle>
          <DialogDescription>Sur iPhone et iPad, l&apos;installation se fait depuis Safari, en deux gestes.</DialogDescription>
        </DialogHeader>
        <ol className="mt-2 space-y-3 text-[14px] leading-relaxed text-secondary-text">
          <li className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle text-[12px] font-semibold tabular-nums text-foreground">1</span>
            <span>
              Touchez <span className="inline-flex items-center gap-1 font-medium text-foreground">Partager <Share className="h-4 w-4" aria-hidden /></span>,
              dans la barre de Safari.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle text-[12px] font-semibold tabular-nums text-foreground">2</span>
            <span>
              Choisissez <span className="inline-flex items-center gap-1 font-medium text-foreground">Sur l&apos;écran d&apos;accueil <SquarePlus className="h-4 w-4" aria-hidden /></span>,
              puis Ajouter.
            </span>
          </li>
        </ol>
      </DialogContent>
    </Dialog>
  );
}
