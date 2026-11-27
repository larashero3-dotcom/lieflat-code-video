import {loadFont as loadFraunces} from '@remotion/google-fonts/Fraunces';
import {loadFont as loadInstrumentSans} from '@remotion/google-fonts/InstrumentSans';
import {loadFont as loadDMMono} from '@remotion/google-fonts/DMMono';
import {loadFont as loadSpaceGrotesk} from '@remotion/google-fonts/SpaceGrotesk';
import {loadFont as loadManrope} from '@remotion/google-fonts/Manrope';
import {loadFont as loadGeistMono} from '@remotion/google-fonts/GeistMono';
import {loadFont as loadBricolage} from '@remotion/google-fonts/BricolageGrotesque';
import {loadFont as loadOnest} from '@remotion/google-fonts/Onest';
import {loadFont as loadSpaceMono} from '@remotion/google-fonts/SpaceMono';

/**
 * Every visual decision a move makes comes from a Theme + the content props passed in.
 * A move never hard-codes a colour, a font or a corner radius. Build the film's theme from the PRODUCT's brand
 * (sample its real colours and fonts); the three below are only neutral examples for the demo.
 */
export type Theme = {
  name: string;
  /** true for dark grounds — moves flip shadows / glows on this. */
  dark: boolean;
  bg: string; // the ground
  surface: string; // cards, fields, chips
  ink: string; // primary text
  muted: string; // secondary text, "entering" word colour
  accent: string; // the one brand colour
  accent2?: string; // optional second brand colour (gradients, second actor)
  line: string; // hairlines, tracks, inactive arcs
  radius: number; // base corner radius in px at 1080p (cards use it, pills use 999)
  fontDisplay: string; // claims and hero numbers
  fontBody: string; // UI and captions
  fontMono: string; // values, code, counters
  shadow: string; // CSS box-shadow for a floating surface
  /** optional semantic tints for "bad → good" moves (ladder, race, dials). Defaults derive from accent. */
  bad?: string;
  good?: string;
  /** optional colours for soft fields (sharp-ui-on-soft-field, metronome tints). Defaults: accent / accent2 / surface. */
  field?: string[];
};

const L = [] as {waitUntilDone: () => Promise<unknown>}[];
const keep = <T extends {waitUntilDone: () => Promise<unknown>; fontFamily: string}>(r: T) => { L.push(r); return r.fontFamily; };
const fr = keep(loadFraunces('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}));
const is = keep(loadInstrumentSans('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}));
const dm = keep(loadDMMono('normal', {weights: ['400', '500'], subsets: ['latin']}));
const sg = keep(loadSpaceGrotesk('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}));
const mr = keep(loadManrope('normal', {weights: ['400', '500', '600', '700', '800'], subsets: ['latin']}));
const gm = keep(loadGeistMono('normal', {weights: ['400', '500', '600'], subsets: ['latin']}));
const bg = keep(loadBricolage('normal', {weights: ['400', '500', '600', '700', '800'], subsets: ['latin']}));
const on = keep(loadOnest('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}));
const sm = keep(loadSpaceMono('normal', {weights: ['400', '700'], subsets: ['latin']}));

/** Resolves when the example themes' fonts are loaded (moves that MEASURE text wait for this). */
export const themeFontsReady: Promise<unknown> = Promise.all(L.map((l) => l.waitUntilDone()));

/** Warm off-white paper, ink and one vermilion. Serif display, sharp corners, almost no shadow. */
export const paper: Theme = {
  name: 'paper', dark: false,
  bg: '#F2ECE1', surface: '#FBF8F2', ink: '#1E1A15', muted: '#9A9084', accent: '#E1462B', accent2: '#2F5D50',
  line: '#DCD2C2', radius: 6,
  fontDisplay: fr, fontBody: is, fontMono: dm,
  shadow: '0 1px 0 rgba(30,26,21,.10), 0 18px 40px -18px rgba(70,45,20,.22)',
  bad: '#E1462B', good: '#2F5D50',
  field: ['#F6C9B8', '#E1462B', '#F2ECE1', '#E9DCC4'],
};

/** Graphite night with an aqua signal and an amber second. Grotesk display, soft 14 px corners, glow shadows. */
export const night: Theme = {
  name: 'night', dark: true,
  bg: '#141619', surface: '#1E2125', ink: '#ECEFF3', muted: '#7F8792', accent: '#38D9CF', accent2: '#FFC24B',
  line: '#2D3238', radius: 14,
  fontDisplay: sg, fontBody: mr, fontMono: gm,
  shadow: '0 0 0 1px rgba(255,255,255,.06), 0 24px 60px rgba(0,0,0,.55)',
  bad: '#FF7A59', good: '#38D9CF',
  field: ['#0F5E5A', '#38D9CF', '#1E2125', '#6E5414'],
};

/** A brand gradient (jade → saffron) on a light, slightly green-grey ground. Rounded 22 px, airy shadows. */
export const field: Theme = {
  name: 'field', dark: false,
  bg: '#EEF2EE', surface: '#FFFFFF', ink: '#10231C', muted: '#86948D', accent: '#0E9F6E', accent2: '#F5A524',
  line: '#D5DED8', radius: 22,
  fontDisplay: bg, fontBody: on, fontMono: sm,
  shadow: '0 2px 4px rgba(16,35,28,.05), 0 26px 60px -20px rgba(16,35,28,.25)',
  bad: '#E5623A', good: '#0E9F6E',
  field: ['#7FD8B0', '#0E9F6E', '#FFD27A', '#F5A524'],
};

export const THEMES = {paper, night, field};
export type ThemeName = keyof typeof THEMES;

// ---------- colour helpers (pure) ----------
const hex = (c: string) => {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) return m[1].split(',').slice(0, 3).map((v) => Math.round(parseFloat(v)));
  const h = c.replace('#', '');
  const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
};
/** Linear mix of two colours (#hex or rgb()), t in 0..1. */
export const mix = (a: string, b: string, t: number) => {
  const A = hex(a);
  const B = hex(b);
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
};
/** #hex colour with alpha. */
export const alpha = (c: string, a: number) => `rgba(${hex(c).join(',')},${a})`;
/** Field colours with defaults. */
export const fieldOf = (t: Theme) => t.field ?? [t.accent, t.accent2 ?? t.accent, t.surface, t.bg];
export const badOf = (t: Theme) => t.bad ?? t.accent2 ?? t.muted;
export const goodOf = (t: Theme) => t.good ?? t.accent;
