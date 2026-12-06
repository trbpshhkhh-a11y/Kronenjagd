/**
 * Gänsejagd (Online-Minispiel): Über einen Winterhimmel fliegen Gänse in drei Entfernungen,
 * man wirft per Antippen Schneebälle. Alle Geräte berechnen denselben Himmel aus dem Startwert;
 * Treffer werden sofort angezeigt und vom Server nachgerechnet.
 */
import { useEffect, useRef, useState } from 'react';
import type { HostView, PlayerView } from '@kronen/shared';
import { himmel, vogelPos, vogelGroesse, vogelPunkte, trefferBei, Vogel, G_BREITE, G_DAUER_MS, G_FLUG_MS, G_LADEN_MS, G_MAGAZIN, G_WURF_ABSTAND_MS } from '@kronen/shared';
import { serverNow } from '../../lib/clock';
import { geraeusch, unlockAudio } from '../../lib/audio';
import { subscribeRt } from '../rtBus';
import { useGameLock, vibrate } from '../../components/Joystick';
import { Countdown, useServerTime } from './Countdown';
import { RotateHint, useViewport } from '../common';

type Send = (m: any) => void;
const act = (send: Send, a: any) => send({ t: 'act', a: { t: 'mini', a } });

interface JaegerView {
  id: string;
  name: string;
  color: string;
  bot: boolean;
  punkte: number;
  treffer: number;
  wuerfe: number;
}

/* ------------------------------------------------------------------ */
/* Szene (Canvas)                                                      */
/* ------------------------------------------------------------------ */

interface Wurf { x: number; y: number; t: number; farbe: string; eigen: boolean }
interface Popup { x: number; y: number; t: number; text: string; farbe: string }
interface Feder { x: number; y: number; vx: number; vy: number; t: number; rot: number }

class GaenseSzene {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  seed: number;
  startAt: number;
  voegel: Vogel[];
  /** eigene Treffer: Vogel-ID -> Spielzeit des Treffers (fällt dann herunter) */
  getroffen = new Map<number, number>();
  wuerfe: Wurf[] = [];
  popups: Popup[] = [];
  federn: Feder[] = [];
  zielkreuz: { x: number; y: number } | null = null;
  bg: HTMLCanvasElement | null = null;
  bgKey = '';
  s = 1;
  ox = 0;
  oy = 0;
  flocken: { x: number; y: number; r: number; v: number }[];

  constructor(cv: HTMLCanvasElement, seed: number, startAt: number) {
    this.cv = cv;
    this.ctx = cv.getContext('2d')!;
    this.seed = seed;
    this.startAt = startAt;
    this.voegel = himmel(seed);
    let z = seed % 9973;
    const r = () => ((z = (z * 9301 + 49297) % 233280) / 233280);
    this.flocken = Array.from({ length: 70 }, () => ({ x: r() * (G_BREITE + 1) - 0.5, y: r(), r: 0.002 + r() * 0.004, v: 0.02 + r() * 0.04 }));
  }

  /** Bildschirm -> Welt */
  welt(px: number, py: number) {
    return { x: (px - this.ox) / this.s, y: (py - this.oy) / this.s };
  }

