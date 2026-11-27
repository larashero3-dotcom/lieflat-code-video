/**
 * _orbit-placeholders — neutral, text-free artefact cards drawn from the THEME (SVG data URIs), so the orbit
 * fillers render out of the box in any theme without assets. Each card has a 30-frame entrance (frames: 31, like a
 * real anim.py capture). Real films pass real captures instead (OrbitCard {dir, frames, w, h}).
 */
import {Theme, mix} from '../moves/theme';
import type {OrbitCard} from './_orbit-space';

export type Pal = {paper: string; ink: string; muted: string; line: string; accent: string; accent2: string};
export const palOf = (th: Theme): Pal => ({paper: th.surface, ink: th.ink, muted: th.muted, line: th.line, accent: th.accent, accent2: th.accent2 ?? th.accent});

const lum = (c: string) => {
  const m = mix(c, c, 0).match(/\d+/g)!.map(Number);
  return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
};
/** Four colour systems derived from a theme: [inverse, tint, base (= the theme), signal]. */
export const systemPals = (th: Theme): {name: string; pal: Pal}[] => {
  const light = th.dark ? th.ink : th.surface;
  const dark = th.dark ? mix(th.bg, '#000000', 0.35) : mix(th.ink, '#000000', 0.15);
  const acc2 = th.accent2 ?? th.accent;
  const inverse: Pal = th.dark
    ? {paper: light, ink: mix(th.bg, '#000000', 0.2), muted: mix(th.bg, light, 0.55), line: mix(light, th.bg, 0.14), accent: th.accent, accent2: acc2}
    : {paper: dark, ink: light, muted: mix(light, dark, 0.5), line: mix(light, dark, 0.84), accent: acc2, accent2: th.accent};
  const tintPaper = mix(th.dark ? th.ink : th.surface, th.accent, 0.13);
  const tint: Pal = {paper: tintPaper, ink: mix(dark, th.accent, 0.3), muted: mix(tintPaper, dark, 0.45), line: mix(tintPaper, th.accent, 0.28), accent: mix(th.accent, dark, 0.15), accent2: acc2};
  const sigInk = lum(th.accent) > 0.55 ? dark : '#FFFFFF';
  const signal: Pal = {paper: th.accent, ink: sigInk, muted: mix(th.accent, sigInk, 0.55), line: mix(th.accent, sigInk, 0.22), accent: sigInk, accent2: sigInk};
  return [
    {name: 'Inverse', pal: inverse},
    {name: 'Tint', pal: tint},
    {name: 'Base', pal: palOf(th)},
    {name: 'Signal', pal: signal},
  ];
};

// ── tiny SVG kit ──────────────────────────────────────────────────────────────────────────────────────────────────
const f1 = (x: number) => (Math.round(x * 10) / 10).toString();
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, op = 1, extra = '') =>
  w <= 0 || h <= 0 || op <= 0 ? '' : `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(Math.min(r, w / 2, h / 2))}" fill="${fill}" opacity="${op.toFixed(3)}" ${extra}/>`;
