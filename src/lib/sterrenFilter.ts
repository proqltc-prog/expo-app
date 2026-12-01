// WEEK-377: sterrenfilter in Zelf kiezen. Vijf sterren, standaard uit (0 = alle gerechten).
// Tik op ster n → gerechten met minstens n sterren; nogmaals op dezelfde ster → filter uit.
// Pure logica; de sterren zelf komen uit src/lib/beoordeling.ts (per gebruiker, op het toestel).
import { dbReceptId, type Beoordeling } from './beoordeling';

/** 0 = filter uit; 1 tot 5 = minstens zoveel sterren. */
export type MinSterren = 0 | 1 | 2 | 3 | 4 | 5;

/** Een tik op ster `n`: dezelfde ster nog eens = uit, anders vanaf die ster. */
export function tikSter(huidig: MinSterren, n: number): MinSterren {
  const ster = Math.min(5, Math.max(1, Math.round(n))) as MinSterren;
  return ster === huidig ? 0 : ster;
}

/** Het aantal sterren dat de gebruiker dit gerecht gaf; undefined = niet beoordeeld of eigen gerecht. */
export function sterrenVan(id: string, beoordelingen: readonly Beoordeling[]): number | undefined {
  const receptId = dbReceptId(id);
  if (receptId === undefined) return undefined;
  return beoordelingen.find((b) => b.receptId === receptId)?.sterren;
}

/**
 * Filtert op minstens `min` sterren, met de hoogste score eerst (bij gelijke score blijft de volgorde van de lijst,
 * dus zoeken blijft gelden). Filter uit (0): de lijst blijft ongewijzigd. Niet beoordeelde en eigen gerechten vallen weg.
 */
export function filterOpSterren<T extends { id: string }>(lijst: readonly T[], min: MinSterren, beoordelingen: readonly Beoordeling[]): T[] {
  if (!min) return [...lijst];
  return lijst
    .map((x, i) => ({ x, i, s: sterrenVan(x.id, beoordelingen) ?? 0 }))
    .filter((y) => y.s >= min)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((y) => y.x);
}

/** Hoeveel sterren tonen als gevuld: tijdens het indrukken de ster onder de vinger, anders de gekozen filter. */
export function gevuldTot(min: MinSterren, ingedrukt: number | undefined): number {
  return ingedrukt ?? min;
}
