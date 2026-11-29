// Frigo-voorrang bij het plannen (WEEK-12, WEEK-188): recepten die opmaken wat al in huis is, komen eerst.
// De oudste producten wegen het zwaarst.
import { ingredientInfo, ingredientNaam } from '@/data/ingredienten';
import type { Taal } from '@/i18n';
import { codeVan, FrigoItem, omrekenFactor, omrekenVoor, receptFrigo, teltVoorIngredient } from '@/lib/frigo';

const klein = (t: string) => t.trim().toLocaleLowerCase();
const DAG_MS = 24 * 60 * 60 * 1000;

/** Een ingrediënt zoals de planner het kent: de naam en, als die er is, de vaste code. */
export type ScoreIngredient = { naam: string; code?: string; hoeveelheid?: number; eenheid?: string };

/** Zoals frigoScoreIngredienten, maar voor ingrediëntnamen zonder code (bv. van een eigen recept). */
export function frigoScoreNamen(namen: readonly string[], frigo: readonly FrigoItem[], nu: Date): number {
  return frigoScoreIngredienten(namen.map((naam) => ({ naam })), frigo, nu);
}

/**
 * Hoort dit frigo-product bij dit ingrediënt? Op de databankcode als beide er een hebben (eigen code of afgeleid
 * van de naam in een van de talen, WEEK-206) — taalonafhankelijk, zoals Gekookt en de lijst (WEEK-159/160).
 * Anders op de naam, het vangnet voor producten zonder code.
 */
function zelfdeIngredient(f: FrigoItem, ing: ScoreIngredient): boolean {
  const cf = codeVan(f);
  const ci = codeVan(ing);
  return cf && ci ? cf === ci : klein(f.naam) === klein(ing.naam);
}

/**
 * Hoeveel gebruikt een recept van wat in de frigo ligt? Elk ingrediënt dat in de frigo zit, telt mee
 * met 1 + het aantal dagen dat het oudste exemplaar er al ligt: oudere producten wegen zwaarder.
 * Enkel planner-producten tellen mee; losse producten niet (WEEK-158).
 */
export function frigoScoreIngredienten(ingredienten: readonly ScoreIngredient[], frigo: readonly FrigoItem[], nu: Date): number {
  let score = 0;
  const vanPlanner = receptFrigo(frigo);
  for (const ing of ingredienten) {
    const passend = vanPlanner.filter((f) => zelfdeIngredient(f, ing));
    if (!passend.length) continue;
    const oudste = Math.min(...passend.map((f) => Date.parse(f.toegevoegdOp)).filter((t) => !Number.isNaN(t)));
    const dagen = Number.isFinite(oudste) ? Math.max(0, (nu.getTime() - oudste) / DAG_MS) : 0;
    score += 1 + dagen;
  }
  return score;
}

// ---------------------------------------------------------------- WEEK-340: In huis eerst, met gewicht per soort

/**
 * Hoe zwaar een ingrediënt uit In huis weegt, volgens zijn categorie in de databank.
 * Hoofdingrediënten (wat je echt wil opmaken) tellen volledig; granen, noten en verse kruiden half;
 * basisvoorraad (olie, specerijen, sauzen, suiker) bijna niet: die ligt altijd in huis en mag het menu niet sturen.
 */
const GEWICHT: Record<string, number> = {
  groente: 1,
  fruit: 1,
  vlees: 1,
  vis: 1,
  zuivel: 1,
  ei: 1,
  eiwit: 1,
  peulvrucht: 1,
  graan: 0.5,
  noten: 0.5,
  kruid: 0.5,
  condiment: 0.1,
  specerij: 0.1,
  vet: 0.1,
  zoet: 0.1,
  overig: 0.1,
};

/** WEEK-367: snel bederfbare soorten. Wat al lang in huis ligt, is daarvan misschien al op of bedorven. */
const BEDERFBAAR = new Set(['zuivel', 'vlees', 'vis', 'ei']);
/** WEEK-367: zoveel dagen na het toevoegen telt een bederfbaar product niet meer als "dringend op te maken". */
export const BEDERFBAAR_MAX_DAGEN = 10;

/**
 * Extra gewicht voor wat al lang in huis ligt (WEEK-340: tot +50% na 14 dagen). WEEK-367: een bederfbaar product
 * (zuivel, vlees, vis, eieren) krijgt hoogstens +25% (na 7 dagen) en na 10 dagen geen extra gewicht meer: het is
 * misschien al bedorven (een echte houdbaarheidsdatum telt wel, zie "vervalt").
 */
export function ouderdomBonus(ing: ScoreIngredient, dagen: number): number {
  const code = codeVan(ing);
  const categorie = code ? ingredientInfo(code)?.[0] : undefined;
  if (categorie && BEDERFBAAR.has(categorie)) return dagen > BEDERFBAAR_MAX_DAGEN ? 1 : 1 + Math.min(dagen, 7) / 28;
  return 1 + Math.min(dagen, 14) / 28;
}