const circ = (x: number, y: number, r: number, fill: string, op = 1) => (r <= 0 || op <= 0 ? '' : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}" opacity="${op.toFixed(3)}"/>`);
const line = (x1: number, y1: number, x2: number, y2: number, c: string, w = 2, op = 1, dash = '') =>
  `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}" opacity="${op.toFixed(3)}" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
const ease = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 3;
};
/** staggered progress of item i of n (span = fraction of the entrance each item takes) */
const st = (k: number, i: number, n: number, span = 0.5, from = 0.12) => ease((k - from - ((1 - from - span) * i) / Math.max(1, n - 1)) / span);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const CW = 1200;
export const CH = 800;
/** The hero arc (card px of the 'arc' placeholder): [x, y, r, colour]; dots[0] = the accent record. */
export const arcDots = (pal: Pal, w = CW, h = CH): [number, number, number, string][] =>
  Array.from({length: 12}, (_, i) => {
    const u = i / 11;
    const x = w * (0.158 + 0.684 * u);
    const y = h * (0.59 - 0.19 * Math.sin(Math.PI * (0.15 + 0.7 * u)));
    const r = h * (0.0275 - 0.01 * u);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(r * 10) / 10, i === 0 ? pal.accent : mix(pal.ink, pal.line, 0.12 + 0.78 * u)];
  });

const chrome = (pal: Pal, k: number, seed: number) => {
  const a = st(k, 0, 3, 0.45, 0);
  const b = st(k, 1, 3, 0.45, 0);
  let s = rect(0, 0, CW, CH, 0, pal.paper);
  s += rect(64, 60, (250 + 80 * hash(seed)) * (0.6 + 0.4 * a), 24, 12, pal.ink, 0.86 * a);
  s += rect(64, 100, 170 + 60 * hash(seed + 1), 13, 6.5, pal.muted, 0.6 * b);
  for (let i = 0; i < 3; i++) {
    const x = CW - 64 - (2 - i) * 112 - 92;
    s += circ(x + 7, 74, 7, i === 0 ? pal.accent : mix(pal.ink, pal.line, 0.35 + 0.25 * i), b);
    s += rect(x + 22, 69, 58, 10, 5, pal.muted, 0.45 * b);
  }
  return s;
};

type Kind = 'arc' | 'bars' | 'toggles' | 'line' | 'donut' | 'table' | 'kpis' | 'scatter' | 'flow' | 'gantt';
export const KINDS: Kind[] = ['arc', 'bars', 'toggles', 'line', 'donut', 'table', 'kpis', 'scatter', 'flow', 'gantt'];

const body = (kind: Kind, pal: Pal, k: number, seed: number): string => {
  const soft = mix(pal.ink, pal.line, 0.55);
  let s = '';
  const grid = (y0: number, y1: number, n: number) => {
    let g = '';
    for (let i = 0; i <= n; i++) g += line(96, y0 + ((y1 - y0) * i) / n, CW - 96, y0 + ((y1 - y0) * i) / n, pal.line, i === n ? 2.4 : 1.6, i === n ? 1 : 0.8, i === n ? '' : '2 8');
    return g;
  };
  switch (kind) {
    case 'arc': {
      const D = arcDots(pal);
      const base = CH * 0.8;
      s += grid(CH * 0.3, base, 4);
      D.forEach(([x, y, r, c], i) => {
        const q = st(k, i, 12, 0.35);
        s += line(x, base, x, base - (base - y) * q, mix(pal.line, pal.ink, 0.12), 3, 0.9);
        s += circ(x, y + (1 - q) * 30, r * Math.min(1.12, q * 1.12 - Math.max(0, q - 0.9) * 1.2), c, Math.min(1, q * 3));
        s += rect(x - 17, base + 24, 34, 8, 4, pal.muted, 0.5 * q);
      });
      break;
    }
    case 'bars': {
      const base = 680;
      s += grid(200, base, 4);
      for (let i = 0; i < 9; i++) {
        const q = st(k, i, 9, 0.4);
        const hh = (130 + 330 * hash(seed * 7 + i)) * (i === 5 ? 1.18 : 1);
        const x = 128 + i * 112;
        s += rect(x, base - hh * q, 64, hh * q, 8, i === 5 ? pal.accent : soft, i === 5 ? 1 : 0.75);
        s += rect(x + 12, base + 26, 40, 8, 4, pal.muted, 0.5 * q);
      }
      break;
    }
    case 'toggles': {
      for (let i = 0; i < 5; i++) {
        const q = st(k, i, 5, 0.42);
        const y = 200 + i * 104;
        const on = i % 2 === 0;
        const kn = on ? q : 0;
        s += `<g opacity="${q.toFixed(3)}" transform="translate(${f1((1 - q) * 40)},0)">`;
        s += rect(100, y, 120, 60, 30, on ? mix(pal.line, pal.accent, kn) : pal.line);
        s += circ(130 + 60 * kn, y + 30, 22, on ? pal.paper : mix(pal.paper, pal.ink, 0.04));
        s += rect(260, y + 22, 420 - 70 * hash(seed + i), 16, 8, pal.line);
        s += rect(260, y + 22, (160 + 120 * hash(seed + i * 3)) * q, 16, 8, mix(pal.line, pal.ink, 0.3), 0.6);
        s += rect(1000, y + 6, 48, 48, 12, on ? pal.accent : 'none', 1, on ? '' : `stroke="${pal.line}" stroke-width="3"`);
        s += '</g>';
      }
      break;
    }
    case 'line': {
      const base = 680;
      s += grid(200, base, 4);
      const pts = Array.from({length: 10}, (_, i) => [110 + i * 109, 560 - 300 * (0.25 + 0.75 * (i / 9)) * (0.55 + 0.45 * hash(seed + i))] as [number, number]);
      const pts2 = pts.map(([x, y], i) => [x, Math.min(base - 30, y + 90 + 40 * hash(seed * 3 + i))] as [number, number]);
      const d = (ps: [number, number][]) => ps.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)},${f1(y)}`).join('');
      const q = st(k, 0, 1, 0.75);
      s += `<path d="${d(pts)}L${pts[9][0]},${base}L${pts[0][0]},${base}Z" fill="${pal.accent}" opacity="${(0.12 * q).toFixed(3)}"/>`;
      s += `<path d="${d(pts2)}" fill="none" stroke="${soft}" stroke-width="4" stroke-dasharray="1 0" pathLength="1" stroke-dashoffset="0" opacity="${(0.8 * q).toFixed(3)}" stroke-linecap="round"/>`;
      s += `<path d="${d(pts)}" fill="none" stroke="${pal.accent}" stroke-width="6" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f1(1 - q)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      const [lx, ly] = pts[9];
      s += circ(lx, ly, 12 * st(k, 0, 1, 0.2, 0.75), pal.accent);
      break;
    }
    case 'donut': {
      const cx = 360, cy = 450, r = 175, sw = 58;
      const segs = [0.38, 0.27, 0.2, 0.15];
      const cols = [pal.accent, mix(pal.ink, pal.line, 0.2), mix(pal.ink, pal.line, 0.5), pal.line];
      const q = st(k, 0, 1, 0.7);
      let a0 = -Math.PI / 2;
      segs.forEach((v, i) => {
        const a1 = a0 + v * Math.PI * 2 * q - 0.04;
        if (a1 > a0) {
          const large = a1 - a0 > Math.PI ? 1 : 0;
          s += `<path d="M${f1(cx + r * Math.cos(a0))},${f1(cy + r * Math.sin(a0))} A${r},${r} 0 ${large} 1 ${f1(cx + r * Math.cos(a1))},${f1(cy + r * Math.sin(a1))}" fill="none" stroke="${cols[i]}" stroke-width="${sw}"/>`;
        }
        a0 += v * Math.PI * 2 * q;
      });
      s += rect(cx - 70, cy - 22, 140, 30, 15, pal.ink, 0.85 * q);
      s += rect(cx - 45, cy + 22, 90, 12, 6, pal.muted, 0.6 * q);
      segs.forEach((v, i) => {
        const qq = st(k, i, 4, 0.4, 0.3);
        const y = 300 + i * 86;
        s += circ(700, y + 10, 11, cols[i], qq);
        s += rect(730, y, 220 + 60 * hash(seed + i), 18, 9, mix(pal.line, pal.ink, 0.25), 0.7 * qq);
        s += rect(1030, y, 70, 18, 9, pal.ink, 0.75 * qq);
      });
      break;
    }
    case 'table': {
      const q0 = st(k, 0, 1, 0.3, 0.05);
      s += rect(80, 180, CW - 160, 64, 10, pal.accent, 0.12 * q0);
      [120, 420, 690, 930].forEach((x, j) => (s += rect(x, 206, 110, 12, 6, pal.ink, 0.55 * q0 * (j === 0 ? 1 : 0.8))));
      for (let i = 0; i < 6; i++) {
        const q = st(k, i, 6, 0.4);
        const y = 268 + i * 76;
        s += `<g opacity="${q.toFixed(3)}" transform="translate(0,${f1((1 - q) * 24)})">`;
        s += line(80, y + 66, CW - 80, y + 66, pal.line, 1.6);
        s += circ(136, y + 32, 16, mix(pal.line, pal.ink, 0.15 + 0.1 * (i % 3)));
        s += rect(166, y + 24, 140 + 80 * hash(seed + i), 14, 7, pal.ink, 0.7);
        s += rect(420, y + 24, 150 * (0.4 + 0.6 * hash(seed + i * 5)), 14, 7, pal.muted, 0.5);
        s += rect(690, y + 24, 120 * (0.4 + 0.6 * hash(seed + i * 7)), 14, 7, pal.muted, 0.5);
        const ok = i % 3 !== 1;
        s += rect(930, y + 14, 120, 36, 18, ok ? pal.accent : pal.line, ok ? 0.16 : 1);
        s += circ(954, y + 32, 6, ok ? pal.accent : pal.muted);
        s += rect(970, y + 27, 62, 10, 5, ok ? pal.accent : pal.muted, 0.7);
        s += '</g>';
      }
      break;
    }
    case 'kpis': {
      for (let i = 0; i < 3; i++) {
        const q = st(k, i, 3, 0.45);
        const x = 80 + i * 356;
        s += `<g opacity="${q.toFixed(3)}" transform="translate(0,${f1((1 - q) * 30)})">`;
        s += rect(x, 190, 324, 480, 22, i === 0 ? pal.accent : 'none', i === 0 ? 0.1 : 1, i === 0 ? '' : `stroke="${pal.line}" stroke-width="3"`);
        s += rect(x + 32, 228, 120, 12, 6, pal.muted, 0.6);
        s += rect(x + 32, 270, 150 + 70 * hash(seed + i), 56, 14, i === 0 ? pal.accent : pal.ink, 0.9);
        const sp = Array.from({length: 8}, (_, j) => `${j ? 'L' : 'M'}${f1(x + 32 + j * 37)},${f1(560 - 120 * hash(seed * 9 + i * 8 + j) * q - j * 8)}`).join('');
        s += `<path d="${sp}" fill="none" stroke="${i === 0 ? pal.accent : soft}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
        s += rect(x + 32, 610, 90, 12, 6, pal.muted, 0.45);
        s += '</g>';
      }
      break;
    }
    case 'scatter': {
      s += grid(190, 690, 4);
      for (let i = 0; i < 44; i++) {
        const q = st(k, i, 44, 0.3);
        const u = hash(seed + i * 2.1);
        const x = 140 + u * 920;
        const hot = i % 5 === 0;
        const y = 640 - u * 380 - (hash(seed * 3 + i) - 0.5) * 170 - (hot ? 60 : 0);
        s += circ(x, y, (hot ? 15 : 11) * q, hot ? pal.accent : soft, hot ? 1 : 0.65);
      }
      s += line(140, 610, 1060, 250, pal.accent, 3, 0.5 * st(k, 0, 1, 0.3, 0.7), '10 10');
      break;
    }
    case 'flow': {
      const N: [number, number][] = [[110, 360], [400, 230], [400, 500], [700, 360], [960, 360]];
      const E: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]];
      E.forEach(([a, b], i) => {
        const q = st(k, i, 5, 0.35, 0.25);
        const [x1, y1] = [N[a][0] + 200, N[a][1] + 40];
        const [x2, y2] = [N[b][0], N[b][1] + 40];
        const mx = (x1 + x2) / 2;
        s += `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" fill="none" stroke="${i === 4 ? pal.accent : soft}" stroke-width="3.5" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f1(1 - q)}"/>`;
      });
      N.forEach(([x, y], i) => {
        const q = st(k, i, 5, 0.35, 0.05);
        const hot = i === 4;
        s += `<g opacity="${q.toFixed(3)}">`;
        s += rect(x, y, 200, 80, 18, hot ? pal.accent : pal.paper, hot ? 0.14 : 1, `stroke="${hot ? pal.accent : pal.line}" stroke-width="3"`);
        s += rect(x + 30, y + 33, 110 + 30 * hash(seed + i), 14, 7, hot ? pal.accent : pal.ink, 0.75);
        s += '</g>';
      });
      break;
    }
    case 'gantt': {
      for (let i = 0; i <= 8; i++) s += line(300 + i * 100, 190, 300 + i * 100, 690, pal.line, 1.4, 0.8);
      for (let i = 0; i < 6; i++) {
        const q = st(k, i, 6, 0.4);
        const y = 210 + i * 80;
        const x0 = 300 + Math.floor(hash(seed + i) * 3 + i * 0.9) * 100;
        const w = (180 + 260 * hash(seed * 5 + i)) * q;
        s += rect(80, y + 20, 150, 14, 7, pal.ink, 0.6 * q);
        s += rect(x0, y + 8, Math.min(w, CW - 90 - x0), 40, 12, i === 3 ? pal.accent : soft, i === 3 ? 0.95 : 0.55);
      }
      const q = st(k, 0, 1, 0.25, 0.7);
      s += line(850, 180, 850, 700, pal.accent, 3, q, '8 8');
      s += circ(850, 180, 9, pal.accent, q);
      break;
    }
  }
  return s;
};

