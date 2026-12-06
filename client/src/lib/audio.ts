/**
 * Ton im Browser (Web Audio): gemeinsamer Ton-Kontext, Freischalten nach der ersten Berührung
 * (auch iPhone mit Lautlos-Schalter) und kleine, selbst erzeugte Geräusche für die Spiele.
 */
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();

function audio(): AudioContext | null {
  if (ctx && ctx.state !== 'closed') return ctx;
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  // iPhone/iPad (ab iOS 17): Ton auch bei eingeschaltetem Lautlos-Schalter abspielen
  try {
    const as = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (as) as.type = 'playback';
  } catch {
    /* nicht unterstützt */
  }
  ctx = new C();
  ctx.onstatechange = () => listeners.forEach((f) => f());
  return ctx;
}

/**
 * Ältere iPhones: Web-Ton bleibt bei Lautlos-Schalter stumm. Ein leiser, endlos laufender
 * <audio>-Ton (gestartet bei einer Berührung) schaltet auf „Medien“ um – dann hört man alles.
 */
let stillerTon: HTMLAudioElement | null = null;
function stillerTonAn() {
  if (stillerTon || typeof Audio === 'undefined') return;
  try {
    const sr = 8000, n = sr / 2;
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const w = (o: number, t: string) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    const el = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
    el.loop = true;
    el.setAttribute('playsinline', '');
    el.play().then(() => (stillerTon = el)).catch(() => {});
  } catch {
    /* egal */
  }
}

/** Ton freischalten (Browser erlauben Ton erst nach einer Berührung) */
export function unlockAudio() {
  const c = audio();
  if (!c) return;
  if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) stillerTonAn();
  if (c.state === 'running') return;
  c.resume().catch(() => {});
  try {
    // iOS: ein stiller Ton innerhalb der Berührung schaltet frei
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch {
    /* egal */
  }
}

/** Nach Bildschirmsperre / App-Wechsel den Ton wieder aufnehmen */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  });
}

export const audioBereit = () => !!ctx && ctx.state === 'running';
export function onAudioState(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** gemeinsamer Ton-Kontext */
export const audioContext = () => audio();

/**
 * Kurzes Geräusch, selbst erzeugt (keine Aufnahmen): Ton mit Tonhöhenverlauf oder Rauschen.
 * freq/bis = Tonhöhe am Anfang/Ende in Hz, dauer in s, typ 'rauschen' für Plopp/Puff.
 */
export function geraeusch(o: { freq?: number; bis?: number; dauer?: number; typ?: OscillatorType | 'rauschen'; laut?: number }) {
  const c = audio();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime;
  const dauer = o.dauer ?? 0.15;
  const gain = c.createGain();
  gain.gain.setValueAtTime(o.laut ?? 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dauer);
  gain.connect(c.destination);
  if (o.typ === 'rauschen') {
    const n = Math.floor(c.sampleRate * dauer);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.freq ?? 1800;
    src.connect(f).connect(gain);
    src.start(t);
    return;
  }
  const osc = c.createOscillator();
  osc.type = (o.typ as OscillatorType) ?? 'sine';
  osc.frequency.setValueAtTime(o.freq ?? 440, t);
  if (o.bis) osc.frequency.exponentialRampToValueAtTime(o.bis, t + dauer);
  osc.connect(gain);
  osc.start(t);
  osc.stop(t + dauer + 0.02);
}
