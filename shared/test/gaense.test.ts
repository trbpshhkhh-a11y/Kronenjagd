import { describe, it, expect } from 'vitest';
import {
  createGameState, addPlayer, addBot, startGame, startMinigame, playerAction, tick, seededRng, GameState, Rng,
  himmel, vogelPos, vogelPunkte, trefferBei, G_DAUER_MS, G_FLUG_MS, G_MAGAZIN, G_LADEN_MS, GAMES, BRETT_GAME_IDS,
} from '../src';

function spiel(bots = 0) {
  const s = createGameState('GANS1', 0, { screenMode: false });
  addPlayer(s, 'Anna', 'h1', 't1', 0);
  addPlayer(s, 'Ben', 'h2', 't2', 0);
  for (let i = 0; i < bots; i++) addBot(s, 'schwer', 0);
  const rng = seededRng(4);
  const t = { now: 0 };
  startGame(s, { rng, now: 0 });
  startMinigame(s, 'gaense', null, { rng, now: 0 });
  return { s, rng, t };
}
function advance(s: GameState, rng: Rng, t: { now: number }, ms: number, step = 100) {
  const end = t.now + ms;
  while (t.now < end) {
    t.now += step;
    tick(s, { rng, now: t.now });
  }
}
function zumSpiel(s: GameState, rng: Rng, t: { now: number }) {
  advance(s, rng, t, 8000, 500);
  for (const id of ['h1', 'h2']) playerAction(s, id, { t: 'ready' }, { rng, now: t.now });
  const inner = s.mini!.inner as any;
  advance(s, rng, t, inner.startAt - t.now + 100, 50);
  expect(inner.stage).toBe('laeuft');
  return inner;
}
const wurf = (s: GameState, id: string, x: number, y: number, tt: number, rng: Rng, now: number) =>
  playerAction(s, id, { t: 'mini', a: { k: 'wurf', x, y, t: tt } }, { rng, now });

describe('Gänsejagd', () => {
  it('ist ein Online-Spiel (nicht mit Spielbrett) und jeder gegen jeden', () => {
    const g = GAMES.find((x) => x.id === 'gaense')!;
    expect(g.nurOnline).toBe(true);
    expect(g.teamMode).toBe('einzel');
    expect(BRETT_GAME_IDS).not.toContain('gaense');
  });
  it('Himmel ist für denselben Startwert immer gleich, sonst verschieden', () => {
    expect(JSON.stringify(himmel(42))).toBe(JSON.stringify(himmel(42)));
    expect(JSON.stringify(himmel(42))).not.toBe(JSON.stringify(himmel(43)));
    const h = himmel(7);
    expect(h.length).toBeGreaterThan(40);
    expect(h.some((v) => v.typ === 'goldgans')).toBe(true);
    expect(h.some((v) => v.typ === 'rotkehlchen')).toBe(true);
    // zu jeder Zeit sind Vögel zu sehen
    for (let tt = 0; tt < G_DAUER_MS; tt += 2000) expect(h.some((v) => vogelPos(v, tt))).toBe(true);
  });
  it('Punkte: weit 25, mittel 10, nah 5, Goldgans 50, Rotkehlchen −25', () => {
    expect(vogelPunkte({ typ: 'gans', tiefe: 0 })).toBe(25);
    expect(vogelPunkte({ typ: 'gans', tiefe: 1 })).toBe(10);
    expect(vogelPunkte({ typ: 'gans', tiefe: 2 })).toBe(5);
    expect(vogelPunkte({ typ: 'goldgans', tiefe: 1 })).toBe(50);
    expect(vogelPunkte({ typ: 'rotkehlchen', tiefe: 2 })).toBe(-25);
  });
  it('Treffer: wer genau auf einen Vogel wirft, trifft ihn – daneben nicht, zweimal nicht', () => {
    const h = himmel(99);
    const v = h.find((x) => x.typ === 'gans' && x.start > 2000)!;
    const tt = v.start + v.dauer / 2;
    const p = vogelPos(v, tt + G_FLUG_MS)!;
    expect(trefferBei(99, p.x, p.y, tt, new Set())?.id).toBe(v.id);
    expect(trefferBei(99, p.x, p.y, tt, new Set([v.id]))?.id).not.toBe(v.id);
    expect(trefferBei(99, p.x, 1.4, tt, new Set())).toBeNull();
  });
  it('Server rechnet nach: Punkte, Munition, Nachladen, keine Würfe aus der Zukunft', () => {
    const { s, rng, t } = spiel();
    const inner = zumSpiel(s, rng, t);
    const h = himmel(inner.seed);
    const jetzt = t.now - inner.startAt;
    const v = h.find((x) => x.typ === 'gans' && x.start + 300 < jetzt && x.start + x.dauer > jetzt + 500)!;
    const p = vogelPos(v, jetzt + G_FLUG_MS)!;
    wurf(s, 'h1', p.x, p.y, jetzt, rng, t.now);
    const j = inner.jaeger.h1;
    expect(j.treffer).toEqual([v.id]);
    expect(j.punkte).toBe(vogelPunkte(v));
    expect(j.magazin).toBe(G_MAGAZIN - 1);
    // Wurf aus der Zukunft zählt nicht
    wurf(s, 'h1', 0.5, 1.3, jetzt + 5000, rng, t.now);
    expect(j.wuerfe).toBe(1);
    // Magazin leer werfen (daneben), dann geht nichts mehr
    for (let i = 1; i <= G_MAGAZIN + 2; i++) wurf(s, 'h1', 0.5, 1.3, jetzt + i * 100, rng, t.now + 1000);
    expect(j.magazin).toBe(0);
    expect(j.wuerfe).toBe(G_MAGAZIN);
    // Nachladen dauert einen Moment
    playerAction(s, 'h1', { t: 'mini', a: { k: 'laden', t: jetzt + 1000 } }, { rng, now: t.now + 1000 });
    wurf(s, 'h1', 0.5, 1.3, jetzt + 1000 + G_LADEN_MS - 100, rng, t.now + 2000);
    expect(j.wuerfe).toBe(G_MAGAZIN);
    wurf(s, 'h1', 0.5, 1.3, jetzt + 1000 + G_LADEN_MS + 10, rng, t.now + 2000);
    expect(j.wuerfe).toBe(G_MAGAZIN + 1);
    expect(() => wurf(s, 'h1', NaN, 0.5, jetzt, rng, t.now)).toThrow();
  });
  it('Bots punkten mit, nach 45 s gibt es Rangliste und Bonusfelder nach Platz', () => {
    const { s, rng, t } = spiel(2);
    const inner = zumSpiel(s, rng, t);
    advance(s, rng, t, G_DAUER_MS + 5000, 250);
    expect(s.mini?.stage).toBe('ergebnis');
    const res = s.mini!.result!;
    const bots = s.players.filter((p) => p.bot);
    for (const b of bots) expect(inner.jaeger[b.id].punkte).toBeGreaterThan(100);
    expect(res.rows[0].platz).toBe(1);
    expect(res.rows[0].bonus).toBe(5);
    expect(res.karten!.length).toBeGreaterThan(0);
  });
});
