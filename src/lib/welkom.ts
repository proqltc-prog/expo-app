// Opstart bij de eerste opening (WEEK-79, WEEK-185). Pure logica, zonder React Native.
// Startscherm, daarna de uitleg, daarna aanmelden. Nieuwe gebruiker: naar de instellingen. Bekende gebruiker: naar het weekmenu.
import { PALET } from '@/lib/thema';

export const ROUTE_WELKOM = '/welkom';
/** Na Aan de slag: de instellingen, om naam, taal en gezinsruimte in te stellen. */
export const ROUTE_NA_WELKOM = '/profiel';
/** Na inloggen op een bestaand account: het weekmenu. */
export const ROUTE_NA_INLOGGEN = '/';

/** Tussenpagina na aanmelden met Google (WEEK-231): wacht op de aanmelding en kiest dan de juiste pagina. */
export const ROUTE_AANGEMELD = '/aangemeld';

/**
 * Waar je na aanmelden met Google heen gaat (WEEK-231):
 *  - aanmelden mislukt of geannuleerd: terug naar het startscherm;
 *  - gezin nog niet ingesteld (eerste keer): de instellingen met de gezinsruimte;
 *  - gezin al ingesteld en gekend: de weekplanner.
 */
export function bestemmingNaAanmelden(aangemeld: boolean, gezinIngesteld: boolean): string {
  if (!aangemeld) return ROUTE_WELKOM;
  return gezinIngesteld ? ROUTE_NA_INLOGGEN : ROUTE_NA_WELKOM;
}

/** Het startscherm verschijnt enkel bij de eerste opening; daarna gaat de app naar het menu. */
export function welkomNodig(gezien: boolean): boolean {
  return !gezien;
}

/** Een uitlegscherm: een Ionicons-icoon op een gekleurd vlak, met een titel en een korte tekst (sleutels uit de vertalingen). */
export type UitlegScherm = { icoon: string; kleur: string; titel: string; tekst: string };

/** De uitlegschermen, in volgorde: weekplanner, huishouden, frigo, lijst, scanner, seizoen en winkels. */
export const UITLEG_SCHERMEN: readonly UitlegScherm[] = [
  { icoon: 'calendar-outline', kleur: PALET.petrol, titel: 'uitleg.weekplan.titel', tekst: 'uitleg.weekplan.tekst' },
  { icoon: 'people-outline', kleur: PALET.oranje, titel: 'uitleg.huishouden.titel', tekst: 'uitleg.huishouden.tekst' },
  // WEEK-239: "In huis" krijgt dezelfde doos als de tab onderaan.
  { icoon: 'archive-outline', kleur: PALET.petrol, titel: 'uitleg.frigo.titel', tekst: 'uitleg.frigo.tekst' },
  { icoon: 'cart-outline', kleur: PALET.oranje, titel: 'uitleg.lijst.titel', tekst: 'uitleg.lijst.tekst' },
  // WEEK-321: de tab Gerechten in de plaats van Scan; scannen staat nu in de uitleg van de boodschappenlijst.
  { icoon: 'book-outline', kleur: PALET.petrol, titel: 'uitleg.gerechten.titel', tekst: 'uitleg.gerechten.tekst' },
  { icoon: 'leaf-outline', kleur: PALET.oranje, titel: 'uitleg.seizoen.titel', tekst: 'uitleg.seizoen.tekst' },
  { icoon: 'storefront-outline', kleur: PALET.petrol, titel: 'uitleg.winkels.titel', tekst: 'uitleg.winkels.tekst' },
];

/** WEEK-289: waar je heen gaat op de uitlegschermen: een ander scherm, terug naar de start of verder naar aanmelden. */
export type UitlegStap = { soort: 'scherm'; index: number } | { soort: 'start' } | { soort: 'aanmelden' };

export function uitlegNaar(index: number, richting: 'vorige' | 'volgende', totaal: number): UitlegStap {
  if (richting === 'vorige') return index <= 0 ? { soort: 'start' } : { soort: 'scherm', index: index - 1 };
  return index >= totaal - 1 ? { soort: 'aanmelden' } : { soort: 'scherm', index: index + 1 };
}

/** Minimale afstand (pixels) voor een veeg; korter is een tik of gewoon scrollen. */
export const VEEG_MIN = 50;

/**
 * WEEK-289: een horizontale veeg op de uitlegschermen. Naar links = volgende, naar rechts = vorige.
 * Enkel als de beweging duidelijk meer horizontaal dan verticaal is, zodat verticaal scrollen blijft werken.
 */
export function veegRichting(dx: number, dy: number): 'vorige' | 'volgende' | null {
  if (Math.abs(dx) < VEEG_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? 'volgende' : 'vorige';
}
