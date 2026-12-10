// De frigo in twee sheets (WEEK-71 deel 2).
// - Planner-frigo: ingrediënten uit de catalogus (zoekbaar). Enkel deze tellen mee bij het weekmenu.
// - Losse producten: vrije invoer en scanner. Tellen niet mee bij het weekmenu; de gebruiker beheert ze zelf.
// De app verwijdert nooit automatisch iets uit een van beide sheets.
import { BOODSCHAPPEN, BOODSCHAPPEN_ZACHT, IN_HUIS, IN_HUIS_ZACHT } from '@/lib/thema';
import { afdelingVan, dbCodeVan, eenheidVan, ingredientenLijstVersie, ingredientNaam, INGREDIENT_CODES, IngredientCode, WINKELNAMEN } from '@/data/ingredienten';
import type { Afdeling } from '@/data/ingredienten';
import { TALEN, Taal } from '@/i18n';
import { aantalProducten, FrigoItem, frigoBron, herkenIngredient, voegZelfToe, ZelfExtra } from '@/lib/frigo';

export type CatalogusItem = { code: IngredientCode; naam: string; afdeling: Afdeling };

/** Haalt accenten en hoofdletters weg, zodat "pâte" ook "pates" en "Pasta" vindt. */
export function normaliseer(tekst: string): string {
  return tekst
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// WEEK-365: de catalogus per taal één keer opgebouwd, gesorteerd en genormaliseerd, tot de ingrediëntenlijst verandert.
// Vroeger bij elke toets in het zoekveld opnieuw (honderden namen sorteren en normaliseren: traag op een smartphone).
type Geindexeerd = { item: CatalogusItem; zoeknaam: string; inDatabank: boolean };
const catalogusCache = new Map<Taal, { versie: number; items: Geindexeerd[] }>();
let winkelCache: { versie: number; namen: [string, IngredientCode][] } | null = null;

function geindexeerd(taal: Taal): Geindexeerd[] {
  const versie = ingredientenLijstVersie();
  const c = catalogusCache.get(taal);
  if (c?.versie === versie) return c.items;
  const items = INGREDIENT_CODES.map((code) => ({ code, naam: ingredientNaam(code, taal), afdeling: afdelingVan(code) }))
    .sort((a, b) => a.naam.localeCompare(b.naam, taal))
    .map((item) => ({ item, zoeknaam: normaliseer(item.naam), inDatabank: inDatabank(item.code) }));
  catalogusCache.set(taal, { versie, items });
  return items;
}

function winkelnamen(): [string, IngredientCode][] {
  const versie = ingredientenLijstVersie();
  if (winkelCache?.versie !== versie) winkelCache = { versie, namen: WINKELNAMEN.map(([naam, code]) => [normaliseer(naam), code]) };
  return winkelCache.namen;
}

/** De catalogus in de gekozen taal, alfabetisch op naam. */
export function catalogus(taal: Taal): CatalogusItem[] {
  return geindexeerd(taal).map((g) => g.item);
}

function zoek(zoekterm: string, taal: Taal, enkelDatabank: boolean): CatalogusItem[] {
  const q = normaliseer(zoekterm);
  const alles = geindexeerd(taal).filter((g) => !enkelDatabank || g.inDatabank);
  if (!q) return alles.map((g) => g.item);
  // WEEK-355: ook op de winkelnaam ("grapefruit" vindt pompelmoes, "knolsel" vindt knolselderij).
  const viaWinkel = new Set(winkelnamen().filter(([naam]) => naam.includes(q)).map(([, code]) => code));
  return alles.filter((g) => g.zoeknaam.includes(q) || viaWinkel.has(g.item.code)).map((g) => g.item);
}

/** Zoekt in de catalogus op een deel van de naam. Leeg zoekveld geeft de hele catalogus. */
export function zoekCatalogus(zoekterm: string, taal: Taal): CatalogusItem[] {
  return zoek(zoekterm, taal, false);
}

/**
 * Kent de databank dit ingrediënt? Alleen die mogen in de planner-frigo (WEEK-162):
 * de weekplanner kan enkel verwerken wat een databankcode heeft. Generieke items zonder equivalent (pasta, kaas, rijst...) niet.
 */
export function inDatabank(code: IngredientCode): boolean {
  return dbCodeVan(code) !== undefined;
}

/** Zoekt in de catalogus, enkel de ingrediënten die de databank kent (WEEK-162). Voor de planner-frigo. */
export function zoekDatabank(zoekterm: string, taal: Taal): CatalogusItem[] {
  return zoek(zoekterm, taal, true);
}

/** Alle namen van een catalogus-ingrediënt, in elke taal; zo koppelen oude items ook als ze in een andere taal staan. */
function alleNamen(code: IngredientCode): string[] {
  return TALEN.map((t) => normaliseer(ingredientNaam(code, t)));
}

/** Komt de naam van dit frigo-item overeen met een catalogus-ingrediënt? */
export function inCatalogus(naam: string): IngredientCode | undefined {
  const n = normaliseer(naam);
  if (!n) return undefined;
  return INGREDIENT_CODES.find((code) => alleNamen(code).includes(n));
}

export type Sheet = 'planner' | 'los';

/**
 * Accentkleuren per sheet (WEEK-75): planner-frigo blauw van In huis (WEEK-394), losse producten oranje.
 * Het goedgekeurde thema van het weekmenu; zo zijn de twee sheets in één oogopslag te onderscheiden.
 */
export const SHEET_THEMA: Record<Sheet, { accent: string; accentZacht: string }> = {
  planner: { accent: IN_HUIS, accentZacht: IN_HUIS_ZACHT }, // WEEK-394: blauw van In huis
  los: { accent: BOODSCHAPPEN, accentZacht: BOODSCHAPPEN_ZACHT },
};

export function sheetThema(sheet: Sheet): { accent: string; accentZacht: string } {
  return SHEET_THEMA[sheet];
}

/** De twee sheets. Elk frigo-item zit in precies één sheet. */
export function sheets(frigo: readonly FrigoItem[]): { planner: FrigoItem[]; los: FrigoItem[] } {
  return {
    planner: frigo.filter((f) => frigoBron(f) === 'planner'),
    los: frigo.filter((f) => frigoBron(f) === 'los'),
  };
}

/** Het aantal producten van een sheet, zoals de teller op het scherm en op de tab (WEEK-96): één bron, zo kloppen ze. */
export function aantalSheet(frigo: readonly FrigoItem[], sheet: Sheet): number {
  return aantalProducten(sheets(frigo)[sheet]);
}

/** Icoon per sheet (WEEK-96): duidelijke lijnicoontjes in plaats van emoji. Ionicons-namen. */
export const SHEET_ICOON: Record<Sheet, string> = { planner: 'calendar-outline', los: 'cube-outline' };

/** WEEK-239: vanaf deze schermbreedte (px) staat het icoon in de schakelaar Voor het menu | Andere producten. */
export const SCHAKELAAR_ICOON_VANAF = 400;

/** WEEK-239: op een smal scherm valt het icoon weg, zodat de langere tabnamen op hoogstens twee regels passen. */
export function toonSchakelaarIcoon(breedte: number): boolean {
  return breedte >= SCHAKELAAR_ICOON_VANAF;
}

/** WEEK-239: het icoon van de tab "In huis" onderaan: een doos (voorraad), niet meer de sneeuwvlok van de frigo. */
export const IN_HUIS_ICOON = 'archive-outline';

/**
 * WEEK-239/288: de tekst van een lege tab, op de boodschappenlijst of bij In huis. WEEK-288: één korte regel,
 * zoals de teller ("1 van 1 nog te kopen"); de volledige uitleg zit onder het info-icoon.
 */
export function legeTabUitleg(pagina: 'lijst' | 'huis'): 'leeg.lijst' | 'leeg.huis' {
  return pagina === 'lijst' ? 'leeg.lijst' : 'leeg.huis';
}

/**
 * Zet een ingrediënt uit de catalogus in de planner-frigo (WEEK-160).
 * Het krijgt de databankcode en de vaste eenheid van het ingrediënt (stuk, teentje, ml of g), zodat het
 * met de recepten koppelt. `hoeveelheid` is optioneel; zonder hoeveelheid gaat bij het koken het hele product eruit.
 * Staat het er al in (zelfde naam), dan verandert er niets: geen dubbele regels.
 */
export function voegPlannerToe(frigo: readonly FrigoItem[], item: CatalogusItem, nu: Date, hoeveelheid?: number): FrigoItem[] {
  // WEEK-162: een ingrediënt zonder databankcode kan de planner niet verwerken; het gaat dus niet in de planner-frigo.
  if (!inDatabank(item.code)) return [...frigo];
  const n = normaliseer(item.naam);
  if (frigo.some((f) => frigoBron(f) === 'planner' && normaliseer(f.naam) === n)) return [...frigo];
  const code = dbCodeVan(item.code);
  return voegZelfToe(frigo, item.naam, nu, {
    bron: 'planner',
    afdeling: item.afdeling,
    eenheid: eenheidVan(item.code),
    ...(code ? { code } : {}),
    ...(hoeveelheid !== undefined ? { hoeveelheid } : {}),
  });
}

/** Voegt een losse product toe. Het telt niet mee bij het weekmenu. */
export function voegLosToe(frigo: readonly FrigoItem[], naam: string, nu: Date, extra: ZelfExtra = {}): FrigoItem[] {
  return voegZelfToe(frigo, naam, nu, { ...extra, bron: 'los' });
}

/**
 * Eenmalige koppeling van de bestaande frigo (WEEK-71 deel 2):
 * wat overeenkomt met een catalogus-ingrediënt wordt planner-frigo, de rest wordt een los product.
 * Items die al een bron hebben en niet overeenkomen, worden los.
 */
export function koppelBronnen(frigo: readonly FrigoItem[]): FrigoItem[] {
  // WEEK-162: planner-frigo enkel voor ingrediënten die de databank kent.
  // WEEK-204: een item met een code komt altijd uit een recept of de catalogus en hoort in de planner-frigo, ook als
  // het eerder verkeerd als los werd ingedeeld. Wat via de boodschappenlijst kwam (lijstId), houdt zijn bron. Anders
  // belandden receptingrediënten die niet in de lokale ingrediëntenlijst staan (gember, shiitake…) bij de losse producten.
  // WEEK-353: In huis is één lijst. Elk product dat een gekend ingrediënt is (in elke taal, enkel- of meervoud), krijgt zijn
  // code en telt mee voor de gerechten. De naam blijft zoals ze ingegeven werd; niets wordt verwijderd.
  return frigo.map((f) => {
    if (f.code) {
      // WEEK-358: een product met code dat nog bij "overig" stond, komt in de afdeling van het ingrediënt.
      const afdeling = f.afdeling === 'overig' && dbCodeVan(f.code) ? afdelingVan(dbCodeVan(f.code)!) : f.afdeling;
      return f.bron === 'planner' && afdeling === f.afdeling ? f : { ...f, bron: 'planner', afdeling };
    }
    const herkend = herkenIngredient(f.naam);
    // WEEK-358: stond het nog bij "overig", dan komt het in de afdeling van het ingrediënt (bv. ajuinen bij groenten & fruit).
    if (herkend) return { ...f, bron: 'planner', code: herkend, ...(f.afdeling === 'overig' ? { afdeling: afdelingVan(herkend) } : {}) };
    if (f.lijstId) return f.bron ? f : { ...f, bron: frigoBron(f) };
    const code = inCatalogus(f.naam);
    return { ...f, bron: code !== undefined && inDatabank(code) ? 'planner' : 'los' };
  });
}
