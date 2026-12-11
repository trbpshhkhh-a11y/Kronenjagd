import { describe, it, expect } from 'vitest';
import {
  createGameState, addPlayer, addBot, startGame, startMinigame, playerAction, tick, seededRng, GameState, Rng,
  gleicheGruppen, gleichSchluessel, gleicherBegriff, gleichAuswerten, computeBonus, GAMES, BRETT_GAME_IDS, GLEICH_KATEGORIEN, viewForPlayer, viewForHost,
} from '../src';
import { gleichBotBegriffe } from '../src/mode2/bots';

function advance(s: GameState, rng: Rng, t: { now: number }, ms: number, step = 250) {
  const end = t.now + ms;
  while (t.now < end) {
    t.now += step;
    tick(s, { rng, now: t.now });
  }
}
function lobby(humans: number, bots: number) {
  const s = createGameState('GLEICH', 0, { screenMode: false });
  for (let i = 0; i < humans; i++) addPlayer(s, 'Mensch' + (i + 1), 'h' + (i + 1), 't' + i, 0);
  for (let i = 0; i < bots; i++) addBot(s, 'schwer', 0);
  const rng = seededRng(9);
  const t = { now: 0 };
  startGame(s, { rng, now: 0 });
  startMinigame(s, 'gleich', null, { rng, now: 0 });
  advance(s, rng, t, 8000);
  for (let i = 0; i < humans; i++) playerAction(s, 'h' + (i + 1), { t: 'ready' }, { rng, now: t.now });
  advance(s, rng, t, 300);
  expect(s.mini?.stage).toBe('spiel');
  return { s, rng, t };
}
const schreiben = (s: GameState, id: string, begriffe: string[], rng: Rng, t: { now: number }, fertig = true) =>
  playerAction(s, id, { t: 'mini', a: { k: 'gleichBegriffe', begriffe, fertig } }, { rng, now: t.now });

