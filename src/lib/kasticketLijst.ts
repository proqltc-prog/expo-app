// WEEK-373: een kasticket telt niets dubbel. Wie in de winkel de boodschappenlijst afvinkt, heeft die producten al in
// In huis (met de lijst als bron en de dag van het afvinken). Een ticketregel voor zo'n product, afgevinkt op de dag van
// het ticket, komt in de groep "Al in huis via boodschappenlijst" en staat standaard uit. Aangevinkt voegt ze geen nieuw
// product toe: het product in huis krijgt de hoeveelheid van het ticket. Al het andere is "Extra gekocht". Pure logica.
import { codeVan, omrekenFactor, type FrigoItem } from '@/lib/frigo';
import { hoeveelheidVan, ticketNaarInHuis, type TicketRegel } from '@/lib/kasticket';

export type TicketGroep = 'extra' | 'lijst';
export type IngedeeldeRegel = TicketRegel & { groep: TicketGroep };

/** De dag (JJJJ-MM-DD) van een tijdstip, zoals op het toestel (Belgische tijd). */
export function lokaleDag(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** De datum op het ticket (JJJJ-MM-DD), als de AI een geldige dag vond die niet in de toekomst ligt; anders vandaag. */
export function ticketDag(ticket: unknown, nu: Date): string {
  const vandaag = lokaleDag(nu);
  const d = ticket && typeof ticket === 'object' ? (ticket as { datum?: unknown }).datum : undefined;
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return vandaag;
  const t = new Date(`${d}T12:00:00`);
  if (Number.isNaN(t.getTime()) || lokaleDag(t) !== d || d > vandaag) return vandaag;
  return d;
}

/** De producten in huis die op die dag via de boodschappenlijst kwamen, voor dit ingrediënt. */
export function vanLijstOpDag(frigo: readonly FrigoItem[], code: string, dag: string): FrigoItem[] {
  return frigo.filter((f) => !!f.lijstId && codeVan(f) === code && lokaleDag(new Date(f.toegevoegdOp)) === dag);
}

/** Deelt de regels in: afgevinkt op de lijst op de dag van het ticket → "lijst" (uit), al de rest → "extra". */
export function deelTicketIn(regels: readonly TicketRegel[], frigo: readonly FrigoItem[], dag: string): IngedeeldeRegel[] {
  return regels.map((r) => {
    const opLijst = !!r.code && vanLijstOpDag(frigo, r.code, dag).length > 0;
    return opLijst ? { ...r, groep: 'lijst', gekozen: false } : { ...r, groep: 'extra' };
  });
}

/** Alles in een groep aan- of uitvinken. */
export function kiesGroep(regels: readonly IngedeeldeRegel[], groep: TicketGroep, aan: boolean): IngedeeldeRegel[] {
  return regels.map((r) => (r.groep === groep ? { ...r, gekozen: aan } : r));
}

/**
 * Zet de aangevinkte regels in huis. "Extra gekocht" komt erbij (zoals vroeger). Een aangevinkte "al in huis"-regel past
 * het product in huis aan tot de hoeveelheid van het ticket: nooit een tweede product en nooit dubbel geteld, ook niet
 * als het ingrediënt voor twee gerechten afgevinkt werd of twee keer op het ticket staat. Zonder te herleiden hoeveelheid
 * blijft het product in huis zoals het was.
 */
export function zetTicketInHuis(frigo: readonly FrigoItem[], regels: readonly IngedeeldeRegel[], dag: string, nu: Date): FrigoItem[] {
  let uit = ticketNaarInHuis(frigo, regels.filter((r) => r.groep === 'extra'), nu);
  const perCode = new Map<string, IngedeeldeRegel[]>();
  for (const r of regels) if (r.groep === 'lijst' && r.gekozen && r.code) perCode.set(r.code, [...(perCode.get(r.code) ?? []), r]);
  for (const [code, rs] of perCode) {
    const inHuis = vanLijstOpDag(uit, code, dag);
    const eenheid = inHuis[0]?.eenheid;
    // Het totaal van het ticket, in de eenheid van het eerste product in huis.
    let ticket = 0;
    let gekend = true;
    for (const r of rs) {
      const h = hoeveelheidVan(r);
      const f = h.hoeveelheid !== undefined ? omrekenFactor(h.eenheid, eenheid) : undefined;
      if (h.hoeveelheid === undefined || f === undefined) gekend = false;
      else ticket += h.hoeveelheid * f;
    }
    const huidig = inHuis.reduce((s, f) => (f.hoeveelheid !== undefined && omrekenFactor(f.eenheid, eenheid) !== undefined ? s + f.hoeveelheid * (omrekenFactor(f.eenheid, eenheid) ?? 1) : s), 0);
    if (!gekend || !inHuis.length || inHuis.some((f) => f.hoeveelheid === undefined || omrekenFactor(f.eenheid, eenheid) === undefined)) continue;
    let verschil = Math.round((ticket - huidig) * 100) / 100;
    if (verschil === 0) continue;
    const ids = inHuis.map((f) => f.id);
    if (verschil > 0) {
      // Meer gekocht dan de lijst vroeg: het verschil bij het eerste product.
      uit = uit.map((f) => (f.id === ids[0] ? { ...f, hoeveelheid: Math.round(((f.hoeveelheid ?? 0) + verschil / (omrekenFactor(f.eenheid, eenheid) ?? 1)) * 100) / 100 } : f));
      continue;
    }
    // Minder gekocht dan de lijst vroeg: van achter naar voor verlagen; een product op 0 gaat weg (het tekort komt terug op de lijst).
    for (const id of [...ids].reverse()) {
      if (verschil >= 0) break;
      const f = uit.find((x) => x.id === id)!;
      const factor = omrekenFactor(f.eenheid, eenheid) ?? 1;
      const neem = Math.min(f.hoeveelheid! * factor, -verschil);
      verschil += neem;
      const rest = Math.round((f.hoeveelheid! - neem / factor) * 100) / 100;
      uit = rest > 0 ? uit.map((x) => (x.id === id ? { ...x, hoeveelheid: rest } : x)) : uit.filter((x) => x.id !== id);
    }
  }
  return uit;
}
