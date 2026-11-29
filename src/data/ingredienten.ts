// De ingrediëntenlijst van de app (WEEK-205): de ingrediënten uit de databank, met winkelafdeling, eenheid en naam in elke taal.
// De gegevens staan in ingredienten.gegenereerd.ts (uit de databank gegenereerd). Dit bestand bevat enkel de logica erop.
// WEEK-252: die ingebouwde lijst is het vertrekpunt; bij het opstarten vult de app ze aan met de ingrediënten uit de
// databank (bewaard op het toestel, enkel opnieuw opgehaald als de databank gewijzigd is). Zo komen nieuwe
// ingrediënten binnen zonder nieuwe app-versie. Zie zetIngredientenUitDatabank.
// Volgorde van de namen: nl, fr, de, en.
import type { Taal } from '@/i18n';
import { INGREDIENTEN_DB } from '@/data/ingredienten.gegenereerd';

export type Afdeling =
  | 'groenten-fruit'
  | 'vlees-vis'
  | 'zuivel-eieren'
  | 'brood'
  | 'droge-voeding'
  | 'conserven-sauzen'
  | 'diepvries'
  | 'dranken';

export const AFDELINGEN: Afdeling[] = [
  'groenten-fruit',
  'vlees-vis',
  'zuivel-eieren',
  'brood',
  'droge-voeding',
  'conserven-sauzen',
  'diepvries',
  'dranken',
];

/** Eén ingrediënt: [categorie in de databank, eenheid, [naam nl, fr, de, en]]. */
export type IngredientInfo = readonly [categorie: string, eenheid: string, namen: readonly [string, string, string, string]];

/** De codes in de ingebouwde lijst (voor vaste tabellen hieronder). */
type IngebouwdeCode = keyof typeof INGREDIENTEN_DB;

/**
 * Een ingrediëntcode, bv. "witlof". Sinds WEEK-252 kan de lijst bij het opstarten groeien, dus elke tekst kan een code
 * zijn; isIngredient zegt of de app ze kent. De ingebouwde codes blijven voorgesteld in de editor.
 */
export type IngredientCode = IngebouwdeCode | (string & {});

const VOLGORDE: Taal[] = ['nl', 'fr', 'de', 'en'];

/** De lijst die de app nu gebruikt: de ingebouwde lijst, aangevuld met de databank (WEEK-252). */
let LIJST: Readonly<Record<string, IngredientInfo>> = INGREDIENTEN_DB;
let lijstVersie = 0;
/** Wat uit de databank bovenop de ingebouwde lijst komt (WEEK-252/254). */
let UIT_DATABANK: Record<string, IngredientInfo> = {};
/** WEEK-255: codes van samengevoegde dubbels en de code die ze nu hebben (uit de databank, tabel ingredient_aliassen). */
let ALIASSEN: Record<string, string> = {};

/** Zet de doorverwijzingen van samengevoegde ingrediënten (WEEK-255). */
export function zetIngredientAliassen(aliassen: Readonly<Record<string, string>>): void {
  ALIASSEN = { ...aliassen };
  lijstVersie++;
}

export function isIngredient(code: string): code is IngredientCode {
  return Object.prototype.hasOwnProperty.call(LIJST, code);
}

/** Categorie, eenheid en namen van een ingrediënt, of undefined als de app de code niet kent. */
export function ingredientInfo(code: string): IngredientInfo | undefined {
  // WEEK-255: een samengevoegde dubbel (bv. in een eigen recept of op de lijst van een toestel) toont het behouden ingrediënt.
  const c = ALIASSEN[code] ? naarDbCode(code) : code;
  return isIngredient(c) ? LIJST[c] : undefined;
}

/** Stijgt telkens de lijst verandert; zo weten afgeleide gegevens (bv. de zoekindex bij het inlezen) dat ze opnieuw moeten. */
export function ingredientenLijstVersie(): number {
  return lijstVersie;
}

/** De winkelafdeling bij een categorie uit de databank. */
export function afdelingVoorCategorie(categorie: string): Afdeling {
  switch (categorie) {
    case 'groente':
    case 'fruit':
      return 'groenten-fruit';
    case 'vlees':
    case 'vis':
      return 'vlees-vis';
    case 'zuivel':
    case 'ei':
    case 'eiwit':
      return 'zuivel-eieren';
    case 'condiment':
    case 'vet':
      return 'conserven-sauzen';
    default:
      return 'droge-voeding';
  }
}

