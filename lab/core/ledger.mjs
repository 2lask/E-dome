// Registre des ressources créées (docs/LABO-IA.md §7.2.10). Chaque ressource est
// inscrite AVANT sa création, pour que le nettoyage puisse rejouer le registre
// après un crash. En mode lecture (seul mode actuel), rien n'est jamais inscrit.
import { appendFileSync, existsSync, readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function createLedger(file) {
  mkdirSync(dirname(file), { recursive: true });
  return {
    file,
    /** resource : { kind: "user"|"property"|…, id?, ref? } — jamais de mot de passe. */
    record(resource) {
      const { password, token, ...safe } = resource ?? {};
      appendFileSync(file, `${JSON.stringify({ ts: new Date().toISOString(), ...safe })}\n`);
    },
    entries() {
      if (!existsSync(file)) return [];
      return readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
    },
  };
}
