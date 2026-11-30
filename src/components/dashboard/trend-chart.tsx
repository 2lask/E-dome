"use client";

import { useEffect, useRef, useState } from "react";
import type { DayPoint } from "@/lib/dashboard-stats";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Courbe vues + leads, interactive (DESIGN.md §5.11) ──────────────────────
   Dessinée en pixels réels (ResizeObserver) : la courbe n'est jamais étirée.
   Vues : trait léman de 2 px sur un aplat léman à 8 % (courbe monotone, jamais
   de creux inventé entre deux jours). Leads : barres léman clair (--chart-2)
   sur leur propre échelle. Axes et grille en --line, étiquettes 12 px grises.
   Info-bulle sobre au survol, au doigt ou au clavier (flèches). Aucune
   animation d'entrée, aucune lueur, aucun point qui pulse. */

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
export const dayLabel = (d: string) => { const [, m, j] = d.split("-").map(Number); return `${j} ${MOIS[m - 1]}`; };

type Pt = { x: number; y: number };

/* Interpolation monotone (Fritsch–Carlson) : lisse sans dépasser les valeurs. */
export function monotonePath(pts: Pt[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M ${pts[0].x} ${pts[0].y}`;
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    m.push(dx === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx);
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const p = pts[i], q = pts[i + 1], dx = (q.x - p.x) / 3;
    d += ` C ${p.x + dx} ${p.y + t[i] * dx}, ${q.x - dx} ${q.y - t[i + 1] * dx}, ${q.x} ${q.y}`;
  }
  return d;
}

/* Échelle « ronde » : 0, 5, 10, 15… ou 0, 25, 50… */
function niceMax(v: number, ticks = 4) {
  if (v <= ticks) return ticks;
  const raw = v / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = (pow >= 10 ? [1, 2, 2.5, 3, 4, 5, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10]).map((k) => k * pow).find((s) => s >= raw) ?? 10 * pow;
  return step * ticks;
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

const PAD = { l: 36, r: 8, t: 12, b: 28 };

export function TrendChart({ series, viewsLabel = "Vues", leadsLabel = "Leads" }: { series: DayPoint[]; viewsLabel?: string; leadsLabel?: string }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = series.length;
  const totalV = series.reduce((s, p) => s + p.views, 0);
  const totalL = series.reduce((s, p) => s + p.leads, 0);
  const maxV = niceMax(Math.max(0, ...series.map((s) => s.views)));
  const maxL = Math.max(1, ...series.map((s) => s.leads));
  const empty = totalV === 0 && totalL === 0;

  const iw = Math.max(0, w - PAD.l - PAD.r);
  const ih = Math.max(0, h - PAD.t - PAD.b);
  const xOf = (i: number) => PAD.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const yOf = (v: number) => PAD.t + ih - (v / maxV) * ih;
  const pts = series.map((s, i) => ({ x: xOf(i), y: yOf(s.views) }));
  const line = monotonePath(pts);
  const base = PAD.t + ih;
  const area = pts.length ? `${line} L ${pts[pts.length - 1].x} ${base} L ${pts[0].x} ${base} Z` : "";
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => Math.round(maxV * k));
  const xTicks = n > 1
    ? Array.from(new Set(iw < 420 ? [0, Math.round((n - 1) * 0.5), n - 1] : [0, Math.round((n - 1) * 0.25), Math.round((n - 1) * 0.5), Math.round((n - 1) * 0.75), n - 1]))
    : [0];
  const barW = Math.max(3, Math.min(8, (iw / Math.max(1, n)) * 0.36));
  const idx = hover ?? n - 1;
  const last = pts[n - 1];
  const at = series[idx];
  const atPt = pts[idx];
  const dot = hover !== null ? atPt : last;

  const fromPointer = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const k = (clientX - r.left - PAD.l) / Math.max(1, iw);
    setHover(Math.round(Math.min(Math.max(k, 0), 1) * (n - 1)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const cur = hover ?? n - 1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : cur + (e.key === "ArrowRight" ? 1 : -1);
    setHover(Math.min(n - 1, Math.max(0, next)));
  };

  /* Info-bulle : à gauche du point dans la moitié droite, à droite sinon. */
  const tipLeft = atPt ? (atPt.x > w * 0.6 ? atPt.x - 12 : atPt.x + 12) : 0;
  const tipShift = atPt && atPt.x > w * 0.6 ? "-100%" : "0%";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]">
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <span className="h-0.5 w-4 rounded-full bg-chart-1" aria-hidden />
          {viewsLabel}
          <span className="font-semibold tabular-nums text-foreground">{formatNumber(totalV)}</span>
        </span>
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-[2px] bg-chart-2" aria-hidden />
          {leadsLabel}
          <span className="font-semibold tabular-nums text-foreground">{formatNumber(totalL)}</span>
        </span>
      </div>
      <div
        ref={ref}
        data-chart="trend"
        tabIndex={0}
        className="relative h-56 cursor-crosshair touch-pan-y select-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:h-64"
        onPointerMove={(e) => fromPointer(e.clientX, e.currentTarget)}
        onPointerDown={(e) => fromPointer(e.clientX, e.currentTarget)}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={onKey}
        role="img"
        aria-label={`${viewsLabel} et ${leadsLabel.toLowerCase()} par jour : ${series.map((s) => `${dayLabel(s.day)} ${s.views} / ${s.leads}`).join(", ")}. Flèches gauche et droite pour parcourir les jours.`}
      >
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden>
            {/* Grille horizontale discrète + graduations */}
            {ticks.map((t, i) => (
              <g key={i}>
                <line x1={PAD.l} x2={w - PAD.r} y1={yOf(t)} y2={yOf(t)} stroke="var(--line)" strokeWidth={1} shapeRendering="crispEdges" />
                <text x={PAD.l - 10} y={yOf(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[12px] tabular-nums">{formatNumber(t)}</text>
              </g>
            ))}
            {xTicks.map((i) => (
              <text key={i} x={xOf(i)} y={h - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-muted-foreground text-[12px]">
                {i === n - 1 ? "Aujourd'hui" : dayLabel(series[i].day)}
              </text>
            ))}

            {/* Leads : barres léman clair sur leur propre échelle (30 % de la hauteur) */}
            {series.map((s, i) => {
              if (s.leads <= 0) return null;
              const bh = Math.max(4, (s.leads / maxL) * ih * 0.3);
              return (
                <rect key={s.day} x={xOf(i) - barW / 2} y={base - bh} width={barW} height={bh} rx={Math.min(2, barW / 2)}
                  fill="var(--chart-2)" opacity={hover === null || i === idx ? 1 : 0.5} />
              );
            })}

            <path d={area} fill="var(--chart-1)" fillOpacity={0.08} />
            <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

            {hover !== null && atPt && (
              <line x1={atPt.x} x2={atPt.x} y1={PAD.t} y2={base} stroke="var(--line-strong)" strokeWidth={1} shapeRendering="crispEdges" />
            )}
            {dot && !empty && (
              <circle cx={dot.x} cy={dot.y} r={3.5} fill="var(--card)" stroke="var(--chart-1)" strokeWidth={2} />
            )}
          </svg>
        )}

        {/* Info-bulle */}
        {hover !== null && at && atPt && (
          <div aria-hidden className="pointer-events-none absolute left-0 top-0 z-10"
            style={{ transform: `translate3d(${tipLeft}px, ${Math.max(PAD.t, Math.min(atPt.y - 30, h - 92))}px, 0) translateX(${tipShift})` }}>
            <div className="min-w-[156px] rounded-lg border bg-card px-3 py-2.5 text-[13px] shadow-overlay">
              <p className="text-[12px] font-medium text-muted-foreground">{hover === n - 1 ? "Aujourd'hui" : dayLabel(at.day)}</p>
              <p className="mt-1.5 flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 text-secondary-text"><span className="h-0.5 w-3 rounded-full bg-chart-1" />{viewsLabel}</span>
                <span className="font-semibold tabular-nums">{formatNumber(at.views)}</span>
              </p>
              <p className="mt-1 flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 text-secondary-text"><span className="h-2 w-2 rounded-[2px] bg-chart-2" />{leadsLabel}</span>
                <span className="font-semibold tabular-nums">{formatNumber(at.leads)}</span>
              </p>
            </div>
          </div>
        )}

        {empty && w > 0 && (
          <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-[13px] text-muted-foreground">
            Aucune activité sur la période : la courbe se dessine dès la première visite.
          </p>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{hover !== null && at ? `${dayLabel(at.day)} : ${at.views} ${viewsLabel.toLowerCase()}, ${at.leads} ${leadsLabel.toLowerCase()}` : ""}</p>
    </div>
  );
}

/* ── Mini-courbe (série réelle de la période) ────────────────────────────────
   Trait léman de 1,5 px sur un aplat à 8 %, ou une barre par jour pour les
   événements rares. Le laiton n'est pas une couleur de série : `tone` est
   accepté pour compatibilité et rendu en léman. */
export function Sparkline({ values, bars = false, className }: { values: number[]; tone?: "leman" | "laiton"; bars?: boolean; className?: string }) {
  const n = values.length;
  if (n < 2) return null;
  const max = Math.max(1, ...values);
  if (bars) {
    return (
      <div className={cn("flex h-9 items-end gap-[2px]", className)} aria-hidden>
        {values.map((v, i) => (
          <span key={i} className={cn("flex-1 rounded-[1px]", v > 0 ? "bg-chart-2" : "bg-border")}
            style={{ height: v > 0 ? `${Math.max(30, (v / max) * 100)}%` : "1px" }} />
        ))}
      </div>
    );
  }
  const pts = values.map((v, i) => ({ x: (i / (n - 1)) * 100, y: 30 - (v / max) * 26 }));
  const line = monotonePath(pts);
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={cn("block h-9 w-full overflow-visible", className)} aria-hidden>
      <path d={`${line} L 100 32 L 0 32 Z`} fill="var(--chart-1)" fillOpacity={0.08} />
      <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
