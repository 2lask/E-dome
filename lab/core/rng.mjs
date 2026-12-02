// PRNG à graine (mulberry32) et tirages usuels. Aucune dépendance.

/** Hachage 32 bits stable d'une chaîne (FNV-1a). */
export function hash32(str) {
  let h = 0x811c9dc5;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Hachage hexadécimal court d'une valeur JSON (empreinte de population). */
export function hashJson(value) {
  const s = JSON.stringify(value);
  return [hash32(s), hash32(`x${s}`), hash32(`${s}y`)].map((h) => h.toString(16).padStart(8, "0")).join("");
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed) {
  const s = typeof seed === "number" ? seed >>> 0 : hash32(seed);
  const next = mulberry32(s);
  const rng = {
    seed: s,
    next,
    float: (a = 0, b = 1) => a + (b - a) * next(),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** pairs : [[valeur, poids], …] */
    weighted(pairs) {
      const total = pairs.reduce((s, [, w]) => s + w, 0);
      let r = next() * total;
      for (const [v, w] of pairs) {
        r -= w;
        if (r < 0) return v;
      }
      return pairs[pairs.length - 1][0];
    },
    normal(mean = 0, sd = 1) {
      const u = Math.max(next(), 1e-12);
      const v = next();
      return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    gamma(k) {
      if (k < 1) return rng.gamma(k + 1) * Math.pow(Math.max(next(), 1e-12), 1 / k);
      const d = k - 1 / 3;
      const c = 1 / Math.sqrt(9 * d);
      for (;;) {
        let x, v;
        do {
          x = rng.normal();
          v = 1 + c * x;
        } while (v <= 0);
        v = v * v * v;
        const u = next();
        if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
      }
    },
    beta(a, b) {
      const x = rng.gamma(a);
      const y = rng.gamma(b);
      return x / (x + y);
    },
    /** Bêta paramétrée par sa moyenne (0..1) et une concentration. */
    betaMean(mean, concentration = 8) {
      const m = Math.min(0.98, Math.max(0.02, mean));
      return rng.beta(m * concentration, (1 - m) * concentration);
    },
    shuffle(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    /** Sous-générateur indépendant et reproductible. */
    fork: (label) => createRng(hash32(`${s}:${label}`)),
  };
  return rng;
}

export const round2 = (x) => Math.round(x * 100) / 100;
