// WEEK-359: toestemming voor anonieme prijsstatistieken uit kastickets. Pure logica.
// Eén vraag bij het eerste openen (na het welkomstscherm), met twee even grote knoppen; niets vooraf aangevinkt.
// Zolang er geen antwoord is, wordt niets bewaard. Intrekken kan met één schakelaar in het profiel (GDPR).

export type Toestemming = 'ja' | 'nee';

export function leesToestemming(ruw: unknown): Toestemming | undefined {
  return ruw === 'ja' || ruw === 'nee' ? ruw : undefined;
}

/** Moet de vraag nu getoond worden? Enkel als er nog geen antwoord is, en niet tijdens het welkomstscherm (eerst de taal kiezen). */
export function vraagToestemmingNu(toestemming: Toestemming | undefined, pad: string, welkomGezien: boolean): boolean {
  return toestemming === undefined && welkomGezien && !pad.startsWith('/welkom');
}

/** Mag een kasticket meetellen? Enkel bij een uitdrukkelijk "ja". */
export function magMeetellen(toestemming: Toestemming | undefined): boolean {
  return toestemming === 'ja';
}

/** De postcode van het gezin, enkel een Belgische postcode van 4 cijfers; al de rest valt weg. */
export function postcodeVoorStatistiek(postcode: string | undefined): string | undefined {
  const p = (postcode ?? '').trim();
  return /^[1-9][0-9]{3}$/.test(p) ? p : undefined;
}

/**
 * Wat de app naar de functie kasticket meestuurt voor de statistieken: enkel de toestemming en de postcode van het gezin.
 * Geen gebruiker, geen gezinsruimte, geen namen. Zonder toestemming niets.
 */
export function statistiekVelden(toestemming: Toestemming | undefined, postcode: string | undefined): { statistiek?: { postcode?: string } } {
  if (!magMeetellen(toestemming)) return {};
  const p = postcodeVoorStatistiek(postcode);
  return { statistiek: p ? { postcode: p } : {} };
}