const cache = new Map<string, string>();
const uri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
/** SVG data URI of one placeholder artefact at entrance progress k (0..1). */
export const cardURI = (kind: Kind, pal: Pal, k: number, seed = 1) => {
  const key = `${kind}|${Object.values(pal).join(',')}|${k.toFixed(3)}|${seed}`;
  let v = cache.get(key);
  if (!v) {
    v = uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}" viewBox="0 0 ${CW} ${CH}">${chrome(pal, k, seed)}${body(kind, pal, k, seed)}</svg>`);
    cache.set(key, v);
  }
  return v;
};
const NF = 31; // like a capture: f000 … f029 + final
/** One placeholder card (an OrbitCard whose frames are generated). */
export const demoCard = (kind: Kind, pal: Pal, radius: number, seed = 1): OrbitCard => ({
  src: (i: number) => cardURI(kind, pal, Math.min(1, i / (NF - 2)), seed),
  frames: NF, w: CW, h: CH, radius,
});
export const demoRadius = (th: Theme) => Math.max(10, Math.min(30, th.radius * 1.4));
/** n placeholder cards in the theme's own palette ('arc' first: it carries the point → line dots). */
export const demoCards = (th: Theme, n = 10): OrbitCard[] =>
  Array.from({length: n}, (_, i) => demoCard(KINDS[i % KINDS.length], palOf(th), demoRadius(th), 1 + Math.floor(i / KINDS.length) * 13 + i));
