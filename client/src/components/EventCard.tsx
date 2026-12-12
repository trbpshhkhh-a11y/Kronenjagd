import { useEffect, useState } from 'react';
import { CARD_TEXT, CardId } from '@kronen/shared';
import { CrownSvg, CircleArrowsSvg } from './icons';
import { FieldBadge } from './ui';
import { BarrikadeSeite } from './Barrikade';

/** Rückseite einer Ereigniskarte – wie die ?!-Karte in der Mitte des Spielbretts */
function CardBack({ feld }: { feld?: boolean }) {
  return (
    <div className={`ev-face ev-back ${feld ? 'feld' : ''}`}>
      <span className="ev-star s1">★</span>
      <span className="ev-star s2">★</span>
      <span className="ev-star s3">★</span>
      <span className="ev-star s4">★</span>
      {feld ? <CircleArrowsSvg size="55%" /> : <span className="ev-qm">?!</span>}
    </div>
  );
}

/** Symbol „Aussetzen“: Würfel mit rotem Verbotsschild */
export function AussetzenIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden>
      <rect x="18" y="18" width="64" height="64" rx="12" fill="#fffaf0" stroke="#2b1a10" strokeWidth="4" />
      {[[34, 34], [66, 34], [50, 50], [34, 66], [66, 66]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="#2b1a10" />)}
      <circle cx="50" cy="50" r="42" fill="none" stroke="#c62828" strokeWidth="9" />
      <path d="M21 79 L79 21" stroke="#c62828" strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}

/** Symbol „Kronenklau“: Krone wandert in einen Beutel */
export function KlauIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 120 100" className={className} style={style} aria-hidden>
      <g transform="translate(4 14) rotate(-14 30 30)">
        <path d="M6 50 L3 14 L20 31 L33 6 L46 31 L63 14 L60 50 Z" fill="#f2b134" stroke="#7a4e08" strokeWidth="3.5" strokeLinejoin="round" />
        <rect x="6" y="46" width="54" height="11" rx="3" fill="#e09a1f" stroke="#7a4e08" strokeWidth="3.5" />
        <circle cx="33" cy="36" r="5" fill="#c62828" />
      </g>
      <path d="M58 24 Q86 4 98 40" fill="none" stroke="#2b1a10" strokeWidth="4" strokeDasharray="6 5" strokeLinecap="round" />
      <path d="M90 36 L99 46 L104 32 Z" fill="#2b1a10" />
      <path d="M80 60 Q78 50 92 49 Q106 50 104 60 L110 90 Q92 98 74 90 Z" fill="#8a5129" stroke="#3b2112" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M82 58 Q92 64 102 58" fill="none" stroke="#3b2112" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M86 76 l6 -6 l6 6 l-6 6 z" fill="#ffd970" stroke="#7a4e08" strokeWidth="2" />
    </svg>
  );
}

/** Kleines Symbol einer Karte (für Hand und Karte) */
export function KartenSymbol({ card, ziel }: { card: CardId; ziel?: number }) {
  switch (card) {
    case 'sprung':
      return ziel ? <FieldBadge n={ziel} size="lg" showIcon={false} /> : <span className="ev-emoji">⤴</span>;
    case 'krone':
      return <CrownSvg size="70%" />;
    case 'kronenNeu':
      return (
        <span style={{ display: 'flex', gap: '0.3em', width: '80%' }}>
          <CrownSvg size="50%" />
          <CrownSvg size="50%" big />
        </span>
      );
    case 'tausch':
      return <span className="ev-emoji">🔄</span>;
    case 'spielWahl':
      return <span className="ev-emoji">🎮</span>;
    case 'zweiVor':
      return <span className="ev-plus2">+2</span>;
    case 'barrikade':
      return <BarrikadeSeite className="ev-barrikade" />;
    case 'aussetzen':
      return <AussetzenIcon className="ev-aussetzen" />;
    case 'klau':
      return <KlauIcon className="ev-klau" />;
  }
}

