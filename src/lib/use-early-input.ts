"use client";

import { useEffect, useRef } from "react";

/* Un curseur est dans le HTML avant que le script soit prêt : sur un téléphone
   lent, on peut le bouger trop tôt, et React garderait l'ancienne valeur. Au
   démarrage, on reprend celle que la personne a déjà choisie. */
export function useEarlyInput(value: number, set: (n: number) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const initial = useRef({ value, set });
  useEffect(() => {
    const chosen = Number(ref.current?.value);
    if (ref.current && Number.isFinite(chosen) && chosen !== initial.current.value) initial.current.set(chosen);
  }, []);
  return ref;
}