/** Four colour systems of one card (default: the toggles panel). */
export const demoSystems = (th: Theme, kind: Kind = 'toggles') =>
  systemPals(th).map(({name, pal}) => ({name, card: demoCard(kind, pal, demoRadius(th), 3)}));

// ── slides (16:9, static) ─────────────────────────────────────────────────────────────────────────────────────────
export const SW = 1600;
export const SH = 900;
const slideSVG = (pal: Pal, i: number) => {
  const soft = mix(pal.ink, pal.line, 0.55);
  const v = i % 8;
  const end = v === 7;
  const paper = end ? pal.accent : pal.paper;
  const ink = end ? (lum(pal.accent) > 0.55 ? pal.ink : '#FFFFFF') : pal.ink;
  let s = rect(0, 0, SW, SH, 0, paper);
  const title = (y: number, w: number, hh = 46) => rect(110, y, w, hh, hh / 2, ink, 0.88);
  const sub = (y: number, w: number) => rect(110, y, w, 18, 9, end ? ink : pal.muted, end ? 0.6 : 0.55);
  s += rect(110, 90, 46, 10, 5, end ? ink : pal.accent, 0.9);
  if (v === 0) {
    s += title(330, 980, 84) + title(440, 720, 84) + sub(580, 420);
    s += circ(1380, 700, 90, pal.accent, 0.9) + circ(1250, 760, 46, soft, 0.5);
  } else if (v === 1 || v === 4) {
    s += title(150, 640) + sub(220, 380);
    if (v === 1) for (let j = 0; j < 8; j++) {
      const hh = 120 + 340 * hash(i * 9 + j);
      s += rect(140 + j * 165, 780 - hh, 96, hh, 10, j === 5 ? pal.accent : soft, j === 5 ? 1 : 0.7);
    }
    else {
      const d = Array.from({length: 9}, (_, j) => `${j ? 'L' : 'M'}${140 + j * 165},${f1(700 - j * 34 - 160 * hash(i + j))}`).join('');
      s += `<path d="${d}" fill="none" stroke="${pal.accent}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>`;
      for (let j = 0; j < 4; j++) s += line(140, 380 + j * 110, 1460, 380 + j * 110, pal.line, 2, 0.9, '2 10');
    }
  } else if (v === 2) {
    s += title(150, 700) + sub(220, 380);
    for (let j = 0; j < 3; j++) {
      const x = 110 + j * 470;
      s += rect(x, 340, 440, 440, 24, j === 1 ? pal.accent : pal.line, j === 1 ? 0.14 : 0.5);
      s += circ(x + 70, 410, 30, j === 1 ? pal.accent : soft);
      s += rect(x + 40, 490, 300, 26, 13, pal.ink, 0.8) + rect(x + 40, 540, 340, 14, 7, pal.muted, 0.5) + rect(x + 40, 570, 260, 14, 7, pal.muted, 0.5);
    }
  } else if (v === 3) {
    s += rect(110, 270, 760, 230, 40, pal.accent, 1) + title(560, 620) + sub(630, 460);
    s += circ(1260, 450, 200, pal.line, 0.6) + circ(1260, 450, 120, pal.paper, 1) + `<path d="M1260,250 A200,200 0 0 1 1460,450" fill="none" stroke="${pal.accent}" stroke-width="80"/>`;
  } else if (v === 5) {
    s += title(260, 560) + title(330, 420) + sub(430, 480) + sub(470, 400) + sub(510, 440);
    s += rect(860, 0, 740, SH, 0, pal.accent, 0.12) + rect(960, 200, 540, 500, 26, pal.paper, 1) + circ(1230, 450, 120, pal.accent, 0.85);
  } else if (v === 6) {
    s += title(150, 560) + sub(220, 380);
    for (let j = 0; j < 5; j++) {
      const y = 330 + j * 100;
      s += circ(140, y + 18, 16, j === 2 ? pal.accent : soft) + rect(185, y + 6, 520 + 300 * hash(i + j), 24, 12, pal.ink, 0.75) + line(110, y + 70, 1490, y + 70, pal.line, 2);
    }
  } else {
    s += title(360, 760, 84) + sub(500, 360);
    s += circ(1340, 450, 110, ink, 0.18);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">${s}</svg>`;
};
/** n placeholder slides in the theme's palette. */
export const demoSlides = (th: Theme, n = 8): OrbitCard[] => Array.from({length: n}, (_, i) => ({src: uri(slideSVG(palOf(th), i)), frames: 1, w: SW, h: SH}));
