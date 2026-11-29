// WEEK-354: de kookgeschiedenis van het gezin. Elk gekookt gerecht is één item (gedeeld in de gezinsruimte, soort "gekookt").
// Een nieuw weekmenu en "Ander gerecht" kiezen gerechten van de laatste 4 weken pas als niets anders past. Pure logica.
import type { Weekplan } from '@/lib/planner/types';

export type Gekookt = {
  /** receptId|datum: twee toestellen die hetzelfde gerecht op dezelfde dag op gekookt zetten, geven één item. */
  id: string;
  receptId: string;
  naam: string;
  /** De dag waarop het gekookt werd (YYYY-MM-DD). */
  datum: string;
};

/** Zo lang komt een gekookt gerecht pas als laatste in aanmerking. */
export const RECENT_DAGEN = 28;
/** Ouder dan dit wordt de geschiedenis niet meer bewaard (ze telt toch niet meer mee). */
export const BEWAAR_DAGEN = 120;

const isDatum = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

/** De datum (YYYY-MM-DD) in de tijdzone van het toestel. */
export function datumVan(nu: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${nu.getFullYear()}-${p(nu.getMonth() + 1)}-${p(nu.getDate())}`;
}

export function gekooktId(receptId: string, datum: string): string {
  return `${receptId}|${datum}`;
}

/** Leest een bewaarde geschiedenis veilig in; wat er niet op lijkt, valt weg. */
export function normaliseerGeschiedenis(ruw: unknown): Gekookt[] {
  if (!Array.isArray(ruw)) return [];
  return ruw.flatMap((r): Gekookt[] => {
    if (!r || typeof r !== 'object') return [];
    const x = r as Record<string, unknown>;
    if (typeof x.receptId !== 'string' || !x.receptId || !isDatum(x.datum)) return [];
    const naam = typeof x.naam === 'string' ? x.naam.slice(0, 200) : '';
    return [{ id: gekooktId(x.receptId, x.datum), receptId: x.receptId, naam, datum: x.datum }];
  });
}

/** De datum van een plandag: de eigen datum, anders vandaag. */
const dagDatum = (datum: string | undefined, nu: Date) => (isDatum(datum) ? datum : datumVan(nu));

/**
 * Werkt de geschiedenis bij na een wijziging van het weekmenu.
 * - Een dag die gekookt werd, komt erin.
 * - Een dag die terug op "niet gekookt" gaat (hetzelfde gerecht op dezelfde dag staat nog in het menu), gaat eruit.
 * - Een nieuw weekmenu dat het oude vervangt, wist niets: wat gekookt is, blijft gekookt.
 * Te oude items vallen weg. Geeft dezelfde lijst terug als er niets verandert.
 */
export function werkBij(geschiedenis: readonly Gekookt[], voor: Weekplan | null, na: Weekplan | null, nu: Date): Gekookt[] {
  const perId = new Map(geschiedenis.map((g) => [g.id, g]));
  let veranderd = false;
  for (const d of na?.dagen ?? []) {
    const id = gekooktId(d.recept.id, dagDatum(d.datum, nu));
    if (d.gedaan && !perId.has(id)) {
      perId.set(id, { id, receptId: d.recept.id, naam: d.recept.naam, datum: dagDatum(d.datum, nu) });
      veranderd = true;
    }
  }
  for (const d of voor?.dagen ?? []) {
    if (!d.gedaan) continue;
    const zelfdeDagNu = na?.dagen.find((n) => n.recept.id === d.recept.id && n.datum === d.datum && n.dag === d.dag && n.moment === d.moment);
    if (zelfdeDagNu && !zelfdeDagNu.gedaan) {
      const id = gekooktId(d.recept.id, dagDatum(d.datum, nu));
      if (perId.delete(id)) veranderd = true;
    }
  }
  const grens = new Date(nu.getTime() - BEWAAR_DAGEN * 86_400_000);
  for (const [id, g] of perId) {
    if (Date.parse(g.datum) < grens.getTime()) {
      perId.delete(id);
      veranderd = true;
    }
  }
  return veranderd ? [...perId.values()].sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0)) : [...geschiedenis];
}

/**
 * De gerechten (recept-id's) die de laatste RECENT_DAGEN gekookt werden: uit de geschiedenis van het gezin én de gekookte
 * dagen van het huidige weekmenu (zo telt ook wat gekookt werd vóór deze versie, zonder aparte omzetting).
 */
export function recenteGerechten(geschiedenis: readonly Gekookt[], plan: Weekplan | null, nu: Date, dagen = RECENT_DAGEN): Set<string> {
  const grens = Date.parse(datumVan(new Date(nu.getTime() - dagen * 86_400_000)));
  const ids = new Set<string>();
  for (const g of geschiedenis) if (Date.parse(g.datum) >= grens) ids.add(g.receptId);
  for (const d of plan?.dagen ?? []) if (d.gedaan && Date.parse(dagDatum(d.datum, nu)) >= grens) ids.add(d.recept.id);
  return ids;
}
