// WEEK-356: een kasticket inlezen. De Supabase-functie kasticket laat Google Gemini de foto lezen; het antwoord komt van een
// AI en wordt hier nagekeken en begrensd. De gebruiker krijgt een nakijklijst en zet alles met één tik in In huis.
// Pure logica, zonder opslag of React.
import { AFDELINGEN, afdelingVan, eenheidVan, ingredientNaam, type Afdeling } from '@/data/ingredienten';
import type { Taal } from '@/i18n';
import { herkenIngredient, voegZelfToe, type FrigoItem } from '@/lib/frigo';
import { schoneTekst } from '@/lib/receptLink';

export const TICKET_FOUTEN = ['geen_foto', 'te_groot', 'limiet', 'niet_ingesteld', 'druk', 'niet_bereikbaar', 'geen_ticket', 'geen_verbinding'] as const;
export type TicketFout = (typeof TICKET_FOUTEN)[number];

/** De foutcode van de functie als gekende melding; een onbekende code (of geen) wordt "niet bereikbaar". */
export function alsTicketFout(x: unknown): TicketFout {
  return typeof x === 'string' && (TICKET_FOUTEN as readonly string[]).includes(x) && x !== 'geen_verbinding' ? (x as TicketFout) : 'niet_bereikbaar';
}

/** Hoeveel kastickets per gebruiker per dag (zie de migratie week356_kasticket). */
export const KASTICKETS_PER_DAG = 3;
/** Een kasticket is lang en smal: de langste zijde mag groter dan bij een receptfoto, zodat de kleine letters leesbaar blijven. */
export const TICKET_MAX_ZIJDE = 2400;
export const MAX_PRODUCTEN = 80;
const MAX_TEKST = 80;
const MAX_AANTAL = 50;

/** Eén regel van de nakijklijst. */
export type TicketRegel = {
  id: string;
  /** Zoals op het ticket. */
  tekst: string;
  /** De naam in In huis: de naam van het gekende ingrediënt, anders de algemene productnaam. */
  naam: string;
  code?: string;
  /** Het aantal stuks, enkel als het op het ticket staat. */
  aantal?: number;
  hoeveelheid?: number;
  eenheid?: string;
  afdeling: Afdeling | 'overig';
  voeding: boolean;
  /** Staat het vinkje aan? Standaard enkel bij voeding. */
  gekozen: boolean;
};

const tekstVan = (x: unknown) => (typeof x === 'string' ? schoneTekst(x).replace(/\s+/g, ' ').trim().slice(0, MAX_TEKST) : '');

/** Gewicht en volume naar gram en milliliter; andere eenheden laten we weg (dan telt het aantal). */
function maat(hoeveelheid: unknown, eenheid: unknown): { hoeveelheid: number; eenheid: 'g' | 'ml' } | undefined {
  if (typeof hoeveelheid !== 'number' || !Number.isFinite(hoeveelheid) || hoeveelheid <= 0 || typeof eenheid !== 'string') return undefined;
  const e = eenheid.trim().toLowerCase();
  const factor: Record<string, [number, 'g' | 'ml']> = { g: [1, 'g'], gr: [1, 'g'], kg: [1000, 'g'], ml: [1, 'ml'], cl: [10, 'ml'], l: [1000, 'ml'] };
  const f = factor[e];
  if (!f) return undefined;
  const waarde = Math.round(hoeveelheid * f[0]);
  return waarde > 0 && waarde <= 50_000 ? { hoeveelheid: waarde, eenheid: f[1] } : undefined;
}

/**
 * Het antwoord van de AI als nakijklijst, of undefined als er geen bruikbaar ticket in staat.
 * Een product dat een gekend ingrediënt is, krijgt de naam, de code en de afdeling van dat ingrediënt.
 */
/** WEEK-372: "6 st", "10 stuks", "4 pcs" in de tekst van een regel: zoveel stuks per verpakking. */
export function stuksInTekst(tekst: string): { hoeveelheid: number; eenheid: 'stuk' } | undefined {
  const m = /(?:^|\s)(\d{1,3})\s*(?:st|stk|stuks?|pcs?|pièces?)\.?(?=$|\s)/iu.exec(tekst);
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) && n > 1 && n <= 60 ? { hoeveelheid: n, eenheid: 'stuk' } : undefined;
}

