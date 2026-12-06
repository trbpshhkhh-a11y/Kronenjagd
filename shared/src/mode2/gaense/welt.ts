/**
 * Gänsejagd – die gemeinsame Welt. Aus einem Startwert entsteht auf jedem Gerät derselbe Himmel:
 * welche Vögel wann in welcher Höhe und Entfernung vorbeifliegen. So sehen alle dasselbe,
 * und der Server kann jeden Treffer nachrechnen.
 *
 * Koordinaten: Die Welt ist 16:9, Höhe = 1, Breite = G_BREITE. Vögel fliegen von außerhalb links
 * nach rechts oder umgekehrt. Getroffen wird, was G_FLUG_MS nach dem Tippen an der Stelle ist.
 */
import { seededRng } from '../../rng';

export const G_BREITE = 16 / 9;
export const G_DAUER_MS = 45000;
export const G_COUNTDOWN_MS = 3500;
/** Schneebälle pro Ladung */
export const G_MAGAZIN = 6;
/** Nachladen dauert so lange */
export const G_LADEN_MS = 700;
/** Flugzeit des Schneeballs */
export const G_FLUG_MS = 120;
/** Mindestabstand zwischen zwei Würfen */
export const G_WURF_ABSTAND_MS = 90;

export type VogelTyp = 'gans' | 'goldgans' | 'rotkehlchen';

export interface Vogel {
  id: number;
  typ: VogelTyp;
  /** 0 = weit weg (klein), 1 = mittel, 2 = nah (groß) */
  tiefe: 0 | 1 | 2;
  /** ms nach Spielbeginn, ab wann er ins Bild fliegt */
  start: number;
  /** ms für den ganzen Flug quer durchs Bild */
  dauer: number;
  /** Grundhöhe (0 = oben, 1 = unten) */
  y0: number;
  /** fliegt von links nach rechts */
  rechts: boolean;
  /** Auf und Ab */
  welle: number;
  phase: number;
}

/** Größe (Körperlänge) je Tiefe in Welt-Einheiten */
export const GROESSE = [0.075, 0.115, 0.17] as const;

export function vogelPunkte(v: Pick<Vogel, 'typ' | 'tiefe'>): number {
  if (v.typ === 'goldgans') return 50;
  if (v.typ === 'rotkehlchen') return -25;
  return [25, 10, 5][v.tiefe];
}

export function vogelGroesse(v: Pick<Vogel, 'typ' | 'tiefe'>): number {
  if (v.typ === 'rotkehlchen') return GROESSE[v.tiefe] * 0.55;
  if (v.typ === 'goldgans') return GROESSE[1] * 1.05;
  return GROESSE[v.tiefe];
}

const cache = new Map<number, Vogel[]>();

/** Alle Vögel einer Runde (immer gleich für denselben Startwert) */
export function himmel(seed: number): Vogel[] {
  const c = cache.get(seed);
  if (c) return c;
  const rng = seededRng(seed);
  const r = (a: number, b: number) => a + rng() * (b - a);
  const out: Vogel[] = [];
  let id = 0;
  const neu = (typ: VogelTyp, tiefe: 0 | 1 | 2, start: number) => {
    const dauer = typ === 'goldgans' ? r(3200, 4000) : typ === 'rotkehlchen' ? r(4500, 6000) : [r(9000, 12000), r(6500, 8500), r(4300, 5600)][tiefe];
    const y0 = typ === 'rotkehlchen' ? r(0.42, 0.62) : [r(0.12, 0.36), r(0.2, 0.5), r(0.28, 0.6)][tiefe];
    out.push({ id: ++id, typ, tiefe, start: Math.round(start), dauer: Math.round(dauer), y0, rechts: rng() < 0.5, welle: typ === 'rotkehlchen' ? r(0.04, 0.07) : r(0.01, 0.035), phase: r(0, Math.PI * 2) });
  };
  // Gänse in allen Entfernungen, schon vor dem Start unterwegs, damit der Himmel nicht leer ist
  for (let t = -6000; t < G_DAUER_MS; t += r(550, 1050)) {
    const x = rng();
    neu('gans', x < 0.38 ? 0 : x < 0.72 ? 1 : 2, t);
  }
  // seltene Goldgänse
  for (let t = r(5000, 9000); t < G_DAUER_MS - 3000; t += r(9000, 14000)) neu('goldgans', 1, t);
  // Rotkehlchen – bitte nicht treffen!
  for (let t = r(2000, 5000); t < G_DAUER_MS; t += r(5000, 8500)) neu('rotkehlchen', 2, t);
  out.sort((a, b) => a.start - b.start);
  cache.set(seed, out);
  if (cache.size > 20) cache.delete(cache.keys().next().value as number);
  return out;
}

/** Position eines Vogels zur Zeit t (ms nach Spielbeginn), null = nicht im Bild */
export function vogelPos(v: Vogel, t: number): { x: number; y: number; p: number } | null {
  const p = (t - v.start) / v.dauer;
  if (p < 0 || p > 1) return null;
  const weg = G_BREITE + 0.5;
  const x = v.rechts ? -0.25 + weg * p : G_BREITE + 0.25 - weg * p;
  const y = v.y0 + v.welle * Math.sin(v.phase + p * Math.PI * 3);
  return { x, y, p };
}

/**
 * Welcher Vogel wird getroffen, wenn ein Schneeball zur Zeit t (Tippen) an (x, y) geworfen wird?
 * Nahe Vögel verdecken weiter entfernte. Bereits getroffene zählen nicht.
 */
export function trefferBei(seed: number, x: number, y: number, t: number, schonGetroffen: ReadonlySet<number>): Vogel | null {
  const ta = t + G_FLUG_MS;
  let best: { v: Vogel; d: number } | null = null;
  for (const v of himmel(seed)) {
    if (schonGetroffen.has(v.id) || v.start > ta || v.start + v.dauer < ta) continue;
    const pos = vogelPos(v, ta);
    if (!pos) continue;
    const g = vogelGroesse(v);
    // etwas großzügig, damit man mit dem Finger gut trifft
    const d = Math.hypot((pos.x - x) / (g * 0.62 + 0.02), (pos.y - y) / (g * 0.45 + 0.02));
    if (d > 1) continue;
    if (!best || v.tiefe > best.v.tiefe || (v.tiefe === best.v.tiefe && d < best.d)) best = { v, d };
  }
  return best?.v ?? null;
}
