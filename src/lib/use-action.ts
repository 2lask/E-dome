"use client";

import { useCallback, useRef, useTransition } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { useToast } from "@/components/ui/toast";

/** Ce que l'on dit quand un envoi n'aboutit pas. Jamais un message technique. */
export function actionErrorText(error: unknown): string {
  if (unstable_isUnrecognizedActionError(error)) return "Le site vient d'être mis à jour. Copiez votre texte, rechargez la page, puis réessayez.";
  if (error instanceof Error && "digest" in error) return "Le serveur n'a pas pu répondre. Réessayez dans un instant.";
  return "Connexion interrompue. Vérifiez votre réseau, puis réessayez.";
}

/** `useTransition` pour tout ce qui appelle le serveur. Deux garanties :
    · un seul envoi à la fois : `disabled` n'arrive qu'au rendu suivant, trop
      tard pour un double clic ;
    · une coupure affiche un message et laisse la page, donc le texte saisi, en
      place. Avec `useTransition` seul, l'erreur remplace la page entière. */
export function useAction(): [boolean, (fn: () => void | Promise<void>) => void] {
  const [pending, start] = useTransition();
  const busy = useRef(false);
  const { addToast } = useToast();
  const run = useCallback((fn: () => void | Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    start(async () => {
      try {
        await fn();
      } catch (error) {
        unstable_rethrow(error);
        console.error(error);
        addToast(actionErrorText(error), "error");
      } finally {
        busy.current = false;
      }
    });
  }, [addToast]);
  return [pending, run];
}