/** Enkele producten horen in een andere winkelafdeling dan hun databankcategorie laat vermoeden. */
const AFDELING_PER_CODE: Readonly<Partial<Record<string, Afdeling>>> = {
  brood: 'brood',
  naan: 'brood',
  tortilla_wrap: 'brood',
  vissticks: 'diepvries',
  perziken_diepvries: 'diepvries',
  zomerfruit_diepvries: 'diepvries',
  ovenfriet: 'diepvries',
  bier: 'dranken',
  rode_wijn: 'dranken',
  witte_wijn: 'dranken',
  sake: 'dranken',
  sinaasappelsap: 'dranken',
  kokoswater: 'dranken',
  water: 'dranken',
  tonijn_blik: 'conserven-sauzen',
  tomaat_blokjes: 'conserven-sauzen',
  kidneybonen: 'conserven-sauzen',
  witte_bonen: 'conserven-sauzen',
  kikkererwten: 'conserven-sauzen',
  zwarte_bonen: 'conserven-sauzen',
  'maïs': 'conserven-sauzen',
  olijven: 'conserven-sauzen',
  // WEEK-358: courante producten
  rijstdrink: 'zuivel-eieren',
  kippennuggets: 'diepvries',
  frikandellen: 'diepvries',
  wit_brood: 'brood',
  bruin_brood: 'brood',
  meergranenbrood: 'brood',
  speltbrood: 'brood',
  toastbrood: 'brood',
  rozijnenbrood: 'brood',
  suikerbrood: 'brood',
  croissant: 'brood',
  chocoladebroodje: 'brood',
  sandwiches: 'brood',
  pannenkoeken: 'brood',
  luikse_wafels: 'brood',
  brusselse_wafels: 'brood',
  witte_bonen_tomatensaus: 'conserven-sauzen',
  perziken_siroop: 'conserven-sauzen',
  fruitcocktail: 'conserven-sauzen',
  tomatensoep: 'conserven-sauzen',
  groentesoep: 'conserven-sauzen',
  diepvriespizza: 'diepvries',
  frieten_diepvries: 'diepvries',
  kroketten: 'diepvries',
  kaaskroketten: 'diepvries',
  garnaalkroketten: 'diepvries',
  bitterballen: 'diepvries',
  loempias: 'diepvries',
  rosti: 'diepvries',
  roomijs: 'diepvries',
  bladspinazie_diepvries: 'diepvries',
  spinazie_creme: 'diepvries',
  lasagne_kant_en_klaar: 'diepvries',
  spuitwater: 'dranken',
  cola: 'dranken',
  limonade: 'dranken',
  appelsap: 'dranken',
  multivitaminesap: 'dranken',
  ijsthee: 'dranken',
  rose: 'dranken',
  schuimwijn: 'dranken',
  tonic: 'dranken',
  limonadesiroop: 'dranken',
  energiedrank: 'dranken',
  tamme_kastanjes: 'groenten-fruit',
  gedroogde_pruimen: 'droge-voeding',
  gedroogde_vijgen: 'droge-voeding',
};

export function afdelingVan(code: IngredientCode): Afdeling {
  return AFDELING_PER_CODE[code] ?? afdelingVoorCategorie(ingredientInfo(code)?.[0] ?? '');
}

export function ingredientNaam(code: IngredientCode, taal: Taal): string {
  const info = ingredientInfo(code);
  return info ? info[2][VOLGORDE.indexOf(taal)] : code;
}

/** Alle codes die de app kent. Wordt ter plaatse bijgewerkt als de lijst groeit (WEEK-252). */
export const INGREDIENT_CODES: IngredientCode[] = Object.keys(INGREDIENTEN_DB);

/**
 * WEEK-252: vult de ingebouwde lijst aan met de ingrediënten uit de databank. Een code uit de databank vervangt die
 * van de ingebouwde lijst (de databank is de bron); codes die enkel ingebouwd zijn, blijven. Geeft het aantal codes
 * terug dat de ingebouwde lijst niet kende.
 */
