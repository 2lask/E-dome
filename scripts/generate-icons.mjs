import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/* ── Génération des icônes de l'application ─────────────────────────────────

   `npm run icons`. À relancer uniquement quand l'illustration source change.

   L'illustration maîtresse est `public/icons/icon.svg`. Tout le reste en
   dérive. Avant ce script, `public/icons/` contenait un seul fichier,
   littéralement nommé `icon-${size}x${size}.svg` : un gabarit de chaîne écrit
   sur le disque au lieu d'être développé. Les onze entrées du manifeste
   pointaient donc vers des fichiers inexistants, et l'application installée
   sur un téléphone affichait l'icône par défaut du navigateur.

   AUCUNE DÉPENDANCE AJOUTÉE. `sharp` est déjà dans l'arbre — c'est Next 16 qui
   l'installe pour l'optimisation d'images (`npm ls sharp` le montre). On
   emprunte donc un outil déjà présent plutôt que d'en installer un.

   Pourquoi des PNG et pas le SVG partout : Safari refuse le SVG pour
   `apple-touch-icon`, et c'est précisément l'écran d'accueil d'un iPhone qu'on
   veut servir. Le SVG reste utilisé là où il est accepté — l'onglet du
   navigateur, via `src/app/icon.svg` — parce qu'il y est plus net et plus
   léger que n'importe quel PNG.

   Le dessin est en tracés (aucun texte) : le rendu ne dépend d'aucune police.
   iOS et Android découpent eux-mêmes les coins : l'icône iOS et la « maskable »
   partent d'une version à fond plein, sans coins arrondis ni transparence. */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = resolve(ROOT, "public/icons/icon.svg");

/* On rastérise une seule fois en grand, puis on réduit. Réduire un grand
   rendu donne un résultat plus net que rastériser directement en petit : le
   ré-échantillonnage de sharp (Lanczos 3) moyenne les détails au lieu de les
   faire disparaître. */
const MASTER = 1024;

/* Les tailles réellement consommées, et par qui. Le manifeste en déclarait
   huit ; cinq ne servaient rien. Android/Chrome utilise 192 (icône) et 512
   (écran de démarrage), et 96 pour les raccourcis longue-pression. iOS lit
   uniquement `apple-touch-icon`, en 180. */
const TARGETS = [
  { path: "public/icons/icon-96x96.png", size: 96, why: "raccourcis du manifeste (Android)" },
  { path: "public/icons/icon-192x192.png", size: 192, why: "icône d'installation (Android)" },
  { path: "public/icons/icon-512x512.png", size: 512, why: "écran de démarrage (Android)" },
  { path: "src/app/apple-icon.png", size: 180, full: true, why: "écran d'accueil iOS, via la convention Next" },
];

const svg = await readFile(SOURCE, "utf8");
const raster = (source) => sharp(Buffer.from(source), { density: 300 })
  .resize(MASTER, MASTER, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer();
const master = await raster(svg);
const fullBleed = await raster(svg.replace(/ rx="\d+"/, ""));

for (const { path, size, why, full } of TARGETS) {
  const out = await sharp(full ? fullBleed : master).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(resolve(ROOT, path), out);
  console.log(`${String(size).padStart(4)}px  ${path.padEnd(34)} ${(out.length / 1024).toFixed(1)} Ko   ${why}`);
}

/* Icône « maskable » (Android) : le système la découpe en cercle, en carré ou
   en goutte. Tout ce qui compte doit tenir dans un cercle de 80 % du côté ;
   la marque, réduite à 86 %, y tient, sur le même fond plein. */
const MASKABLE = { path: "public/icons/icon-maskable-512x512.png", size: 512 };
{
  const safe = svg.replace(/ rx="\d+"/, "").replace(/(<g [\s\S]*<circle[^>]*\/>)/, '<g transform="translate(256 256) scale(.86) translate(-256 -256)">$1</g>');
  const out = await sharp(await raster(safe)).resize(MASKABLE.size, MASKABLE.size).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(resolve(ROOT, MASKABLE.path), out);
  console.log(`${String(MASKABLE.size).padStart(4)}px  ${MASKABLE.path.padEnd(34)} ${(out.length / 1024).toFixed(1)} Ko   icône maskable (Android)`);
}

console.log(`\n${TARGETS.length + 1} icônes écrites depuis ${SOURCE.slice(ROOT.length + 1)}.`);
