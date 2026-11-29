// WEEK-353: één zoekveld in In huis. Tijdens het typen: gekende ingrediënten van de app (die tellen mee voor de gerechten),
// producten die het gezin eerder toevoegde, en als het er niet bij staat: "toevoegen als nieuw product". Pure logica.
import { afdelingVan, ingredientNaam } from '@/data/ingredienten';
import type { Taal } from '@/i18n';
import { herkenIngredient } from '@/lib/frigo';
import { CatalogusItem, normaliseer, zoekDatabank } from '@/lib/frigoSheets';
import { LosVoorstel, zoekLos } from '@/lib/losVoorstellen';

export type InHuisVoorstel =
  | { soort: 'ingredient'; item: CatalogusItem }
  | { soort: 'eerder'; voorstel: LosVoorstel }
  | { soort: 'nieuw'; naam: string };

/** Hoogstens zoveel voorstellen onder het veld, zodat de lijst kort blijft op een smartphone. */
export const MAX_VOORSTELLEN = 8;
/** Hoogstens zoveel ingrediënten, zodat er plaats blijft voor wat het gezin eerder toevoegde. */
export const MAX_INGREDIENTEN = 6;

/** Eerst wat met de zoekterm begint, dan een woord dat ermee begint, dan de rest die het bevat. */
function rang(naam: string, q: string): number {
  const n = normaliseer(naam);
  if (n.startsWith(q)) return 0;
  if (n.split(/[\s-]+/).some((w) => w.startsWith(q))) return 1;
  return 2;
}

export function inHuisVoorstellen(zoek: string, taal: Taal, eerder: readonly LosVoorstel[], max = MAX_VOORSTELLEN): InHuisVoorstel[] {
  const tekst = zoek.trim();
  const q = normaliseer(tekst);
  if (!q) return [];

  // Gekende ingrediënten. "tomaten" of "Courgettes" vindt het ingrediënt ook in het meervoud of in een andere taal.
  const gevonden = zoekDatabank(tekst, taal)
    .map((item, i) => ({ item, i, r: rang(item.naam, q) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.item);
  const herkend = herkenIngredient(tekst);
  const ingredienten: CatalogusItem[] = herkend
    ? [{ code: herkend, naam: ingredientNaam(herkend, taal), afdeling: afdelingVan(herkend) }, ...gevonden.filter((g) => g.code !== herkend)]
    : gevonden;
  const getoond = ingredienten.slice(0, MAX_INGREDIENTEN);
  const codes = new Set(getoond.map((g) => g.code));
  const namen = new Set(getoond.map((g) => normaliseer(g.naam)));

  // Eerder toegevoegd, zonder wat al als ingrediënt in de lijst staat.
  const plaats = Math.max(2, max - getoond.length);
  const eerdere = zoekLos(eerder, tekst, eerder.length || 1)
    .filter((v) => !namen.has(normaliseer(v.naam)) && !codes.has(herkenIngredient(v.naam) ?? ''))
    .slice(0, plaats);

  const exact =
    herkend !== undefined ||
    getoond.some((g) => normaliseer(g.naam) === q) ||
    eerdere.some((v) => normaliseer(v.naam) === q);

  return [
    ...getoond.map((item): InHuisVoorstel => ({ soort: 'ingredient', item })),
    ...eerdere.map((voorstel): InHuisVoorstel => ({ soort: 'eerder', voorstel })),
    ...(exact ? [] : [{ soort: 'nieuw', naam: tekst } as InHuisVoorstel]),
  ];
}

/** Wat Enter doet: het exacte voorstel (ingrediënt of eerder product), anders een nieuw product. */
export function voorstelBijEnter(voorstellen: readonly InHuisVoorstel[], zoek: string, taal: Taal): InHuisVoorstel | undefined {
  const q = normaliseer(zoek);
  if (!q) return undefined;
  const herkend = herkenIngredient(zoek);
  return (
    voorstellen.find((v) => v.soort === 'ingredient' && (v.item.code === herkend || normaliseer(ingredientNaam(v.item.code, taal)) === q)) ??
    voorstellen.find((v) => v.soort === 'eerder' && normaliseer(v.voorstel.naam) === q) ??
    voorstellen.find((v) => v.soort === 'nieuw')
  );
}