export function zetIngredientenUitDatabank(uitDatabank: Readonly<Record<string, IngredientInfo>>): number {
  UIT_DATABANK = { ...uitDatabank };
  LIJST = { ...INGREDIENTEN_DB, ...uitDatabank };
  const ingebouwd = Object.keys(INGREDIENTEN_DB);
  const nieuw = Object.keys(uitDatabank).filter((c) => !Object.prototype.hasOwnProperty.call(INGREDIENTEN_DB, c)).sort();
  INGREDIENT_CODES.splice(0, INGREDIENT_CODES.length, ...ingebouwd, ...nieuw);
  lijstVersie++;
  return nieuw.length;
}

/**
 * WEEK-254: voegt enkele ingrediënten toe die net (automatisch) in de databank gekomen zijn, bovenop wat er al uit de
 * databank kwam. Zo zijn ze meteen bruikbaar, nog voor de volgende start ze ophaalt.
 */
export function voegIngredientenToe(extra: Readonly<Record<string, IngredientInfo>>): void {
  if (!Object.keys(extra).length) return;
  zetIngredientenUitDatabank({ ...UIT_DATABANK, ...extra });
}

/**
 * Codes van de vroegere lokale catalogus (tot WEEK-205) en de databankcode die ze nu hebben.
 * Nodig om bewaarde lijsten, frigo's en eigen recepten van oudere versies te blijven begrijpen.
 */
const OUDE_CODE_NAAR_DB: Readonly<Record<string, IngredientCode>> = {
  tomaten: 'tomaat',
  tomatenblokjes: 'tomaat_blokjes',
  aardappelen: 'aardappel',
  wortelen: 'wortel',
  look: 'knoflook',
  parmezaan: 'kaas_parmezaan',
  zalmfilet: 'zalm',
  kippendijen: 'kipdijen',
  worsten: 'worst',
  tortillas: 'tortilla_wrap',
  mais: 'maïs',
  tonijn: 'tonijn_blik',
  erwten: 'doperwten',
  'bruin-bier': 'bier',
  'rode-linzen': 'linzen',
  spaghetti: 'pasta_spaghetti',
  lasagnevellen: 'lasagnebladen',
  bouillon: 'bouillonblokje',
  kaas: 'kaas_geraspt',
};

/** Zet een (oude) code om naar de databankcode; een databankcode blijft gelijk. */
export function naarDbCode(code: string): string {
  const oud = OUDE_CODE_NAAR_DB[code] ?? code;
  // WEEK-255: een samengevoegde dubbel verwijst naar het behouden ingrediënt (hoogstens een paar stappen ver).
  let c = oud;
  for (let i = 0; i < 5 && ALIASSEN[c]; i++) c = ALIASSEN[c];
  return c;
}

/**
 * De databankcode van een code, of undefined als de code onbekend is.
 * Sinds WEEK-205 is er maar één lijst: elke bekende code is een databankcode.
 */
export function dbCodeVan(code: string): IngredientCode | undefined {
  const db = naarDbCode(code);
  return isIngredient(db) ? db : undefined;
}

/**
 * Gemiddeld gewicht in gram van één stuk (WEEK-161). Zo kan een product in gram in de frigo
 * (bv. van vóór de omschakeling) toch met een recept op stuk koppelen. Benaderingen, geen exacte waarden.
 */
const GEWICHT_PER_STUK: Readonly<Record<string, number>> = {
  ui: 150, rode_ui: 150, tomaat: 120, wortel: 80, paprika: 150, prei: 200, sla: 300, courgette: 200, aubergine: 300,
  komkommer: 300, bloemkool: 600, broccoli: 300, witlof: 150, spitskool: 1000, witte_kool: 1200, knolselderij: 500,
  koolraap: 300, pastinaak: 150, clementine: 70, perzik: 150, kaki: 200, kokosnoot: 600, spaghettipompoen: 1500,
  // WEEK-358
  cordon_bleu: 150, frikandellen: 70, boulets: 120, eendenbout: 250, maatjes: 60, oesters: 80, croissant: 60, chocoladebroodje: 70,
  sandwiches: 45, pannenkoeken: 50, luikse_wafels: 90, brusselse_wafels: 60, thee: 2, diepvriespizza: 400, kroketten: 40,
  kaaskroketten: 50, garnaalkroketten: 50, bitterballen: 25, loempias: 80, rosti: 60, groene_chili: 15, kropsla: 300, selderij: 150, citroen: 100, sjalot: 30, mango: 350, pruimen: 60, andijvie: 400,
  paksoi: 400, ananas: 1000, eieren: 60, appel: 150, banaan: 120, kiwi: 80, avocado: 170, sinaasappel: 180, limoen: 60, peer: 170,
  // WEEK-270: porties vis en vlees, en knollen, zodat je in een gerecht ook "stuk" kunt kiezen (de lijst blijft in gram).
  kipfilet: 150, kalkoen: 150, varkensfilet: 150, zalm: 125, kabeljauw: 125, tong: 100, schelvishaasjes: 125, aardappel: 150, zoete_aardappel: 250, lente_ui: 15,
};