/**
 * WEEK-367: hoeveel van wat het recept vraagt, ligt in huis? 80 g crème fraîche voor een recept met 190 g telt niet
 * meer als "alles in huis". Zonder gekende hoeveelheden (of niet om te rekenen) telt het volledig, zoals vroeger.
 * Een deel in huis telt nog altijd een beetje (minstens 25%): je maakt het toch op.
 */
export function genoegInHuis(ing: ScoreIngredient, passend: readonly FrigoItem[]): number {
  const nodig = ing.hoeveelheid;
  if (nodig === undefined || !(nodig > 0)) return 1;
  let beschikbaar = 0;
  for (const f of passend) {
    if (f.hoeveelheid === undefined) return 1;
    const factor = omrekenVoor({ naam: ing.naam, code: ing.code, hoeveelheid: nodig, eenheid: ing.eenheid }, f);
    if (factor === undefined) return 1;
    beschikbaar += f.hoeveelheid / factor;
  }
  return 0.25 + 0.75 * Math.min(1, beschikbaar / nodig);
}

/**
 * WEEK-371: basisvoorraad die in de databank als zuivel staat, maar het weekmenu niet mag sturen. Boter en margarine
 * wegen zoals vet; melk half zo zwaar als een kruid. Gevonden in de testronde: met 500 g boter in huis werden alle zes
 * gerechten stoemp of puree met boter, ongeacht de gekozen keukens.
 */
export const BASIS_GEWICHT: Readonly<Record<string, number>> = { boter: 0.1, margarine: 0.1, melk: 0.25 };

/** Gewicht van een ingrediënt; onbekend (bv. een eigen ingrediënt zonder code) telt als hoofdingrediënt. */
export function inHuisGewicht(ing: ScoreIngredient): number {
  const code = codeVan(ing);
  if (code && BASIS_GEWICHT[code] !== undefined) return BASIS_GEWICHT[code];
  const categorie = code ? ingredientInfo(code)?.[0] : undefined;
  return categorie !== undefined ? (GEWICHT[categorie] ?? 0.1) : 1;
}

/** Een gerecht telt pas als "In huis-gerecht" vanaf deze score: minstens één hoofdingrediënt of twee halve. */
export const IN_HUIS_DREMPEL = 1;

/**
 * WEEK-340: hoeveel maakt dit gerecht op van wat In huis ligt?
 * Per ingrediënt (één keer per code) het gewicht van zijn soort, verhoogd als het product al lang in huis ligt
 * (tot +50% na 14 dagen) of bijna vervalt (+50% binnen 3 dagen of al vervallen).
 * `verbruikt`: codes die al door een ander gerecht van het weekmenu opgemaakt worden; die tellen niet opnieuw.
 * Enkel producten van de planner tellen, losse producten niet (WEEK-158).
 */
export function inHuisScore(
  ingredienten: readonly ScoreIngredient[],
  frigo: readonly FrigoItem[],
  nu: Date,
  verbruikt: ReadonlySet<string> = new Set(),
): number {
  // WEEK-371: per ingrediënt wat meetelt (ook een eigen product met dezelfde naam als een eigen ingrediënt zonder code).
  const vanPlanner = frigo;
  if (!vanPlanner.length) return 0;
  const gezien = new Set<string>();
  let score = 0;
  for (const ing of ingredienten) {
    const sleutel = codeVan(ing) ?? klein(ing.naam);
    if (gezien.has(sleutel) || verbruikt.has(sleutel)) continue;
    gezien.add(sleutel);
    const passend = vanPlanner.filter((f) => teltVoorIngredient(f, ing) && zelfdeIngredient(f, ing));
    if (!passend.length) continue;
    const tijden = passend.map((f) => Date.parse(f.toegevoegdOp)).filter((t) => !Number.isNaN(t));
    const dagen = tijden.length ? Math.max(0, (nu.getTime() - Math.min(...tijden)) / DAG_MS) : 0;
    const vervalt = passend.some((f) => {
      const t = f.houdbaarTot ? Date.parse(f.houdbaarTot) : NaN;
      return !Number.isNaN(t) && (t - nu.getTime()) / DAG_MS <= 3;
    });
    score += inHuisGewicht(ing) * ouderdomBonus(ing, dagen) * (vervalt ? 1.5 : 1) * genoegInHuis(ing, passend);
  }
  return score;
}

/**
 * WEEK-340: wat er van elk hoofdingrediënt nog In huis ligt terwijl het weekmenu dag per dag gevuld wordt.
 * Per code de totale hoeveelheid in de eenheid van het eerste product; undefined = hoeveelheid onbekend.
 */
export type Voorraad = Map<string, { hoeveelheid?: number; eenheid?: string }>;

