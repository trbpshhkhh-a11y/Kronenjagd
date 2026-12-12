import type { Avatar } from '../avatar';
import type { GameId } from '../games';
import type { DeckState } from '../deck';
import type { PoolState } from '../pools';
import type { MoveOption } from '../board';
import type { Team } from '../teams';
import type { TimerSettings, BotLevel } from './constants';
import type { MiniInner } from './minigames';

export interface Settings {
  kronenZumSieg: number;
  aktiveSpiele: GameId[];
  timer: TimerSettings;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  token: string;
  connected: boolean;
  disconnectedAt: number | null;
  kronen: number;
  bonus: number;
  pos: number;
  start: number;
  /** null = Mensch, sonst Schwierigkeit des Bots */
  bot: BotLevel | null;
  /** selbst gestaltete Spielfigur */
  avatar: Avatar;
  /** Ereigniskarten auf der Hand (nur der Spieler selbst sieht, welche) */
  hand: HandKarte[];
  /** muss beim nächsten Zug aussetzen (Karte „Aussetzen“) */
  aussetzen: boolean;
  /** Bot-Planung (nur Server-intern, wird nicht verschickt) */
  botAt: number | null;
  botSig: string | null;
}

export interface Crown {
  id: number;
  field: number;
  value: 1 | 2;
}

export type CardId = 'tausch' | 'sprung' | 'kronenNeu' | 'krone' | 'spielWahl' | 'zweiVor' | 'barrikade' | 'aussetzen' | 'klau';
export const CARDS: CardId[] = ['tausch', 'sprung', 'kronenNeu', 'krone', 'spielWahl', 'zweiVor', 'barrikade', 'aussetzen', 'klau'];

/** Eine Ereigniskarte auf der Hand. Feldersprung: das Zielfeld steht schon beim Ziehen fest. */
export interface HandKarte {
  id: string;
  card: CardId;
  ziel?: number;
}
export const CARD_TEXT: Record<CardId, { titel: string; text: string }> = {
  tausch: { titel: 'Spielertausch', text: 'Du darfst die Position mit einem Mitspieler deiner Wahl tauschen – musst aber nicht.' },
  sprung: { titel: 'Feldersprung', text: 'Springe auf Feld' },
  kronenNeu: { titel: 'Kronen neu platzieren', text: 'Beide Kronen werden neu ausgelost.' },
  krone: { titel: '1x Krone', text: 'Du bekommst sofort einen Kronenpunkt!' },
  spielWahl: { titel: 'Spiel aussuchen', text: 'Du darfst ein Minispiel aussuchen. Es wird sofort gespielt.' },
  zweiVor: { titel: '2 Felder vor', text: 'Du darfst 2 Felder weiter nach vorne gehen.' },
  barrikade: { titel: 'Barrikade', text: 'Stell die Barrikade zwischen zwei Felder. Dort kommt niemand vorbei!' },
  aussetzen: { titel: 'Aussetzen', text: 'Wähle einen Mitspieler: Er muss beim nächsten Mal aussetzen.' },
  klau: { titel: 'Kronenklau', text: 'Klaue einem Mitspieler eine Krone!' },
};

export interface MiniWrapper {
  game: GameId;
  stage: 'auslosung' | 'teams' | 'bereit' | 'spiel' | 'ergebnis';
  until: number | null;
  teams: Team<string>[];
  ready: string[];
  chosenBy: string | null;
  inner: MiniInner | null;
  result: MiniResult | null;
}

export interface MiniResultRow {
  label: string;
  members: string[];
  punkte: number;
  bonus: number;
  /** Platz (bei den Online-Spielen mit Platz-Wertung) */
  platz?: number;
  /** Anzeige statt „x Punkte“, z. B. „Reihe 23“ */
  anzeige?: string;
}
export interface MiniResult {
  bonus: Record<string, number>;
  rows: MiniResultRow[];
  /** Erster Platz: diese Spieler (IDs) bekommen eine Ereigniskarte auf die Hand */
  karten?: string[];
}