/** Gemiddeld gewicht van één stuk in gram, van een (oude) code of databankcode. Undefined als het niet bekend is. */
export function gewichtPerStuk(code: string): number | undefined {
  const db = dbCodeVan(code);
  return db ? GEWICHT_PER_STUK[db] : undefined;
}

/** De eenheid waarin een ingrediënt in de frigo en in recepten staat: die van de databank (WEEK-160). Onbekende code: gram. */
export function eenheidVan(code: string): string {
  const db = dbCodeVan(code);
  return (db && ingredientInfo(db)?.[1]) || 'g';
}

const normaliseerNaam = (t: string) =>
  t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * WEEK-343: de Nederlandse namen (Nederland) van vóór de overstap naar Vlaams. Ze worden nog altijd herkend: bij het inlezen
 * van een recept van een Nederlandse website en bij een product dat iemand zo in huis zet. [oude naam, code]
 */
export const OUDE_NAMEN: readonly (readonly [string, string])[] = [
  ['knoflook', 'knoflook'],
  ['knoflookpoeder', 'knoflookpoeder'],
  ['zuivelspread knoflook en kruiden', 'zuivelspread_knoflook'],
  ['sperziebonen', 'sperziebonen'],
  ['doperwten', 'doperwten'],
  ['kipfilet', 'kipfilet'],
  ['gerookte kipfilet', 'gerookte_kip'],
  ['kipgehakt', 'kipgehakt'],
  ['kwark', 'kwark'],
  ['plantaardige kwark', 'kwark_plantaardig'],
  ['rundergehakt', 'rundergehakt'],
  ['taugé', 'tauge'],
  ['zilvervliesrijst', 'volkorenrijst'],
  ['witlof', 'witlof'],
  ['hagelslag', 'hagelslag'],
  // WEEK-355: koolrabi heette in de databank verkeerd "koolraap" (dat is een andere groente).
  ['koolraap', 'koolraap'],
];

/**
 * WEEK-355: namen zoals ze in Belgische winkels op het etiket staan, voor ingrediënten die in de app anders heten.
 * Zoeken op de winkelnaam vindt het ingrediënt, en een product met die naam telt mee voor de gerechten. [winkelnaam, code]
 */