export function leesKasticket(x: unknown, taal: Taal): TicketRegel[] | undefined {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return undefined;
  const r = x as Record<string, unknown>;
  if (r.gevonden === false || !Array.isArray(r.producten)) return undefined;
  const regels = r.producten.slice(0, MAX_PRODUCTEN).flatMap((p, i): TicketRegel[] => {
    if (!p || typeof p !== 'object') return [];
    const q = p as Record<string, unknown>;
    const tekst = tekstVan(q.tekst);
    const product = tekstVan(q.product) || tekst;
    if (!product) return [];
    const code = herkenIngredient(product) ?? (tekst ? herkenIngredient(tekst) : undefined);
    // WEEK-357: enkel een aantal dat op het ticket staat; geen verzonnen "1 stuk".
    const aantal = typeof q.aantal === 'number' && Number.isFinite(q.aantal) ? Math.min(MAX_AANTAL, Math.max(1, Math.round(q.aantal))) : undefined;
    // Het gewicht of volume is per stuk: "MELK 1L 2x" is samen 2 liter.
    // WEEK-372: zonder gewicht of volume, maar met "6 st" in de tekst (een doos eieren): zoveel stuks per verpakking.
    const perStuk = maat(q.hoeveelheid, q.eenheid) ?? stuksInTekst(tekst || product);
    const m = perStuk ? { hoeveelheid: perStuk.hoeveelheid * (aantal ?? 1), eenheid: perStuk.eenheid } : undefined;
    // WEEK-357: een gekend ingrediënt houdt de afdeling van de app; anders de afdeling die Gemini koos.
    const gekozen = typeof q.afdeling === 'string' && (AFDELINGEN as string[]).includes(q.afdeling) ? (q.afdeling as Afdeling) : undefined;
    const voeding = q.voeding !== false;
    return [{
      id: `ticket-${i}`,
      tekst: tekst || product,
      naam: code ? ingredientNaam(code, taal) : product,
      ...(code ? { code } : {}),
      ...(aantal !== undefined ? { aantal } : {}),
      ...(m ?? {}),
      afdeling: code ? afdelingVan(code) : gekozen ?? 'overig',
      voeding,
      gekozen: voeding,
    }];
  });
  return regels.length ? regels : undefined;
}

/**
 * Wat er bij een regel als hoeveelheid staat: het gewicht of volume, anders het aantal stuks dat op het ticket staat.
 * WEEK-357: staat er niets op het ticket, dan blijft de hoeveelheid leeg (In huis vraagt ze dan op).
 */
export function hoeveelheidVan(r: TicketRegel): { hoeveelheid?: number; eenheid?: string } {
  if (r.hoeveelheid !== undefined && r.eenheid) return { hoeveelheid: r.hoeveelheid, eenheid: r.eenheid };
  return r.aantal !== undefined ? { hoeveelheid: r.aantal, eenheid: 'stuk' } : {};
}

/** WEEK-357: telt deze regel mee voor de gerechten maar heeft ze nog geen hoeveelheid? Dan vraagt de app ze op. */
export function ticketMistHoeveelheid(r: TicketRegel): boolean {
  return !!r.code && hoeveelheidVan(r).hoeveelheid === undefined;
}

export function wisselKeuze(regels: readonly TicketRegel[], id: string): TicketRegel[] {
  return regels.map((r) => (r.id === id ? { ...r, gekozen: !r.gekozen } : r));
}

/**
 * Zet de gekozen regels in In huis. Een gekend ingrediënt telt mee voor de gerechten (code); de rest is een gewoon product.
 * Hetzelfde product twee keer op het ticket wordt één product met de som (zelfde naam en eenheid).
 */
export function ticketNaarInHuis(frigo: readonly FrigoItem[], regels: readonly TicketRegel[], nu: Date): FrigoItem[] {
  const samen = new Map<string, { r: TicketRegel; hoeveelheid?: number; eenheid?: string }>();
  for (const r of regels.filter((x) => x.gekozen)) {
    const h = hoeveelheidVan(r);
    const sleutel = `${r.naam.toLocaleLowerCase()}|${h.eenheid ?? ''}`;
    const bestaand = samen.get(sleutel);
    if (bestaand && h.hoeveelheid !== undefined) bestaand.hoeveelheid = (bestaand.hoeveelheid ?? 0) + h.hoeveelheid;
    else if (!bestaand) samen.set(sleutel, { r, ...h });
  }
  let uit: FrigoItem[] = [...frigo];
  for (const { r, hoeveelheid, eenheid } of samen.values()) {
    uit = voegZelfToe(uit, r.naam, nu, {
      afdeling: r.afdeling,
      ...(hoeveelheid !== undefined ? { hoeveelheid } : {}),
      // WEEK-357: een gekend ingrediënt zonder hoeveelheid krijgt al zijn vaste eenheid; dan vul je in In huis enkel het getal in.
      ...(eenheid ? { eenheid } : r.code ? { eenheid: eenheidVan(r.code) } : {}),
      ...(r.code ? { code: r.code, bron: 'planner' as const } : {}),
    });
  }
  return uit;
}
