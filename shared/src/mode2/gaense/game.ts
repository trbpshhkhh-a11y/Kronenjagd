/**
 * Gänsejagd – Server-Seite. Jedes Handy zeigt denselben Himmel (aus dem Startwert) und meldet
 * Würfe (Ort + Zeit) und Nachladen. Der Server rechnet jeden Treffer selbst nach, zählt die
 * Schneebälle mit, führt Timer und Rangliste und lässt Bots mitspielen.
 */
import type { Impl, MCtx, MiniAction } from '../minigames';
import type { MiniResult } from '../types';
import { GameError } from '../types';
import { randInt } from '../../rng';
import { groupRanking, rankBonus } from '../../bonus';
import { G_COUNTDOWN_MS, G_DAUER_MS, G_LADEN_MS, G_MAGAZIN, G_WURF_ABSTAND_MS, G_BREITE, trefferBei, vogelPunkte } from './welt';

export interface Jaeger {
  punkte: number;
  /** IDs der getroffenen Vögel */
  treffer: number[];
  wuerfe: number;
  magazin: number;
  /** ab dieser Spielzeit (ms) ist nachgeladen */
  geladenAb: number;
  letzterWurf: number;
  /** Serverzeit, zu der der Punktestand zuletzt stieg (Gleichstand: wer zuerst) */
  punkteAt: number;
  /** letzter Wurf (für die Live-Anzeige der anderen) */
  wurf: { x: number; y: number; t: number; vogel: number | null } | null;
}

export interface GaenseState {
  game: 'gaense';
  seed: number;
  stage: 'countdown' | 'laeuft' | 'ende';
  startAt: number;
  endAt: number;
  until: number;
  jaeger: Record<string, Jaeger>;
  /** Bots: ausgewürfelter Endstand */
  botZiel: Record<string, number>;
  lastSync: number;
  fertig: boolean;
}

const BOT_ZIEL = { leicht: [70, 150], mittel: [140, 230], schwer: [220, 330] } as const;
const ids = (c: MCtx) => c.teams.flatMap((t) => t.members);
const playerOf = (c: MCtx, id: string) => c.s.players.find((p) => p.id === id);
const nameOf = (c: MCtx, id: string) => {
  const p = playerOf(c, id);
  return p ? (p.bot ? '🤖 ' + p.name : p.name) : '?';
};

export const gaenseImpl: Impl<GaenseState> = {
  init(c) {
    const startAt = c.now + G_COUNTDOWN_MS;
    const jaeger: Record<string, Jaeger> = {};
    const botZiel: Record<string, number> = {};
    for (const id of ids(c)) {
      jaeger[id] = { punkte: 0, treffer: [], wuerfe: 0, magazin: G_MAGAZIN, geladenAb: 0, letzterWurf: -1e9, punkteAt: startAt, wurf: null };
      const lvl = playerOf(c, id)?.bot;
      if (lvl) botZiel[id] = randInt(c.rng, BOT_ZIEL[lvl][0], BOT_ZIEL[lvl][1]);
    }
    return { game: 'gaense', seed: randInt(c.rng, 1, 2 ** 30), stage: 'countdown', startAt, endAt: startAt + G_DAUER_MS, until: startAt, jaeger, botZiel, lastSync: c.now, fertig: false };
  },
  action(st, pid, a: MiniAction, c) {
    const j = st.jaeger[pid];
    if (!j) throw new GameError('Du spielst hier nicht mit.');
    if (st.stage !== 'laeuft' || c.now > st.endAt + 1500) return;
    const jetzt = c.now - st.startAt;
    if (a.k === 'laden') {
      const t = Math.max(0, Math.min(Number(a.t) || 0, jetzt + 1500));
      j.magazin = G_MAGAZIN;
      j.geladenAb = t + G_LADEN_MS;
      return;
    }
    if (a.k === 'wurf') {
      const x = Number(a.x), y = Number(a.y), t = Number(a.t);
      if (![x, y, t].every(Number.isFinite) || x < -1 || x > G_BREITE + 1 || y < -0.5 || y > 1.5) throw new GameError('Ungültiger Wurf');
      // Zeit muss plausibel sein: im Spiel, nicht aus der Zukunft, nicht zu schnell hintereinander, geladen
      if (t < 0 || t > G_DAUER_MS || t > jetzt + 1500 || t < j.letzterWurf + G_WURF_ABSTAND_MS) return;
      if (t < j.geladenAb || j.magazin <= 0) return;
      j.magazin--;
      j.letzterWurf = t;
      j.wuerfe++;
      const v = trefferBei(st.seed, x, y, t, new Set(j.treffer));
      j.wurf = { x, y, t, vogel: v?.id ?? null };
      if (v) {
        j.treffer.push(v.id);
        j.punkte += vogelPunkte(v);
        j.punkteAt = c.now;
      }
      return;
    }
    throw new GameError('Ungültige Aktion');
  },
  tick(st, c) {
    if (st.stage === 'countdown') {
      if (c.now < st.startAt) return false;
      st.stage = 'laeuft';
      st.lastSync = c.now;
      return true;
    }
    if (st.stage === 'laeuft') {
      // Bots treffen gleichmäßig über die Zeit verteilt (in Schritten wie echte Gänse)
      const f = Math.min(1, (c.now - st.startAt) / G_DAUER_MS);
      for (const [id, ziel] of Object.entries(st.botZiel)) {
        const j = st.jaeger[id];
        const soll = Math.floor((ziel * f) / 5) * 5;
        if (soll > j.punkte) {
          j.punkte = soll;
          j.punkteAt = c.now;
        }
      }
      if (c.now >= st.endAt) {
        st.stage = 'ende';
        st.until = c.now + 3500;
        return true;
      }
      // etwa einmal pro Sekunde den vollen Stand verschicken (Rangliste)
      if (c.now - st.lastSync >= 1000) {
        st.lastSync = c.now;
        return true;
      }
      return false;
    }
    if (c.now >= st.until && !st.fertig) {
      st.fertig = true;
      return true;
    }
    return false;
  },
  done: (st) => st.fertig,
  result(st, c): MiniResult {
    const list = ids(c);
    const groups = groupRanking(list, (a, b) => st.jaeger[b].punkte - st.jaeger[a].punkte || st.jaeger[a].punkteAt - st.jaeger[b].punkteAt, (x) => x);
    const rb = rankBonus(groups);
    const bonus: Record<string, number> = {};
    const rows = groups.flat().map((id) => {
      bonus[id] = rb[id].bonus;
      const p = st.jaeger[id].punkte;
      return { label: nameOf(c, id), members: [nameOf(c, id)], punkte: p, bonus: rb[id].bonus, platz: rb[id].place, anzeige: `${p} Punkte` };
    });
    return { bonus, rows };
  },
  host(st, c) {
    return {
      game: 'gaense',
      stage: st.stage,
      seed: st.seed,
      startAt: st.startAt,
      endAt: st.endAt,
      until: st.until,
      jaeger: ids(c).map((id) => {
        const p = playerOf(c, id);
        const j = st.jaeger[id];
        return { id, name: nameOf(c, id), color: p?.color ?? '#999', bot: !!p?.bot, punkte: j.punkte, treffer: j.treffer.length, wuerfe: j.wuerfe };
      }),
    };
  },
  player(st, pid, c) {
    const j = st.jaeger[pid];
    return { ...(gaenseImpl.host(st, c) as object), me: pid, meineTreffer: j ? [...j.treffer] : [], magazin: j?.magazin ?? G_MAGAZIN, geladenAb: j?.geladenAb ?? 0 };
  },
};
