// WEEK-369: kant-en-klare maaltijden in huis (soep, pizza's, vissticks, cordon bleu …) zijn een maaltijd op zich. De
// weekplanner gebruikt ze niet als ingrediënt; bij het kiezen van de dagen meldt de app ze, zodat het gezin zelf kan
// beslissen om een avond minder te koken (beslissing eigenaar, 29/11/2026: geen automatische wijziging). Pure logica.
import { ingredientNaam } from '@/data/ingredienten';
import type { Taal } from '@/i18n';
import { codeVan, type FrigoItem } from '@/lib/frigo';

/** Ingrediënten van de app die op zich een maaltijd zijn. */
export const KANT_EN_KLAAR_CODES: ReadonlySet<string> = new Set([
  'diepvriespizza',
  'groentesoep',
  'tomatensoep',
  'lasagne_kant_en_klaar',
  'vissticks',
  'cordon_bleu',
  'kippennuggets',
  'loempias',
  'frikandellen',
  'kaaskroketten',
  'garnaalkroketten',
]);

/** Woorden in de naam van een product dat de app niet kent ("Soupe de courgettes", "Mini pizzas", "Cheddar burger"). */
const KANT_EN_KLAAR_WOORD = /(^|[^\p{L}])(soep|soepen|soupe|soupes|soup|soups|suppe|pizza|pizzas|lasagne|burger|burgers|nuggets|quiche|maaltijd|repas|plat préparé|plats préparés|ready meal|fertiggericht)([^\p{L}]|$)/iu;

/** Is dit product een maaltijd op zich? */
export function isKantEnKlaar(f: FrigoItem): boolean {
  const code = codeVan(f);
  if (code) return KANT_EN_KLAAR_CODES.has(code);
  return KANT_EN_KLAAR_WOORD.test(f.naam);
}

/** De kant-en-klare maaltijden in huis, elk één keer, in de taal van het toestel (een eigen product zoals ingetikt). */
export function kantEnKlaarInHuis(frigo: readonly FrigoItem[], taal: Taal): string[] {
  const namen = new Map<string, string>();
  for (const f of frigo) {
    if (!isKantEnKlaar(f)) continue;
    const code = codeVan(f);
    const naam = code ? ingredientNaam(code, taal) : f.naam.trim();
    const sleutel = code ?? naam.toLowerCase();
    if (!namen.has(sleutel)) namen.set(sleutel, naam);
  }
  return [...namen.values()];
}