/** Kleine Handkarte (Vorderseite) zum Antippen */
export function HandKarteMini({ card, ziel, onClick, aktiv }: { card: CardId; ziel?: number; onClick?: () => void; aktiv?: boolean }) {
  return (
    <button className={`hk ${aktiv ? 'aktiv' : ''}`} onClick={onClick} title={CARD_TEXT[card].titel}>
      <span className="hk-titel">{CARD_TEXT[card].titel}</span>
      <span className="hk-icon"><KartenSymbol card={card} ziel={ziel} /></span>
    </button>
  );
}

/** Große Vorderseite einer Karte (z. B. im Fenster der Kartenhand) */
export function KarteGross({ card, ziel, width = 200 }: { card: CardId; ziel?: number; width?: number }) {
  return (
    <div className="ev-gross" style={{ ['--w' as string]: `${width}px` } as React.CSSProperties}>
      <div className="ev-card ev-inner flipped">
        <CardFront card={card} ziel={ziel} />
      </div>
    </div>
  );
}

function CardFront({ card, feld, ziel, info }: { card: CardId; feld?: boolean; ziel?: number; info?: string }) {
  const c = CARD_TEXT[card];
  const titel = feld ? 'Gelbes Feld' : c.titel;
  const text = feld ? 'Du darfst die Position mit einem Mitspieler tauschen – musst aber nicht.' : c.text;
  return (
    <div className={`ev-face ev-front ${feld ? 'feld' : ''}`}>
      <span className="ev-corner tl">?!</span>
      <span className="ev-corner br">?!</span>
      <div className="ev-title">{titel}</div>
      <div className="ev-icon">
        <KartenSymbol card={card} ziel={ziel} />
      </div>
      <div className="ev-text">
        {text}
        {card === 'sprung' && ziel ? ` ${ziel}!` : ''}
        {info ? <div className="ev-info">↔ {info}</div> : null}
      </div>
    </div>
  );
}

/**
 * Ereigniskarte mit Kartenanimation: Die oberste Karte wird vom Stapel gezogen,
 * fliegt in die Mitte, wird größer und dreht sich um.
 */
export function EventCardScene({
  card, feld, ziel, info, width = 340, drawing, onDeckClick, deckHint, ohneStapel,
}: {
  /** Karte kommt von der Hand (kein Stapel daneben) */
  ohneStapel?: boolean;
  card: CardId | null;
  feld?: boolean;
  ziel?: number;
  info?: string;
  width?: number;
  /** Stapel anzeigen und auf das Ziehen warten */
  drawing?: boolean;
  onDeckClick?: () => void;
  deckHint?: string;
}) {
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    if (!card) return setFlipped(false);
    const t = setTimeout(() => setFlipped(true), feld ? 500 : 1100);
    return () => clearTimeout(t);
  }, [card, feld]);
  const style = { ['--w' as string]: `${width}px` } as React.CSSProperties;
  return (
    <div className={`ev-scene ${feld || ohneStapel ? 'feld' : ''}`} style={style}>
      {!feld && !ohneStapel && (
        <button className={`ev-deck ${drawing ? 'waiting' : ''}`} onClick={onDeckClick} disabled={!onDeckClick} aria-label="Karte ziehen">
          {[3, 2, 1].map((i) => (
            <div key={i} className="ev-card ev-stacked" style={{ transform: `translate(${i * 4}px, ${i * -4}px) rotate(${(i - 2) * 2}deg)` }}>
              <CardBack />
            </div>
          ))}
          {drawing && (
            <div className="ev-card ev-top">
              <CardBack />
            </div>
          )}
          {deckHint && <span className="ev-hint">{deckHint}</span>}
        </button>
      )}
      {card && (
        <div className={`ev-drawn ${feld ? 'pop' : ''}`} key={card + (ziel ?? '')}>
          <div className="ev-glow" />
          <div className={`ev-card ev-inner ${flipped ? 'flipped' : ''}`}>
            <CardBack feld={feld} />
            <CardFront card={card} feld={feld} ziel={ziel} info={info} />
          </div>
          {flipped && (
            <div className="ev-sparkles" aria-hidden>
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} style={{ ['--a' as string]: `${i * 36}deg`, animationDelay: `${(i % 3) * 0.08}s` }}>✦</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