export function maakVoorraad(frigo: readonly FrigoItem[]): Voorraad {
  const voorraad: Voorraad = new Map();
  for (const f of receptFrigo(frigo)) {
    const sleutel = codeVan(f) ?? klein(f.naam);
    const nu = voorraad.get(sleutel);
    if (!nu) {
      voorraad.set(sleutel, { hoeveelheid: f.hoeveelheid, eenheid: f.eenheid });
      continue;
    }
    const factor = omrekenFactor(f.eenheid, nu.eenheid);
    nu.hoeveelheid = nu.hoeveelheid !== undefined && f.hoeveelheid !== undefined && factor !== undefined ? nu.hoeveelheid + f.hoeveelheid * factor : undefined;
  }
  return voorraad;
}

/**
 * Trekt af wat een gekozen gerecht van de hoofdingrediënten (gewicht ≥ 0,5) gebruikt. Wat op is (of waarvan we de
 * hoeveelheid niet kunnen vergelijken), komt in "verbruikt" en telt voor de volgende dagen niet meer mee.
 * Zo blijft een grote zak rijst meetellen, maar een bloemkool die vandaag opgaat niet.
 */
export function gebruikVoorraad(voorraad: Voorraad, ingredienten: readonly (ScoreIngredient & { hoeveelheid?: number; eenheid?: string })[], verbruikt: Set<string>): void {
  for (const ing of ingredienten) {
    if (inHuisGewicht(ing) < 0.5) continue;
    const sleutel = codeVan(ing) ?? klein(ing.naam);
    const v = voorraad.get(sleutel);
    if (!v) continue;
    const factor = omrekenFactor(ing.eenheid, v.eenheid);
    if (v.hoeveelheid !== undefined && ing.hoeveelheid !== undefined && ing.hoeveelheid > 0 && factor !== undefined) {
      v.hoeveelheid -= ing.hoeveelheid * factor;
      if (v.hoeveelheid > 0) continue;
    }
    voorraad.delete(sleutel);
    verbruikt.add(sleutel);
  }
}

/**
 * WEEK-374: welk deel van het gerecht ligt al in huis (0 tot 1)? Enkel de hoofd- en halve ingrediënten tellen (gewicht
 * ≥ 0,5: geen zout, olie of specerijen), elk volgens zijn gewicht en volgens hoeveel ervan in huis ligt (een restje telt
 * gedeeltelijk). Wat al door een ander gerecht van het weekmenu opgemaakt wordt (`verbruikt`), telt niet als in huis.
 * Zo krijgt een gerecht waarvoor je bijna niets meer moet kopen voorrang op een groot gerecht met één product uit huis.
 */
export function inHuisDekking(
  ingredienten: readonly ScoreIngredient[],
  frigo: readonly FrigoItem[],
  verbruikt: ReadonlySet<string> = new Set(),
): number {
  const gezien = new Set<string>();
  let totaal = 0;
  let inHuis = 0;
  for (const ing of ingredienten) {
    const sleutel = codeVan(ing) ?? klein(ing.naam);
    if (gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    const gewicht = inHuisGewicht(ing);
    if (gewicht < 0.5) continue;
    totaal += gewicht;
    if (verbruikt.has(sleutel)) continue;
    const passend = frigo.filter((f) => teltVoorIngredient(f, ing) && zelfdeIngredient(f, ing));
    if (!passend.length) continue;
    // genoegInHuis geeft minstens 25% voor een restje; hier telt het echte deel (0,25 → 0).
    inHuis += gewicht * Math.max(0, (genoegInHuis(ing, passend) - 0.25) / 0.75);
  }
  return totaal > 0 ? inHuis / totaal : 0;
}

/** WEEK-374: de score om te kiezen: wat uit huis gebruikt wordt, verhoogd met het deel van het gerecht dat al in huis ligt. */
export function inHuisKeuzeScore(score: number, dekking: number): number {
  return score * (1 + dekking);
}

/** WEEK-366: hoogstens zoveel namen in het label "♻ Al in huis", zodat het op één of twee regels past. */
export const AL_IN_HUIS_MAX = 4;

/**
 * WEEK-366: welke ingrediënten van dit gerecht liggen nu in huis? Voor het label "♻ Al in huis" bij een gerecht in het
 * weekmenu: zo zie je waarom het gekozen is. Enkel wat de keuze stuurt (hoofd- en halve ingrediënten, gewicht ≥ 0,5),
 * niet olie, zout of specerijen. Elke code één keer, in de taal van het toestel, in de volgorde van het recept.
 */
export function alInHuisNamen(
  ingredienten: readonly (ScoreIngredient & { code?: string })[],
  frigo: readonly FrigoItem[],
  taal: Taal,
): string[] {
  const vanPlanner = frigo;
  if (!vanPlanner.length) return [];
  const gezien = new Set<string>();
  const namen: string[] = [];
  for (const ing of ingredienten) {
    const code = codeVan(ing);
    const sleutel = code ?? klein(ing.naam);
    if (gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    if (inHuisGewicht(ing) < 0.5) continue;
    if (!vanPlanner.some((f) => teltVoorIngredient(f, ing) && zelfdeIngredient(f, ing))) continue;
    namen.push(code ? ingredientNaam(code, taal) : ing.naam);
    if (namen.length === AL_IN_HUIS_MAX) break;
  }
  return namen;
}
