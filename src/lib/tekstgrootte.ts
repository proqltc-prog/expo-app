// Tekstgrootte in de bereiding (WEEK-336): A− en A+ om te lezen vanop een afstand. Pure logica.

/** De standen, van normaal tot zeer groot (factor op de gewone lettergrootte). */
export const TEKST_STANDEN = [1, 1.2, 1.4, 1.65] as const;

/** Leest een bewaarde stand; alles wat niet klopt wordt normaal (0). */
export function leesStand(ruw: unknown): number {
  const n = typeof ruw === 'string' ? Number(ruw) : typeof ruw === 'number' ? ruw : NaN;
  return Number.isInteger(n) && n >= 0 && n < TEKST_STANDEN.length ? n : 0;
}

export const kleiner = (stand: number) => Math.max(0, leesStand(stand) - 1);
export const groter = (stand: number) => Math.min(TEKST_STANDEN.length - 1, leesStand(stand) + 1);
export const kanKleiner = (stand: number) => leesStand(stand) > 0;
export const kanGroter = (stand: number) => leesStand(stand) < TEKST_STANDEN.length - 1;

/** Een lettergrootte (en regelhoogte) geschaald volgens de stand, afgerond op hele pixels. */
export const geschaald = (grootte: number, stand: number) => Math.round(grootte * TEKST_STANDEN[leesStand(stand)]);

// WEEK-379: een lange stap past beter in het kader: de letter wordt automatisch iets kleiner, nooit onder een leesbare
// grens. Daarna kan je nog scrollen (SchuifMetMeer). De keuze met A−/A+ geldt daarbovenop.

/** De gewone letter van een stap (zonder A−/A+) en de kleinste die we nog leesbaar vinden vanop het aanrecht. */
export const STAP_LETTER = 21;
export const STAP_LETTER_MIN = 17;
/** Tot zoveel tekens (met de hoeveelheden erbij) blijft de gewone letter. */
export const STAP_KORT = 180;

/** Lettergrootte en regelhoogte voor een stap van `lengte` tekens bij tekststand `stand`. */
export function stapLetter(lengte: number, stand: number): { grootte: number; regel: number } {
  const n = Number.isFinite(lengte) && lengte > 0 ? lengte : 0;
  const basis = n <= STAP_KORT ? STAP_LETTER : Math.max(STAP_LETTER_MIN, STAP_LETTER * Math.sqrt(STAP_KORT / n));
  const grootte = geschaald(basis, stand);
  // Zelfde verhouding als vroeger (21 / 31), zodat een korte stap er exact uitziet zoals nu.
  return { grootte, regel: Math.round((grootte * 31) / 21) };
}
