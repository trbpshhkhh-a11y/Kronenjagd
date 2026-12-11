/** Normalisierung für Vergleiche (Groß-/Kleinschreibung, Umlaute, Leerzeichen ignorieren) */
export function normalize(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/** Beginnt die Antwort mit dem Buchstaben? (Umlaut Ä zählt für A usw.) */
export function startsWithLetter(answer: string, letter: string): boolean {
  const a = answer.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return a.length > 1 && a[0] === letter.toLowerCase();
}

export function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}

/** Toleranter Vergleich für Montagsmaler: Abstand höchstens 1 Tippfehler */
export function fuzzyEquals(guess: string, target: string): boolean {
  const g = normalize(guess), t = normalize(target);
  if (!g) return false;
  return levenshtein(g, t) <= 1;
}

/** Zahl hübsch auf Deutsch formatieren */
export function formatNumber(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 3 });
}

/**
 * Schlüssel für „Gleichgedacht“: ohne Artikel, Groß-/Kleinschreibung und Sonderzeichen,
 * Umlaute zählen wie der Grundvokal (Gans/Gänse, Apfel/Äpfel).
 */
export function gleichSchluessel(s: string): string {
  const w = s.trim().toLowerCase().replace(/^(der|die|das|ein|eine|einen|einem|einer|den|dem)\s+/, '');
  return normalize(w).replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
}

const MEHRZAHL = ['e', 'n', 'en', 'er', 's', 'es', 'nen', 'r'];

/** Gleicher Begriff? Gleich, nur Mehrzahl/Beugung (Kerze/Kerzen, Stern/Sterne) oder (bei längeren Wörtern) ein Tippfehler */
export function gleicherBegriff(a: string, b: string): boolean {
  const x = gleichSchluessel(a), y = gleichSchluessel(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [k, l] = x.length <= y.length ? [x, y] : [y, x];
  if (k.length >= 3 && MEHRZAHL.some((e) => k + e === l)) return true;
  return k.length >= 6 && levenshtein(x, y) <= 1;
}

/**
 * Begriffe gruppieren (gleiche Begriffe landen in einer Gruppe).
 * Rückgabe: Gruppen von Indizes in `begriffe`, leere Begriffe fehlen.
 */
export function gleicheGruppen(begriffe: string[]): number[][] {
  const parent = begriffe.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < begriffe.length; i++)
    for (let j = i + 1; j < begriffe.length; j++) if (gleicherBegriff(begriffe[i], begriffe[j])) parent[find(i)] = find(j);
  const map = new Map<number, number[]>();
  begriffe.forEach((b, i) => {
    if (!gleichSchluessel(b)) return;
    const r = find(i);
    if (!map.has(r)) map.set(r, []);
    map.get(r)!.push(i);
  });
  return [...map.values()];
}