export const WINKELNAMEN: readonly (readonly [string, string])[] = [
  ['grapefruit', 'pompelmoes'],
  ['braambessen', 'braam'],
  ['knolselder', 'knolselderij'],
  ['raap', 'raapje'],
  ['butternut', 'butternut'],
  ['jalapeño', 'jalapeno'],
  ['appelsien', 'sinaasappel'],
  ['prinsessenbonen', 'sperziebonen'],
  ['cherrytomaatjes', 'kerstomaten'],
  ['cherrytomaten', 'kerstomaten'],
  ['aardpeer', 'topinamboer'],
  ['sharonfruit', 'kaki'],
  ['cranberry', 'verse_veenbessen'],
  ['cranberries', 'verse_veenbessen'],
  // WEEK-358: Vlaamse winkelnamen
  ['ajuin', 'ui'],
  ['patatten', 'aardappel'],
  ['selder', 'selderij'],
  ['blauwe bessen', 'bosbessen'],
  ['boontjes', 'sperziebonen'],
  ['kippenwit', 'kipfilet'],
  ['boerenboter', 'boter'],
  ['gemalen vlees', 'gehakt'],
  ['piccalilly', 'pickles'],
  ['rundsgebraad', 'rosbief'],
  // WEEK-360: gewone woorden zoals mensen ze intypen of zoals ze op een kasticket staan. "Kaas" alleen is meestal de
  // kaas voor in een gerecht (geraspt); "bonen" zijn in Vlaanderen groene bonen.
  ['kaas', 'kaas_geraspt'],
  ['geraspte kaas', 'kaas_geraspt'],
  ['boon', 'sperziebonen'],
  ['bonen', 'sperziebonen'],
  ['erwten', 'doperwten'],
  ['druif', 'druiven'],
  ['friet', 'frieten_diepvries'],
  ['frieten', 'frieten_diepvries'],
  ['frietjes', 'frieten_diepvries'],
  ['broodje', 'sandwiches'],
  ['broodjes', 'sandwiches'],
  ['kip', 'kipfilet'],
  ['kippen', 'kipfilet'],
  // WEEK-364: namen zoals gezinnen ze in het Frans, Engels of kort intikken (analyse gezinsruimte, 29/11/2026).
  ['betterave', 'rode_biet'],
  ['betteraves', 'rode_biet'],
  ['ansjovis', 'ansjovis'],
  ['anchois', 'ansjovis'],
  ['frites', 'frieten_diepvries'],
  ['graines de potiron', 'pompoenpitten'],
  ['graines de courge ou potiron', 'pompoenpitten'],
  ['glace', 'roomijs'],
  ['glaces', 'roomijs'],
  ['ijs', 'roomijs'],
  ['fish stick', 'vissticks'],
  ['fish sticks', 'vissticks'],
  ['visstick', 'vissticks'],
  ['légumes asiatiques', 'wokgroenten'],
  ['légumes mexicains', 'mexicaanse_roerbakgroente'],
  ['vinaigre', 'wijnazijn'],
  ['azijn', 'wijnazijn'],
  ['oeufs', 'eieren'],
  ['oeuf', 'eieren'],
  ['champignons de paris', 'champignons'],
  // WEEK-372: zoals op een kasticket ("marei het kippenei 6 st", "bosto risotto 1kg").
  ['kippenei', 'eieren'],
  ['kippeneieren', 'eieren'],
  ['risotto', 'risottorijst'],
];

/**
 * De databankcode van een ingrediënt op basis van zijn naam in een van de talen (WEEK-160).
 * Zo koppelt een frigo-product dat in een andere taal is ingegeven toch aan het juiste recept-ingrediënt.
 * Onbekende naam: undefined.
 */
export function dbCodeVanNaam(naam: string): string | undefined {
  const n = normaliseerNaam(naam);
  return n ? naamIndexNu().get(n) : undefined;
}

// WEEK-365: elke naam één keer genormaliseerd in een tabel, in plaats van bij elke opzoeking alle ingrediënten in 4 talen
// (traag op een smartphone: dit gebeurt bij elke toets in het zoekveld en voor elk product in huis).
let naamIndex: { versie: number; index: Map<string, string> } | null = null;
function naamIndexNu(): Map<string, string> {
  if (naamIndex?.versie === lijstVersie) return naamIndex.index;
  const index = new Map<string, string>();
  const zet = (naam: string, code: string) => {
    const n = normaliseerNaam(naam);
    if (n && !index.has(n)) index.set(n, code);
  };
  // Eerst de namen in elke taal, in de volgorde van de codes; dan de oude namen (WEEK-343) en de winkelnamen (WEEK-355).
  for (const code of INGREDIENT_CODES) for (const taal of VOLGORDE) zet(ingredientNaam(code, taal), code);
  for (const [naam, code] of [...OUDE_NAMEN, ...WINKELNAMEN]) if (isIngredient(code)) zet(naam, code);
  naamIndex = { versie: lijstVersie, index };
  return index;
}

/**
 * Basisvoorraad (WEEK-211): ingrediënten die elk huishouden in huis heeft en die nooit op de boodschappenlijst komen.
 * Ze blijven wel in het recept staan (de bereiding toont de hoeveelheid water).
 */
export const VOORRAAD_CODES: readonly IngredientCode[] = ['water', 'zout', 'zwarte_peper'];

/** Hoort een (oude) code of databankcode bij de basisvoorraad? */
export function isVoorraad(code: string | undefined): boolean {
  const db = code ? dbCodeVan(code) : undefined;
  return db !== undefined && VOORRAAD_CODES.includes(db);
}
