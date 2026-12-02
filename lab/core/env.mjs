// Lecture des fichiers d'environnement (même analyse que scripts/test-real.mjs).
// Ne journalise et n'affiche JAMAIS une valeur : les appelants ne reçoivent que
// des objets en mémoire.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const LAB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_DIR = join(LAB_DIR, "..");

/** Analyse le texte d'un fichier .env en objet { NOM: valeur }. */
export function parseEnv(text) {
  return Object.fromEntries(
    String(text ?? "")
      .split(/\r?\n/)
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
  );
}

/** Lit un fichier .env ; objet vide s'il n'existe pas. */
export function readEnvFile(path) {
  if (!existsSync(path)) return {};
  return parseEnv(readFileSync(path, "utf8"));
}

/**
 * Charge les sources d'environnement du labo, séparément, pour que les
 * garde-fous puissent dire D'OÙ vient un problème sans montrer la valeur.
 */
export function loadEnvSources({ repoDir = REPO_DIR, labDir = LAB_DIR, processEnv = process.env } = {}) {
  return {
    process: { ...processEnv },
    ".env.local": readEnvFile(join(repoDir, ".env.local")),
    "lab/.env.lab": readEnvFile(join(labDir, ".env.lab")),
  };
}

/** Fusion : process > lab/.env.lab > .env.local. */
export function mergeEnv(sources) {
  return { ...sources[".env.local"], ...sources["lab/.env.lab"], ...sources.process };
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function loadConfig(labDir = LAB_DIR) {
  return {
    targets: readJson(join(labDir, "config", "targets.json")),
    limits: readJson(join(labDir, "config", "limits.json")),
    noise: readJson(join(labDir, "config", "noise.json")),
    routes: readJson(join(labDir, "config", "routes.json")),
  };
}