export type Phase =
  | { k: 'lobby' }
  | { k: 'intro'; until: number }
  | { k: 'wuerfeln' }
  | { k: 'gewuerfelt'; wurf: number; bonus: number; total: number; until: number }
  /** karte = Bewegung durch eine Karte („2 Felder vor“): ohne Feldeffekte */
  | { k: 'richtung'; remaining: number; options: MoveOption[]; until: number; karte?: boolean }
  | { k: 'bewegen'; path: number[]; idx: number; remainingAfter: number; effects: boolean; nextAt: number; grund: 'zug' | 'plus2' | 'minus2' | 'bonus' }
  /** Bonusrunde: dieser Spieler darf gleich seine Bonusfelder gehen */
  | { k: 'bonusStart'; id: string; schritte: number; until: number }
  | { k: 'karteZiehen'; until: number }
  /** Karte gezogen: kommt verdeckt auf die Hand – nur der Spieler selbst sieht sie (über die ID in seiner Hand) */
  | { k: 'karteGezogen'; until: number; karteId: string }
  | { k: 'karte'; card: CardId; stage: 'zeigen' | 'wahl' | 'fertig'; until: number; ziel?: number; info?: string; /** true = gelbes Feld statt Ereigniskarte */ feld?: boolean; /** freiwillig nicht getauscht / keine Barrikade gebaut */ verzichtet?: boolean; /** Barrikade: wo sie neu aufgebaut wurde */ kante?: [number, number]; /** von der Hand ausgespielt */ ausHand?: boolean }
  | { k: 'minispiel' }
  | { k: 'sieg'; winner: string };

export interface Toast {
  seq: number;
  text: string;
  kind: 'krone' | 'info' | 'feld';
}

export interface GameState {
  code: string;
  version: number;
  settings: Settings;
  players: Player[];
  order: string[];
  turn: number;
  crowns: Crown[];
  crownSeq: number;
  phase: Phase;
  mini: MiniWrapper | null;
  cardDeck: DeckState;
  gameDeck: DeckState;
  pools: PoolState;
  toast: Toast | null;
  started: boolean;
  lastActivity: number;
  /** Ist gerade ein Hauptscreen verbunden? */
  hostConnected: boolean;
  /** true = Lobby wurde von einem Hauptscreen erstellt (der dann die Lobby leitet) */
  screenMode: boolean;
  /** Spieler, der die Lobby leitet (wenn kein Hauptscreen leitet) */
  leaderId: string | null;
  /** Zähler der Züge (für eindeutige Bot-Entscheidungen) */
  turnNo: number;
  /** Felder, die im aktuellen Zug betreten wurden (inkl. Start) */
  trail: number[];
  /** Barrikade zwischen zwei Nachbarfeldern (dort kommt niemand vorbei), null = keine */
  barrikade: [number, number] | null;
  /** fortlaufende Nummer für Handkarten-IDs */
  kartenSeq: number;
  /** Zug (turnNo), in dem der aktuelle Spieler schon eine Karte ausgespielt hat */
  ausgespieltIm: number | null;
  /** Eine Handkarte wird gerade abgewickelt: danach würfelt derselbe Spieler */
  kartenZug: boolean;
  /**
   * Bonusrunde nach einem Minispiel: alle gehen nacheinander ihre Bonusfelder
   * (ab dem Spieler, der dran war). Sonderfelder ruhen in dieser Zeit.
   */
  bonusRunde: BonusRunde | null;
}

export interface BonusRunde {
  /** Zug-Index des Spielers, der vor dem Minispiel dran war */
  origin: number;
  /** wer noch Bonusfelder gehen darf (in dieser Reihenfolge) */
  queue: string[];
  /** wer gerade geht */
  mover: string | null;
  /** Minispiel kam von einer ausgespielten Karte: danach würfelt der Spieler, der sie gespielt hat */
  zurueck?: boolean;
}

export interface Ctx {
  rng: import('../rng').Rng;
  now: number;
}

export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
  }
}