  groesse() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) {
      this.cv.width = Math.round(w * dpr);
      this.cv.height = Math.round(h * dpr);
    }
    // 16:9-Welt ganz zeigen, links/rechts geht der Himmel weiter
    this.s = Math.min(w / G_BREITE, h) * dpr;
    this.ox = (w * dpr - G_BREITE * this.s) / 2;
    this.oy = (h * dpr - this.s) / 2;
    return { w: w * dpr, h: h * dpr, dpr };
  }

  /** Hintergrund (Himmel, Berge, Wald, Schneehügel) einmal pro Größe zeichnen */
  hintergrund(w: number, h: number) {
    const key = `${w}x${h}`;
    if (this.bg && this.bgKey === key) return this.bg;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0e1d45');
    sky.addColorStop(0.45, '#2b4f8f');
    sky.addColorStop(0.72, '#9d8fb8');
    sky.addColorStop(0.86, '#f0b27a');
    sky.addColorStop(1, '#f6d3a6');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(this.ox, this.oy);
    g.scale(this.s, this.s);
    // Sterne
    let z = 1234;
    const r = () => ((z = (z * 9301 + 49297) % 233280) / 233280);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const x = r() * (G_BREITE + 2) - 1, y = r() * 0.42;
      g.globalAlpha = 0.3 + r() * 0.7;
      g.beginPath();
      g.arc(x, y, 0.0015 + r() * 0.0025, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // Mond
    const mx = G_BREITE * 0.82, my = 0.14;
    const glow = g.createRadialGradient(mx, my, 0.02, mx, my, 0.16);
    glow.addColorStop(0, 'rgba(255,248,220,0.55)');
    glow.addColorStop(1, 'rgba(255,248,220,0)');
    g.fillStyle = glow;
    g.fillRect(mx - 0.2, my - 0.2, 0.4, 0.4);
    g.fillStyle = '#fff6dc';
    g.beginPath();
    g.arc(mx, my, 0.045, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(214,200,160,0.55)';
    for (const [dx, dy, rr] of [[-0.012, -0.01, 0.008], [0.014, 0.008, 0.006], [0.004, 0.02, 0.005]]) {
      g.beginPath();
      g.arc(mx + dx, my + dy, rr, 0, Math.PI * 2);
      g.fill();
    }
    // Berge (weit)
    g.fillStyle = '#7d86b8';
    g.beginPath();
    g.moveTo(-1, 0.8);
    for (let x = -1; x <= G_BREITE + 1; x += 0.12) g.lineTo(x, 0.66 + Math.sin(x * 5.3) * 0.05 + Math.sin(x * 13.1) * 0.02);
    g.lineTo(G_BREITE + 1, 1);
    g.lineTo(-1, 1);
    g.fill();
    // Schnee auf den Bergen
    g.fillStyle = 'rgba(240,244,255,0.75)';
    for (let x = -1; x <= G_BREITE + 1; x += 0.12) {
      const y = 0.66 + Math.sin(x * 5.3) * 0.05 + Math.sin(x * 13.1) * 0.02;
      if (Math.sin(x * 5.3) < -0.4) {
        g.beginPath();
        g.moveTo(x - 0.035, y + 0.025);
        g.lineTo(x, y - 0.004);
        g.lineTo(x + 0.035, y + 0.025);
        g.fill();
      }
    }
    // Tannenwald (mittel)
    const tanne = (x: number, y: number, hh: number, farbe: string, schnee: boolean) => {
      g.fillStyle = farbe;
      for (let k = 0; k < 3; k++) {
        const yy = y - hh * (0.3 + k * 0.28), bw = hh * (0.42 - k * 0.1);
        g.beginPath();
        g.moveTo(x - bw, yy + hh * 0.32);
        g.lineTo(x, yy - hh * 0.12);
        g.lineTo(x + bw, yy + hh * 0.32);
        g.fill();
        if (schnee) {
          g.fillStyle = 'rgba(245,250,255,0.9)';
          g.beginPath();
          g.moveTo(x - bw * 0.45, yy + hh * 0.08);
          g.lineTo(x, yy - hh * 0.12);
          g.lineTo(x + bw * 0.45, yy + hh * 0.08);
          g.fill();
          g.fillStyle = farbe;
        }
      }
      g.fillRect(x - hh * 0.04, y - hh * 0.05, hh * 0.08, hh * 0.08);
    };
    for (let x = -1; x <= G_BREITE + 1; x += 0.045) tanne(x + Math.sin(x * 31) * 0.01, 0.83 + Math.sin(x * 7) * 0.012, 0.07 + (Math.sin(x * 17) + 1) * 0.02, '#23415a', false);
    // Schneehügel (vorne)
    const hug = g.createLinearGradient(0, 0.82, 0, 1);
    hug.addColorStop(0, '#f4f8ff');
    hug.addColorStop(1, '#c9d8f0');
    g.fillStyle = hug;
    g.beginPath();
    g.moveTo(-1, 1.2);
    for (let x = -1; x <= G_BREITE + 1; x += 0.05) g.lineTo(x, 0.86 + Math.sin(x * 2.2 + 0.6) * 0.035 + Math.sin(x * 6.4) * 0.01);
    g.lineTo(G_BREITE + 1, 1.2);
    g.fill();
    // Hütte mit Licht
    const hx = G_BREITE * 0.12, hy = 0.865;
    g.fillStyle = '#6b3f22';
    g.fillRect(hx - 0.06, hy - 0.07, 0.12, 0.07);
    g.fillStyle = '#f4f8ff';
    g.beginPath();
    g.moveTo(hx - 0.075, hy - 0.065);
    g.lineTo(hx, hy - 0.12);
    g.lineTo(hx + 0.075, hy - 0.065);
    g.fill();
    g.fillStyle = '#ffcf6b';
    g.fillRect(hx - 0.035, hy - 0.05, 0.022, 0.02);
    g.fillRect(hx + 0.013, hy - 0.05, 0.022, 0.02);
    // vordere Tannen
    for (const x of [G_BREITE * 0.3, G_BREITE * 0.68, G_BREITE * 0.93, -0.3, G_BREITE + 0.3]) tanne(x, 0.93, 0.16, '#1d4a33', true);
    g.restore();
    this.bg = c;
    this.bgKey = key;
    return c;
  }

  wurf(x: number, y: number, t: number, farbe: string, eigen: boolean, vogel: Vogel | null) {
    this.wuerfe.push({ x, y, t, farbe, eigen });
    if (this.wuerfe.length > 40) this.wuerfe.shift();
    if (vogel) {
      const pos = vogelPos(vogel, t + G_FLUG_MS);
      const p = vogelPunkte(vogel);
      if (pos) this.popups.push({ x: pos.x, y: pos.y, t: t + G_FLUG_MS, text: p > 0 ? `+${p}` : `${p}`, farbe: p < 0 ? '#ff5252' : eigen ? '#ffe082' : farbe });
      if (eigen && pos) {
        this.getroffen.set(vogel.id, t + G_FLUG_MS);
        for (let i = 0; i < 9; i++) this.federn.push({ x: pos.x, y: pos.y, vx: (Math.random() - 0.5) * 0.25, vy: -Math.random() * 0.2, t: t + G_FLUG_MS, rot: Math.random() * 6 });
      }
    }
  }

  zeichnen(spielzeit: number) {
    const { w, h } = this.groesse();
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.hintergrund(w, h), 0, 0);
    ctx.setTransform(this.s, 0, 0, this.s, this.ox, this.oy);
    const t = spielzeit;
    // Vögel: weit weg zuerst
    const sichtbar = this.voegel.filter((v) => t >= v.start - 100 && t <= v.start + v.dauer + 2000);
    sichtbar.sort((a, b) => a.tiefe - b.tiefe);
    for (const v of sichtbar) {
      const hit = this.getroffen.get(v.id);
      if (hit !== undefined && t > hit) {
        const dt = (t - hit) / 1000;
        if (dt > 1.8) continue;
        const pos = vogelPos(v, hit) ?? { x: 0, y: 0 };
        const x = pos.x + (v.rechts ? 1 : -1) * dt * 0.08;
        const y = pos.y + dt * dt * 0.9;
        ctx.globalAlpha = Math.max(0, 1 - dt / 1.8);
        vogelMalen(ctx, v, x, y, hit, dt * 7, true);
        ctx.globalAlpha = 1;
        // Schwindel-Sterne
        if (dt < 1.2) {
          ctx.fillStyle = '#ffe082';
          ctx.font = `${vogelGroesse(v) * 0.35}px sans-serif`;
          for (let k = 0; k < 3; k++) {
            const a = dt * 8 + (k * Math.PI * 2) / 3;
            ctx.fillText('✦', x + Math.cos(a) * vogelGroesse(v) * 0.3, y - vogelGroesse(v) * 0.3 + Math.sin(a) * vogelGroesse(v) * 0.1);
          }
        }
        continue;
      }
      const pos = vogelPos(v, t);
      if (!pos) continue;
      vogelMalen(ctx, v, pos.x, pos.y, t, 0, false);
    }
    // Federn
    for (const f of this.federn) {
      const dt = (t - f.t) / 1000;
      if (dt < 0 || dt > 1.6) continue;
      ctx.save();
      ctx.globalAlpha = 1 - dt / 1.6;
      ctx.translate(f.x + f.vx * dt, f.y + f.vy * dt + dt * dt * 0.12);
      ctx.rotate(f.rot + dt * 3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.012, 0.004, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    this.federn = this.federn.filter((f) => t - f.t < 1600);
    // Schneebälle und Einschläge
    for (const wu of this.wuerfe) {
      const dt = t - wu.t;
      if (dt < 0 || dt > 700) continue;
      if (dt < G_FLUG_MS) {
        const k = dt / G_FLUG_MS;
        const sx = G_BREITE / 2 + (wu.x - G_BREITE / 2) * k, sy = 1.05 + (wu.y - 1.05) * k - Math.sin(k * Math.PI) * 0.06;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = wu.eigen ? 'rgba(80,110,160,0.7)' : wu.farbe;
        ctx.lineWidth = 0.004;
        ctx.beginPath();
        ctx.arc(sx, sy, 0.022 - k * 0.01, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const k = (dt - G_FLUG_MS) / (700 - G_FLUG_MS);
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = wu.eigen ? '#ffffff' : wu.farbe;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(wu.x + Math.cos(a) * k * 0.05, wu.y + Math.sin(a) * k * 0.05, 0.007 * (1 - k * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    // Punkte-Anzeigen
    for (const p of this.popups) {
      const dt = (t - p.t) / 1000;
      if (dt < 0 || dt > 1.1) continue;
      ctx.globalAlpha = 1 - dt / 1.1;
      ctx.font = `bold ${0.055}px "Fraunces Variable", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 0.008;
      ctx.strokeStyle = 'rgba(20,10,5,0.7)';
      ctx.strokeText(p.text, p.x, p.y - dt * 0.12);
      ctx.fillStyle = p.farbe;
      ctx.fillText(p.text, p.x, p.y - dt * 0.12);
      ctx.globalAlpha = 1;
    }
    this.popups = this.popups.filter((p) => t - p.t < 1100);
    // Schneeflocken
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (const f of this.flocken) {
      const y = (f.y + (t / 1000) * f.v) % 1.05;
      const x = f.x + Math.sin(t / 1300 + f.y * 10) * 0.02;
      ctx.beginPath();
      ctx.arc(x, y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Zielkreuz (Maus)
    if (this.zielkreuz) {
      const { x, y } = this.zielkreuz;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 0.004;
      ctx.beginPath();
      ctx.arc(x, y, 0.03, 0, Math.PI * 2);
      ctx.moveTo(x - 0.045, y);
      ctx.lineTo(x - 0.015, y);
      ctx.moveTo(x + 0.015, y);
      ctx.lineTo(x + 0.045, y);
      ctx.moveTo(x, y - 0.045);
      ctx.lineTo(x, y - 0.015);
      ctx.moveTo(x, y + 0.015);
      ctx.lineTo(x, y + 0.045);
      ctx.stroke();
    }
  }
}

/** Einen Vogel zeichnen (Welt-Einheiten). schwindel = Drehung beim Herunterfallen */
function vogelMalen(ctx: CanvasRenderingContext2D, v: Vogel, x: number, y: number, t: number, schwindel: number, getroffen: boolean) {
  const g = vogelGroesse(v);
  const flap = getroffen ? 0.2 : Math.sin(t / (v.typ === 'rotkehlchen' ? 45 : 110) + v.phase);
  ctx.save();
  ctx.translate(x, y);
  if (!v.rechts) ctx.scale(-1, 1);
  ctx.rotate(schwindel);
  // weit entfernte Vögel etwas blasser (Dunst)
  const dunst = v.typ === 'gans' ? [0.72, 0.88, 1][v.tiefe] : 1;
  ctx.globalAlpha *= dunst;
  if (v.typ === 'rotkehlchen') {
    // hinterer Flügel
    ctx.fillStyle = '#6d4c33';
    ctx.beginPath();
    ctx.ellipse(-g * 0.05, -g * 0.12, g * 0.22, g * 0.08, -0.6 - flap * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d6748';
    ctx.beginPath();
    ctx.ellipse(0, 0, g * 0.34, g * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8622c';
    ctx.beginPath();
    ctx.ellipse(g * 0.14, g * 0.06, g * 0.2, g * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1a10';
    ctx.beginPath();
    ctx.arc(g * 0.24, -g * 0.1, g * 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(g * 0.32, -g * 0.06);
    ctx.lineTo(g * 0.44, -g * 0.03);
    ctx.lineTo(g * 0.32, 0);
    ctx.fill();
    ctx.fillStyle = '#7a563b';
    ctx.beginPath();
    ctx.ellipse(-g * 0.06, -g * 0.1, g * 0.24, g * 0.08, -0.5 + flap * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  const gold = v.typ === 'goldgans';
  const koerper = gold ? '#f6c945' : '#f3f1ea';
  const schatten = gold ? '#c58f12' : '#b9b6ad';
  const fluegel = gold ? '#e9a923' : '#d7d3c8';
  // hinterer Flügel
  ctx.fillStyle = schatten;
  ctx.beginPath();
  ctx.moveTo(-g * 0.05, -g * 0.06);
  ctx.quadraticCurveTo(-g * 0.1, -g * (0.25 + flap * 0.25), -g * 0.32, -g * (0.32 + flap * 0.32));
  ctx.quadraticCurveTo(-g * 0.12, -g * 0.08, g * 0.12, -g * 0.05);
  ctx.fill();
  // Schwanz
  ctx.fillStyle = gold ? '#d99a18' : '#8f8b82';
  ctx.beginPath();
  ctx.moveTo(-g * 0.36, -g * 0.02);
  ctx.lineTo(-g * 0.52, -g * 0.08);
  ctx.lineTo(-g * 0.5, g * 0.05);
  ctx.fill();
  // Körper
  const grad = ctx.createLinearGradient(0, -g * 0.16, 0, g * 0.16);
  grad.addColorStop(0, koerper);
  grad.addColorStop(1, schatten);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, g * 0.42, g * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hals und Kopf
  ctx.strokeStyle = koerper;
  ctx.lineWidth = g * 0.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(g * 0.3, -g * 0.02);
  ctx.quadraticCurveTo(g * 0.46, -g * 0.04, g * 0.55, -g * 0.12);
  ctx.stroke();
  ctx.fillStyle = koerper;
  ctx.beginPath();
  ctx.arc(g * 0.57, -g * 0.13, g * 0.075, 0, Math.PI * 2);
  ctx.fill();
  // Schnabel
  ctx.fillStyle = '#f39c2b';
  ctx.beginPath();
  ctx.moveTo(g * 0.62, -g * 0.15);
  ctx.lineTo(g * 0.76, -g * 0.11);
  ctx.lineTo(g * 0.62, -g * 0.09);
  ctx.fill();
  // Auge
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(g * 0.59, -g * 0.15, g * 0.017, 0, Math.PI * 2);
  ctx.fill();
  // Füße
  ctx.strokeStyle = '#f39c2b';
  ctx.lineWidth = g * 0.025;
  ctx.beginPath();
  ctx.moveTo(-g * 0.12, g * 0.13);
  ctx.lineTo(-g * 0.22, g * 0.17);
  ctx.moveTo(-g * 0.04, g * 0.13);
  ctx.lineTo(-g * 0.14, g * 0.18);
  ctx.stroke();
  // vorderer Flügel
  ctx.fillStyle = fluegel;
  ctx.strokeStyle = schatten;
  ctx.lineWidth = g * 0.012;
  ctx.beginPath();
  ctx.moveTo(g * 0.12, -g * 0.06);
  ctx.quadraticCurveTo(-g * 0.02, -g * (0.3 + flap * 0.3), -g * 0.26, -g * (0.42 + flap * 0.4));
  ctx.quadraticCurveTo(-g * 0.18, -g * 0.05, -g * 0.12, g * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (gold) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const k = (t / 150) % 3;
    ctx.font = `${g * 0.22}px sans-serif`;
    ctx.fillText('✦', -g * 0.2 + k * g * 0.2, -g * 0.22);
  }
  ctx.restore();
}

/** Canvas mit laufender Szene; gibt die Szene über den Ref heraus */
function SzeneCanvas({ seed, startAt, onReady, onPointer, onMove }: {
  seed: number;
  startAt: number;
  onReady: (s: GaenseSzene) => void;
  onPointer?: (s: GaenseSzene, x: number, y: number) => void;
  onMove?: (s: GaenseSzene, x: number, y: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const szene = useRef<GaenseSzene | null>(null);
  useEffect(() => {
    const s = new GaenseSzene(ref.current!, seed, startAt);
    szene.current = s;
    onReady(s);
    let raf = 0;
    const loop = () => {
      s.zeichnen(serverNow() - startAt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, startAt]);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    return szene.current!.welt((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr);
  };
  return (
    <canvas
      ref={ref}
      className="gj-canvas"
      onPointerDown={onPointer ? (e) => { e.preventDefault(); const p = pos(e); onPointer(szene.current!, p.x, p.y); } : undefined}
      onPointerMove={onMove ? (e) => { if (e.pointerType === 'mouse') { const p = pos(e); onMove(szene.current!, p.x, p.y); } } : undefined}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Handy                                                               */
/* ------------------------------------------------------------------ */

export function GaensePhone({ v, send, inner }: { v: PlayerView; send: Send; inner: any }) {
  useGameLock(true);
  const { w, h } = useViewport();
  const now = useServerTime(200);
  const meId = v.me.id;
  const ich = (inner.jaeger as JaegerView[]).find((j) => j.id === meId);
  const [punkte, setPunkte] = useState(0);
  const [magazin, setMagazin] = useState<number>(inner.magazin ?? G_MAGAZIN);
  const [ladenBis, setLadenBis] = useState(0);
  const stand = useRef({ magazin: inner.magazin ?? G_MAGAZIN, geladenAb: inner.geladenAb ?? 0, letzter: -1e9, punkte: 0, treffer: new Set<number>(inner.meineTreffer ?? []) });
  const szene = useRef<GaenseSzene | null>(null);
  const sendRef = useRef(send);
  sendRef.current = send;
  const laeuft = inner.stage === 'laeuft' || (inner.stage === 'countdown' && now >= inner.startAt);

  const laden = () => {
    const t = serverNow() - inner.startAt;
    const st = stand.current;
    if (t < 0 || t > G_DAUER_MS || st.magazin === G_MAGAZIN) return;
    st.magazin = G_MAGAZIN;
    st.geladenAb = t + G_LADEN_MS;
    setMagazin(G_MAGAZIN);
    setLadenBis(serverNow() + G_LADEN_MS);
    geraeusch({ typ: 'rauschen', freq: 900, dauer: 0.25, laut: 0.25 });
    act(sendRef.current, { k: 'laden', t: Math.round(t) });
  };
  const werfen = (s: GaenseSzene, x: number, y: number) => {
    unlockAudio();
    const t = serverNow() - inner.startAt;
    const st = stand.current;
    if (t < 0 || t > G_DAUER_MS) return;
    if (t < st.geladenAb) return;
    if (st.magazin <= 0) {
      geraeusch({ freq: 180, dauer: 0.08, typ: 'square', laut: 0.12 });
      return;
    }
    if (t < st.letzter + G_WURF_ABSTAND_MS) return;
    st.magazin--;
    st.letzter = t;
    setMagazin(st.magazin);
    const vogel = trefferBei(s.seed, x, y, t, st.treffer);
    s.wurf(x, y, t, v.me.color, true, vogel);
    geraeusch({ typ: 'rauschen', freq: 2500, dauer: 0.12, laut: 0.18 });
    if (vogel) {
      st.treffer.add(vogel.id);
      const p = vogelPunkte(vogel);
      st.punkte += p;
      setPunkte(st.punkte);
      setTimeout(() => {
        if (vogel.typ === 'rotkehlchen') geraeusch({ freq: 1400, bis: 700, dauer: 0.35, laut: 0.2 });
        else geraeusch({ freq: vogel.typ === 'goldgans' ? 880 : 520, bis: vogel.typ === 'goldgans' ? 1320 : 360, dauer: 0.22, typ: 'sawtooth', laut: 0.16 });
        vibrate(vogel.typ === 'rotkehlchen' ? [40, 40, 40] : 25);
      }, G_FLUG_MS);
    }
    act(sendRef.current, { k: 'wurf', x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000, t: Math.round(t) });
  };
  // Leertaste / R = nachladen (Laptop)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        laden();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rest = Math.max(0, Math.ceil((inner.endAt - now) / 1000));
  const alle = (inner.jaeger as JaegerView[]).map((j) => ({ ...j, punkte: j.id === meId ? stand.current.punkte : j.punkte }));
  const platz = 1 + alle.filter((j) => j.punkte > stand.current.punkte).length;
  const laedt = ladenBis > now;
  const portrait = h > w;
  return (
    <div className="gj-phone">
      <SzeneCanvas
        seed={inner.seed}
        startAt={inner.startAt}
        onReady={(s) => (szene.current = s)}
        onPointer={(s, x, y) => laeuft && werfen(s, x, y)}
        onMove={(s, x, y) => (s.zielkreuz = { x, y })}
      />
      <div className="gj-hud links">
        <span className="gj-punkte">{punkte}<small> Punkte</small></span>
        <span className={`fz-stat ${rest <= 10 && laeuft ? 'warn' : ''}`}>⏱ <b>{inner.stage === 'countdown' ? 45 : rest}</b> s</span>
      </div>
      <div className="gj-hud rechts">
        <span className="fz-stat">Platz <b>{platz}</b>/{alle.length}</span>
      </div>
      <div className="gj-munition">
        <div className="gj-baelle" aria-label={`${magazin} Schneebälle`}>
          {Array.from({ length: G_MAGAZIN }, (_, i) => <span key={i} className={`gj-ball ${i < magazin && !laedt ? '' : 'leer'}`} />)}
        </div>
        <button className={`btn ${magazin === 0 ? 'gold gj-laden-jetzt' : ''} gj-laden`} onPointerDown={(e) => { e.stopPropagation(); laden(); }}>
          {laedt ? 'Lädt …' : magazin === 0 ? 'Nachladen!' : 'Nachladen'}
        </button>
      </div>
      {inner.stage === 'countdown' && <div className="gj-mitte"><Countdown startAt={inner.startAt} size="6rem" go="Wirf!" /><p className="gj-tipp">Gänse antippen! Weit weg = mehr Punkte. Das Rotkehlchen nicht treffen!</p></div>}
      {inner.stage === 'ende' && (
        <div className="fz-overlay">
          <div className="card center" style={{ padding: '14px 24px' }}>
            <h2>Zeit um!</h2>
            <p><b>{ich?.punkte ?? punkte}</b> Punkte</p>
          </div>
        </div>
      )}
      {portrait && <div className="fz-rotate"><RotateHint text="Die Gänsejagd spielst du im Querformat – dann siehst du den ganzen Himmel." /></div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hauptscreen                                                         */
/* ------------------------------------------------------------------ */

export function GaenseHost({ inner, portrait }: { v: HostView; inner: any; portrait?: boolean }) {
  const now = useServerTime(250);
  const szene = useRef<GaenseSzene | null>(null);
  const [live, setLive] = useState<Record<string, number>>({});
  const gesehen = useRef(new Set<string>());
  const jaeger = inner.jaeger as JaegerView[];
  useEffect(
    () =>
      subscribeRt((d: any) => {
        if (d?.g !== 'gj') return;
        const key = `${d.id}-${d.t}`;
        if (gesehen.current.has(key)) return;
        gesehen.current.add(key);
        const j = jaeger.find((x) => x.id === d.id);
        const vogel = d.vogel ? himmel(inner.seed).find((x) => x.id === d.vogel) ?? null : null;
        szene.current?.wurf(d.x, d.y, d.t, j?.color ?? '#fff', false, vogel);
        setLive((o) => ({ ...o, [d.id]: d.punkte }));
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inner.seed],
  );
  const rows = jaeger.map((j) => ({ ...j, punkte: Math.max(j.punkte, live[j.id] ?? -1e9) })).sort((a, b) => b.punkte - a.punkte);
  const rest = Math.max(0, Math.ceil((inner.endAt - now) / 1000));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: portrait ? '1fr' : '1fr 420px', gap: 24, flex: 1, minHeight: 0 }}>
      <div style={{ position: 'relative', minHeight: portrait ? 520 : 0, borderRadius: 24, overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,.45)' }}>
        <SzeneCanvas seed={inner.seed} startAt={inner.startAt} onReady={(s) => (szene.current = s)} />
        {inner.stage === 'countdown' && <div className="gj-mitte"><Countdown startAt={inner.startAt} size="10rem" go="Wirf!" /></div>}
      </div>
      <div className="panel stack" style={{ gap: 10, fontSize: 26, overflow: 'hidden' }}>
        <h3 style={{ fontSize: 34 }}>{inner.stage === 'ende' ? 'Zeit um!' : `Noch ${inner.stage === 'countdown' ? 45 : rest} Sekunden`}</h3>
        <p className="small" style={{ margin: 0 }}>nah 5 · mittel 10 · weit 25 · Goldgans 50 · Rotkehlchen −25</p>
        {rows.map((r, i) => (
          <div key={r.id} className="list-item" style={{ padding: '6px 12px' }}>
            <b style={{ width: 40 }}>{i + 1}.</b>
            <span className="fz-dot" style={{ background: r.color }} />
            <span className="grow" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
            <span className="head gold">{r.punkte}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
