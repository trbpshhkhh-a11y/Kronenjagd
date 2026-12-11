/**
 * „Gleichgedacht“ (Modus 2): 3 Runden, je eine Kategorie. Jeder tippt 3 Begriffe ein.
 * Für jeden Mitspieler mit demselben Begriff gibt es 1 Punkt. Gleiche Begriffe erkennt der
 * Server selbst (Artikel, Mehrzahl, Umlaute, ein Tippfehler). Wertung: Bonusfelder nach Platz.
 */
import type { Impl, MCtx, MiniAction } from './minigames';
import type { MiniResult } from './types';
import { GameError } from './types';
import { drawGleich } from '../pools';
import { gleicheGruppen } from '../text';
import { groupRanking, rankBonus } from '../bonus';

export const GLEICH_RUNDEN = 3;
export const GLEICH_BEGRIFFE = 3;
/** so lange wird die Auflösung einer Runde gezeigt */
export const GLEICH_AUFLOESUNG_MS = 12000;

export interface GleichGruppe {
  /** angezeigter Begriff (die häufigste Schreibweise) */
  text: string;
  /** wer ihn aufgeschrieben hat (Spieler-IDs) */
  spieler: string[];
}

export interface GleichState {
  game: 'gleich';
  kategorien: string[];
  runde: number;
  stage: 'schreiben' | 'aufloesung';
  until: number;
  /** Spieler -> Begriffe der aktuellen Runde */
  begriffe: Record<string, string[]>;
  /** wer in dieser Runde schon abgegeben hat */
  fertig: string[];
  /** Auflösung der aktuellen Runde */
  gruppen: GleichGruppe[] | null;
  /** Punkte je Runde und gesamt */
  rundenPunkte: Record<string, number>;
  punkte: Record<string, number>;
  /** Spielzeit (Serverzeit), zu der jemand zuletzt Punkte bekam (Gleichstand: wer zuerst) */
  punkteAt: Record<string, number>;
  ende: boolean;
}

const ids = (c: MCtx) => c.teams.flatMap((t) => t.members);
const playerOf = (c: MCtx, id: string) => c.s.players.find((p) => p.id === id);
const nameOf = (c: MCtx, id: string) => {
  const p = playerOf(c, id);
  return p ? (p.bot ? '🤖 ' + p.name : p.name) : '?';
};
const aktiv = (c: MCtx) => ids(c).filter((id) => {
  const p = playerOf(c, id);
  return p && (p.bot || p.connected);
});
const schreibzeit = (c: MCtx) => (c.s.settings.timer.gleich ?? 40) * 1000;

/** Begriffe aller Spieler vergleichen: Gruppen gleicher Begriffe und Punkte je Spieler */
export function gleichAuswerten(begriffe: Record<string, string[]>): { gruppen: GleichGruppe[]; punkte: Record<string, number> } {
  const liste: { id: string; text: string }[] = [];
  for (const [id, bs] of Object.entries(begriffe)) for (const b of bs) if (b.trim()) liste.push({ id, text: b.trim() });
  const gruppen: GleichGruppe[] = gleicheGruppen(liste.map((x) => x.text)).map((idx) => {
    const spieler = [...new Set(idx.map((i) => liste[i].id))];
    // häufigste Schreibweise anzeigen
    const zaehl = new Map<string, number>();
    for (const i of idx) zaehl.set(liste[i].text, (zaehl.get(liste[i].text) ?? 0) + 1);
    const text = [...zaehl.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0];
    return { text, spieler };
  });
  gruppen.sort((a, b) => b.spieler.length - a.spieler.length || a.text.localeCompare(b.text, 'de'));
  const punkte: Record<string, number> = {};
  for (const id of Object.keys(begriffe)) punkte[id] = 0;
  // Pro Begriff (doppelt aufgeschrieben zählt einmal): 1 Punkt je Mitspieler mit demselben Begriff
  for (const g of gruppen) for (const id of g.spieler) punkte[id] = (punkte[id] ?? 0) + g.spieler.length - 1;
  return { gruppen, punkte };
}

function auswerten(st: GleichState, c: MCtx) {
  const alle: Record<string, string[]> = {};
  for (const id of ids(c)) alle[id] = (st.begriffe[id] ?? []).slice(0, GLEICH_BEGRIFFE);
  const { gruppen, punkte } = gleichAuswerten(alle);
  st.gruppen = gruppen;
  st.rundenPunkte = punkte;
  for (const [id, p] of Object.entries(punkte)) {
    st.punkte[id] = (st.punkte[id] ?? 0) + p;
    if (p > 0) st.punkteAt[id] = c.now;
  }
  st.stage = 'aufloesung';
  st.until = c.now + GLEICH_AUFLOESUNG_MS;
}

