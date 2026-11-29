// WEEK-368: een hoeveelheid die niet logisch lijkt (bv. 400 stuks lasagnebladen, wellicht 400 g bedoeld). In huis toont
// dan een melding, zodat het gezin het kan rechtzetten: met een foute hoeveelheid kiest de weekplanner minder goed en
// klopt de boodschappenlijst niet. Pure logica.

/** Meer stuks dan dit is ongewoon voor één product in huis (eieren, uien, tortilla's …). */
export const MAX_STUKS = 50;
/** Meer kilo of liter dan dit is ongewoon voor één product in huis. */
export const MAX_KG_OF_L = 20;

export type Twijfel = { soort: 'veelStuks' } | { soort: 'veelKilo'; voorstel: 'g' | 'ml' };

/** Is deze hoeveelheid ongewoon? Undefined als ze logisch lijkt of onbekend is. */
export function twijfelHoeveelheid(hoeveelheid: number | undefined, eenheid: string | undefined): Twijfel | undefined {
  if (hoeveelheid === undefined || !Number.isFinite(hoeveelheid)) return undefined;
  if ((eenheid === 'stuk' || eenheid === 'teentje') && hoeveelheid > MAX_STUKS) return { soort: 'veelStuks' };
  if (eenheid === 'kg' && hoeveelheid > MAX_KG_OF_L) return { soort: 'veelKilo', voorstel: 'g' };
  if (eenheid === 'l' && hoeveelheid > MAX_KG_OF_L) return { soort: 'veelKilo', voorstel: 'ml' };
  return undefined;
}