describe('Gleichgedacht', () => {
  it('ist in beiden Modi spielbar, jeder für sich, ab 3 Spielern', () => {
    const g = GAMES.find((x) => x.id === 'gleich')!;
    expect(g.nurOnline).toBeFalsy();
    expect(g.teamMode).toBe('einzel');
    expect(g.minPlayers).toBe(3);
    expect(BRETT_GAME_IDS).toContain('gleich');
    expect(GLEICH_KATEGORIEN.length).toBeGreaterThanOrEqual(40);
    for (const k of GLEICH_KATEGORIEN) expect(k.antworten.length).toBeGreaterThanOrEqual(10);
    expect(new Set(GLEICH_KATEGORIEN.map((k) => k.kategorie)).size).toBe(GLEICH_KATEGORIEN.length);
  });
  it('erkennt gleiche Begriffe: Artikel, Mehrzahl, Umlaute, ein Tippfehler', () => {
    expect(gleicherBegriff('die Kerze', 'Kerzen')).toBe(true);
    expect(gleicherBegriff('Gans', 'Gänse')).toBe(true);
    expect(gleicherBegriff('Apfel', 'Äpfel')).toBe(true);
    expect(gleicherBegriff('Ball', 'Bälle')).toBe(true);
    expect(gleicherBegriff('Stern', 'Sterne')).toBe(true);
    expect(gleicherBegriff('Hund', 'Mund')).toBe(false);
    expect(gleicherBegriff('Eis', 'Ei')).toBe(false);
    expect(gleichSchluessel('  Der Weihnachts-Mann! ')).toBe('weihnachtsmann');
    const g = gleicheGruppen(['Weihnachtsmann', 'Weinachtsmann', 'Hund', 'Mund', 'ein Stern', 'Sterne', '']);
    const als = g.map((x) => x.sort().join(','));
    expect(als).toContain('0,1');
    expect(als).toContain('4,5');
    expect(als).toContain('2');
    expect(als).toContain('3');
    expect(g.flat()).not.toContain(6);
  });
  it('Punkte: je Mitspieler mit demselben Begriff 1 Punkt, eigene Doppelungen zählen einmal', () => {
    const r = gleichAuswerten({
      a: ['Kugel', 'Stern', 'Lametta'],
      b: ['Kugeln', 'Stern', 'Engel'],
      c: ['die Kugel', 'Kerze', 'Stern'],
      d: ['Kugel', 'Kugeln', 'Zuckerstange'],
    });
    expect(r.punkte).toEqual({ a: 5, b: 5, c: 5, d: 3 });
    expect(r.gruppen[0].spieler.sort()).toEqual(['a', 'b', 'c', 'd']);
  });
  it('3 Runden: Begriffe bleiben bis zur Auflösung geheim, alle fertig = sofort auflösen, Platzwertung', () => {
    const { s, rng, t } = lobby(3, 0);
    const inner = s.mini!.inner as any;
    schreiben(s, 'h1', ['Kugel', 'Stern', 'Engel'], rng, t);
    // die anderen sehen nichts davon
    expect(JSON.stringify(viewForPlayer(s, 'h2', t.now)!.mini)).not.toContain('Engel');
    expect(JSON.stringify(viewForHost(s, t.now).mini)).not.toContain('Engel');
    expect(viewForPlayer(s, 'h1', t.now)!.mini!.inner.meineBegriffe).toEqual(['Kugel', 'Stern', 'Engel']);
    schreiben(s, 'h2', ['Kugeln', 'Lametta', 'Engel'], rng, t);
    expect(inner.stage).toBe('schreiben');
    schreiben(s, 'h3', ['Stern', 'Kerze', 'Lametta'], rng, t);
    expect(inner.stage).toBe('aufloesung');
    expect(inner.punkte).toEqual({ h1: 3, h2: 3, h3: 2 });
    // nach der Abgabe nichts mehr ändern
    schreiben(s, 'h3', ['X', 'Y', 'Z'], rng, t);
    expect(inner.punkte.h3).toBe(2);
    // Runde 2 und 3: niemand schreibt etwas – Zeit läuft ab
    advance(s, rng, t, 13000);
    expect(inner.runde).toBe(1);
    expect(inner.stage).toBe('schreiben');
    advance(s, rng, t, 2 * (40000 + 13000));
    expect(s.mini?.stage).toBe('ergebnis');
    const res = s.mini!.result!;
    expect(res.rows.map((r) => r.platz)).toEqual([1, 1, 3]);
    expect(res.rows.map((r) => r.bonus)).toEqual([5, 5, 3]);
    expect(res.karten!.sort()).toEqual(['h1', 'h2']);
  });
  it('Bots schreiben typische Antworten der Kategorie und das Spiel läuft durch', () => {
    const { s, rng, t } = lobby(1, 3);
    const inner = s.mini!.inner as any;
    const kat = () => GLEICH_KATEGORIEN.find((k) => k.kategorie === inner.kategorien[inner.runde])!;
    const erste = kat();
    for (let r = 0; r < 3; r++) {
      advance(s, rng, t, 30000);
      // Bots haben abgegeben, sie wählen nur aus den typischen Antworten
      const bots = s.players.filter((p) => p.bot).map((p) => p.id);
      if (inner.stage === 'schreiben') {
        expect(bots.every((id) => inner.fertig.includes(id))).toBe(true);
        for (const id of bots) for (const w of inner.begriffe[id]) expect(kat().antworten).toContain(w);
        schreiben(s, 'h1', kat().antworten.slice(0, 3), rng, t);
      }
      expect(inner.stage).toBe('aufloesung');
      expect(inner.punkte.h1).toBeGreaterThan(0);
      advance(s, rng, t, 13000);
    }
    expect(s.mini?.stage).toBe('ergebnis');
    const kat0 = erste;
    const lvl = gleichBotBegriffe(kat0.kategorie, 'schwer', seededRng(1));
    expect(lvl).toHaveLength(3);
    for (const w of lvl) expect(kat0.antworten.slice(0, 7)).toContain(w);
    expect(new Set(gleichBotBegriffe(kat0.kategorie, 'leicht', seededRng(2))).size).toBe(3);
  });
  it('Modus 1: Bonusfelder nach Platz (5, 4, 3 …), Gleichstand teilt sich den Platz', () => {
    expect(computeBonus({ kind: 'rang', scores: { a: 9, b: 4, c: 9, d: 1 } })).toEqual({ a: 5, b: 3, c: 5, d: 2 });
  });
});