export const gleichImpl: Impl<GleichState> = {
  init(c) {
    const punkte: Record<string, number> = {};
    const punkteAt: Record<string, number> = {};
    for (const id of ids(c)) {
      punkte[id] = 0;
      punkteAt[id] = c.now;
    }
    return {
      game: 'gleich',
      kategorien: drawGleich(c.s.pools, c.rng, GLEICH_RUNDEN).map((k) => k.kategorie),
      runde: 0,
      stage: 'schreiben',
      until: c.now + schreibzeit(c),
      begriffe: {},
      fertig: [],
      gruppen: null,
      rundenPunkte: {},
      punkte,
      punkteAt,
      ende: false,
    };
  },
  action(st, pid, a: MiniAction, c) {
    if (!ids(c).includes(pid)) throw new GameError('Du spielst hier nicht mit.');
    if (a.k !== 'gleichBegriffe') throw new GameError('Ungültige Aktion');
    if (st.stage !== 'schreiben' || st.fertig.includes(pid)) return;
    if (!Array.isArray(a.begriffe) || a.begriffe.length > GLEICH_BEGRIFFE) throw new GameError('Ungültige Begriffe');
    st.begriffe[pid] = a.begriffe.map((x) => String(x ?? '').replace(/\s+/g, ' ').slice(0, 30));
    if (a.fertig) st.fertig.push(pid);
    // alle fertig: sofort auflösen
    if (aktiv(c).every((id) => st.fertig.includes(id))) auswerten(st, c);
  },
  tick(st, c) {
    if (st.ende) return false;
    if (st.stage === 'schreiben') {
      if (c.now < st.until) return false;
      auswerten(st, c);
      return true;
    }
    if (c.now < st.until) return false;
    if (st.runde + 1 >= st.kategorien.length) {
      st.ende = true;
      return true;
    }
    st.runde++;
    st.stage = 'schreiben';
    st.until = c.now + schreibzeit(c);
    st.begriffe = {};
    st.fertig = [];
    st.gruppen = null;
    st.rundenPunkte = {};
    return true;
  },
  done: (st) => st.ende,
  result(st, c): MiniResult {
    const list = ids(c);
    const groups = groupRanking(list, (a, b) => (st.punkte[b] ?? 0) - (st.punkte[a] ?? 0) || (st.punkteAt[a] ?? 0) - (st.punkteAt[b] ?? 0), (x) => x);
    const rb = rankBonus(groups);
    const bonus: Record<string, number> = {};
    const rows = groups.flat().map((id) => {
      bonus[id] = rb[id].bonus;
      const p = st.punkte[id] ?? 0;
      return { label: nameOf(c, id), members: [nameOf(c, id)], punkte: p, bonus: rb[id].bonus, platz: rb[id].place, anzeige: `${p} Punkte` };
    });
    return { bonus, rows };
  },
  host(st, c) {
    const aufgeloest = st.stage === 'aufloesung';
    return {
      game: 'gleich',
      stage: st.stage,
      until: st.until,
      runde: st.runde + 1,
      runden: st.kategorien.length,
      kategorie: st.kategorien[st.runde],
      abgegeben: st.fertig.map((id) => nameOf(c, id)),
      // Begriffe erst nach der Runde zeigen
      gruppen: aufgeloest && st.gruppen ? st.gruppen.map((g) => ({ text: g.text, anzahl: g.spieler.length, namen: g.spieler.map((id) => nameOf(c, id)) })) : null,
      tabelle: ids(c)
        .map((id) => ({ id, name: nameOf(c, id), punkte: st.punkte[id] ?? 0, runde: aufgeloest ? st.rundenPunkte[id] ?? 0 : null }))
        .sort((a, b) => b.punkte - a.punkte),
    };
  },
  player(st, pid, c) {
    const h = gleichImpl.host(st, c) as Record<string, unknown>;
    const meine = st.begriffe[pid] ?? [];
    const meineGruppen = st.stage === 'aufloesung' && st.gruppen ? st.gruppen.filter((g) => g.spieler.includes(pid)).map((g) => g.text) : [];
    return { ...h, ich: pid, meineBegriffe: meine, ichFertig: st.fertig.includes(pid), meineGruppen, meinePunkte: st.punkte[pid] ?? 0 };
  },
};
