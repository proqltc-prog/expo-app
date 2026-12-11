// WEEK-378: Boodschappen en In huis visueler. Eén kleurtaal (oranje = nog kopen, petrol = in huis), een eigen icoon en
// kleur per categorie, voortgang, wat al in huis ligt bij een product op de lijst, en per product in huis een bolletje
// met label (nodig voor het weekmenu, bijna vervallen, vervallen). Pure logica zonder React Native.
import { PALET } from '@/lib/thema';
import type { Afdeling } from '@/data/ingredienten';
import { omrekenVoor, pastBij, teltVoorIngredient, teltVoorRecepten, verdeelFrigo, type FrigoItem } from './frigo';
import { itemsUitPlan } from './lijst';
import { dagenTussen, houdbaarStatus, isoDatum, vandaag, WAARSCHUW_DAGEN } from './houdbaarheid';
import { WEEKDAGEN, type DagCode, type PlanDag } from './planner/types';

// ── Kleurtaal ────────────────────────────────────────────────────────────────

/** WEEK-395: petrol = in huis; oranje = nog kopen of bijna vervallen; rood (signaal) = vervallen. */
export const KLEUREN = {
  kopen: PALET.oranje,
  kopenZacht: PALET.oranjeZacht,
  kopenDonker: PALET.oranjeTekst,
  inHuis: PALET.petrol,
  inHuisZacht: PALET.petrolZacht,
  inHuisDonker: PALET.petrolDonker,
  bijna: PALET.oranje,
  bijnaZacht: PALET.oranjeZacht,
  bijnaDonker: PALET.oranjeTekst,
  vervallen: PALET.fout,
  vervallenZacht: PALET.foutZacht,
  vervallenDonker: PALET.foutDonker,
  neutraal: PALET.grijsLicht,
  neutraalZacht: PALET.mist,
} as const;

/** Een eigen icoon (MaterialCommunityIcons, herkenbare voeding) per winkelafdeling; WEEK-395: allemaal in petrol. */
export type AfdelingStijl = { icoon: string; kleur: string; zacht: string };

const AFDELING_STIJL: Record<Afdeling | 'overig', AfdelingStijl> = {
  'groenten-fruit': { icoon: 'food-apple-outline', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  'vlees-vis': { icoon: 'food-drumstick-outline', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  'zuivel-eieren': { icoon: 'cheese', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  brood: { icoon: 'bread-slice-outline', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  'droge-voeding': { icoon: 'pasta', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  'conserven-sauzen': { icoon: 'bottle-tonic-outline', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  diepvries: { icoon: 'snowflake', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  dranken: { icoon: 'bottle-soda-outline', kleur: PALET.petrol, zacht: PALET.petrolZacht },
  overig: { icoon: 'tag-outline', kleur: PALET.grijs, zacht: PALET.mist },
};

/** De stijl van een afdeling; een onbekende of ontbrekende afdeling krijgt de stijl van "overig". */
export function afdelingStijl(afdeling: string | undefined): AfdelingStijl {
  return afdeling && Object.prototype.hasOwnProperty.call(AFDELING_STIJL, afdeling) ? AFDELING_STIJL[afdeling as Afdeling] : AFDELING_STIJL.overig;
}

/** De stijl van een gerecht op de lijst (per gerecht gegroepeerd); WEEK-395: in petrol, zoals de afdelingen. */
export const GERECHT_STIJL: AfdelingStijl = { icoon: 'silverware-fork-knife', kleur: PALET.petrol, zacht: PALET.petrolZacht };

// ── Voortgang ────────────────────────────────────────────────────────────────

export type Voortgang = { gekocht: number; totaal: number; fractie: number; klaar: boolean };

/**
 * Voortgang uit "open" en "totaal" (zoals telRegels ze geeft). Begrensd: nooit negatief, nooit meer dan het totaal.
 * Een lege lijst is 0 % en niet "klaar" (er valt niets te vieren).
 */
export function voortgang(open: number, totaal: number): Voortgang {
  const t = Math.max(0, Math.floor(Number.isFinite(totaal) ? totaal : 0));
  const o = Math.min(t, Math.max(0, Math.floor(Number.isFinite(open) ? open : 0)));
  const gekocht = t - o;
  return { gekocht, totaal: t, fractie: t ? gekocht / t : 0, klaar: t > 0 && o === 0 };
}

/** Voortgang van één groep op de lijst: hoeveel regels al afgevinkt zijn. */
export function sectieVoortgang(regels: readonly { afgevinkt: boolean }[]): Voortgang {
  return voortgang(regels.filter((r) => !r.afgevinkt).length, regels.length);
}

// ── Al in huis bij een product op de lijst ───────────────────────────────────

export type AlInHuis =
  /** Ligt er een gekende hoeveelheid, omgerekend naar de eenheid van de regel. */
  | { soort: 'hoeveelheid'; hoeveelheid: number; eenheid?: string }
  /** Er ligt iets, maar zonder (omrekenbare) hoeveelheid. */
  | { soort: 'iets' };

const rond = (x: number) => Math.round(x * 100) / 100;

/**
 * WEEK-378: wat ligt er al in huis van dit product op de lijst? Enkel bij een open regel: wat je net kocht (een product
 * dat uit precies deze lijstitems kwam) telt niet, anders zou elk vinkje "al in huis" tonen. Eenheden worden
 * omgerekend zoals bij de boodschappenlijst (omrekenVoor); kan dat niet, dan enkel "ook in huis".
 */
export function alInHuis(
  regel: { naam: string; code?: string; eenheid?: string; afgevinkt: boolean; ids: readonly string[] },
  frigo: readonly FrigoItem[],
): AlInHuis | undefined {
  if (regel.afgevinkt) return undefined;
  const eigen = new Set(regel.ids);
  const ing = { naam: regel.naam, code: regel.code, eenheid: regel.eenheid };
  const passend = frigo.filter((f) => !(f.lijstId && eigen.has(f.lijstId)) && teltVoorIngredient(f, ing) && pastBij(f, ing));
  if (!passend.length) return undefined;
  let totaal = 0;
  let gekend = true;
  for (const f of passend) {
    const factor = omrekenVoor(ing, f);
    if (f.hoeveelheid === undefined || !factor || !(f.hoeveelheid > 0)) {
      gekend = false;
      continue;
    }
    totaal += f.hoeveelheid / factor;
  }
  if (!gekend || !(totaal > 0)) return { soort: 'iets' };
  // Stuks en teentjes: hele getallen naar beneden (je hebt 1 ui, niet 1,5).
  const h = regel.eenheid === 'stuk' || regel.eenheid === 'teentje' ? Math.floor(totaal + 1e-9) : rond(totaal);
  return h > 0 ? { soort: 'hoeveelheid', hoeveelheid: h, eenheid: regel.eenheid } : { soort: 'iets' };
}

/**
 * WEEK-378: wat al in huis ligt, toegewezen per gerecht zoals de boodschappenlijst het zelf rekent (trekFrigoAf):
 * de open, bevestigde gerechten in de volgorde van het weekmenu nemen om de beurt uit de voorraad. Zo staat 500 g
 * aardappelen maar bij één gerecht als "al in huis" en niet bij elk gerecht met aardappelen (dan zou je denken dat je
 * het dubbel hebt). Wat uit precies deze lijstitems gekocht werd, telt niet (zoals trekFrigoAf). Sleutel = lijstitem-id.
 */
export function inHuisPerGerecht(dagen: readonly PlanDag[], sleutel: string | undefined, frigo: readonly FrigoItem[]): Map<string, AlInHuis> {
  const origineel = itemsUitPlan(dagen, sleutel);
  const eigen = new Set(origineel.map((i) => i.id));
  const voorraad = frigo.filter((f) => !f.lijstId || !eigen.has(f.lijstId));
  const dekking = verdeelFrigo(origineel, voorraad);
  const kaart = new Map<string, AlInHuis>();
  origineel.forEach((i, n) => {
    const d = dekking[n];
    if (d.gedekt === 'niet') return;
    // Ligt er iets zonder hoeveelheid, dan weten we niet hoeveel: nooit een getal verzinnen.
    const onbekend = voorraad.some((f) => f.hoeveelheid === undefined && teltVoorIngredient(f, i) && pastBij(f, i));
    if (i.hoeveelheid === undefined || onbekend) {
      kaart.set(i.id, { soort: 'iets' });
      return;
    }
    const gedekt = d.gedekt === 'geheel' ? i.hoeveelheid : i.hoeveelheid - (d.rest ?? 0);
    const h = i.eenheid === 'stuk' || i.eenheid === 'teentje' ? Math.floor(gedekt + 1e-9) : rond(gedekt);
    kaart.set(i.id, h > 0 ? { soort: 'hoeveelheid', hoeveelheid: h, eenheid: i.eenheid } : { soort: 'iets' });
  });
  return kaart;
}

/**
 * WEEK-378: "al in huis" voor een regel op de lijst. Een regel van het weekmenu (ook samengevoegd per categorie) telt
 * enkel wat aan zijn gerechten toegewezen is (inHuisPerGerecht); een ander product (zelf toegevoegd) toont wat er in
 * totaal in huis ligt (alInHuis). Een afgevinkte regel toont niets.
 */
export function alInHuisVoorRegel(
  regel: { naam: string; code?: string; eenheid?: string; afgevinkt: boolean; ids: readonly string[] },
  perGerecht: ReadonlyMap<string, AlInHuis>,
  isGerecht: (id: string) => boolean,
  frigo: readonly FrigoItem[],
): AlInHuis | undefined {
  if (regel.afgevinkt) return undefined;
  if (!regel.ids.length || !regel.ids.every(isGerecht)) return alInHuis(regel, frigo);
  let totaal = 0;
  let iets = false;
  for (const id of regel.ids) {
    const a = perGerecht.get(id);
    if (!a) continue;
    if (a.soort === 'iets') iets = true;
    else totaal += a.hoeveelheid;
  }
  if (totaal > 0) return { soort: 'hoeveelheid', hoeveelheid: rond(totaal), eenheid: regel.eenheid };
  return iets ? { soort: 'iets' } : undefined;
}

/** WEEK-396: wat elk gerecht in totaal nodig heeft (voor de voorraad eraf gaat). Sleutel = lijstitem-id. */
export function nodigPerGerecht(dagen: readonly PlanDag[], sleutel: string | undefined): Map<string, number> {
  return new Map(itemsUitPlan(dagen, sleutel).flatMap((i) => (i.hoeveelheid === undefined ? [] : [[i.id, i.hoeveelheid] as const])));
}

/**
 * WEEK-396: hoeveel heeft deze regel in totaal nodig, om naast "al in huis" te tonen ("600 g nodig, 500 g al in huis")?
 * Rechts staat immers enkel wat nog te kopen is. Enkel voor een regel van het weekmenu waarvan een deel in huis ligt;
 * anders undefined, en dan blijft de korte tekst staan (zelf toegevoegd product, onbekende hoeveelheid).
 */
export function nodigVoorRegel(
  ids: readonly string[],
  inHuis: AlInHuis | undefined,
  nodig: ReadonlyMap<string, number>,
): number | undefined {
  if (inHuis?.soort !== 'hoeveelheid' || !ids.length) return undefined;
  let totaal = 0;
  for (const id of ids) {
    const n = nodig.get(id);
    if (n === undefined) return undefined;
    totaal += n;
  }
  totaal = rond(totaal);
  return totaal > inHuis.hoeveelheid ? totaal : undefined;
}

/**
 * WEEK-396: past de tekst niet op één regel, dan enkel na de komma afbreken ("600 g nodig," / "500 g al in huis") en
 * nooit midden in een stuk ("… al in" / "huis"). De andere spaties worden vaste spaties.
 */
export const breekNaKomma = (tekst: string) => tekst.replace(/(,?) /g, (_, komma: string) => (komma ? ', ' : '\u00a0'));

// ── Status van een product in huis ───────────────────────────────────────────

export type InHuisToon = 'vervallen' | 'vandaag' | 'bijna' | 'nodig' | 'gewoon';

export type InHuisStatus = {
  /** De kleur van het bolletje: het dringendste. */
  toon: InHuisToon;
  /** Dagen tot de vervaldatum (negatief = vervallen); ontbreekt zonder datum. */
  dagenTot?: number;
  houdbaarTot?: string;
  /** De bevestigde, nog niet gekookte gerechten waarvoor dit product nodig is, in de volgorde van het weekmenu. */
  nodigVoor: { dag: DagCode; datum?: string }[];
};

/**
 * WEEK-378: bolletje en label van een product in huis. Volgorde van dringendheid: vervallen > vervalt vandaag > vervalt
 * binnen WAARSCHUW_DAGEN dagen > nodig voor het weekmenu > gewoon. Een product zonder datum vervalt nooit (er wordt
 * niets geschat, WEEK-20). `dagen` zijn de open, bevestigde dagen (openBevestigdeDagen).
 */
export function inHuisStatus(
  items: readonly FrigoItem[],
  houdbaarTot: string | undefined,
  dagen: readonly PlanDag[],
  nu: Date,
): InHuisStatus {
  const nodigVoor: { dag: DagCode; datum?: string }[] = [];
  for (const d of dagen) {
    const nodig = items.some((f) => teltVoorRecepten(f) && d.recept.ingredienten.some((ing) => pastBij(f, ing)));
    if (nodig && !nodigVoor.some((n) => n.dag === d.dag && n.datum === d.datum)) nodigVoor.push({ dag: d.dag, ...(d.datum ? { datum: d.datum } : {}) });
  }
  const datum = isoDatum(houdbaarTot);
  const status = houdbaarStatus(datum, nu);
  const dagenTot = datum ? dagenTussen(vandaag(nu), datum) : undefined;
  const toon: InHuisToon =
    status === 'verlopen' ? 'vervallen' : dagenTot === 0 ? 'vandaag' : status === 'bijnaVerlopen' ? 'bijna' : nodigVoor.length ? 'nodig' : 'gewoon';
  return { toon, ...(datum ? { houdbaarTot: datum, dagenTot } : {}), nodigVoor };
}

/** De kleuren bij een toon: bolletje, zachte achtergrond van het label en de tekstkleur erop. */
export function toonKleur(toon: InHuisToon): { kleur: string; zacht: string; tekst: string } {
  switch (toon) {
    case 'vervallen':
    case 'vandaag':
      return { kleur: KLEUREN.vervallen, zacht: KLEUREN.vervallenZacht, tekst: KLEUREN.vervallenDonker };
    case 'bijna':
      return { kleur: KLEUREN.bijna, zacht: KLEUREN.bijnaZacht, tekst: KLEUREN.bijnaDonker };
    case 'nodig':
      return { kleur: KLEUREN.inHuis, zacht: KLEUREN.inHuisZacht, tekst: KLEUREN.inHuisDonker };
    default:
      return { kleur: KLEUREN.neutraal, zacht: KLEUREN.neutraalZacht, tekst: PALET.grijs };
  }
}

/** `bijna` telt ook wat al vervallen is; `vervallen` (vandaag op of vervallen) apart, om het vakje rood te kleuren. */
export type InHuisOverzicht = { totaal: number; nodig: number; bijna: number; vervallen: number };

/**
 * Het overzicht bovenaan In huis: aantal producten (regels), hoeveel nodig zijn voor het weekmenu en hoeveel binnen
 * WAARSCHUW_DAGEN vervallen of al vervallen zijn. Een product kan zowel nodig als bijna vervallen zijn.
 */
export function inHuisOverzicht(statussen: readonly InHuisStatus[]): InHuisOverzicht {
  return {
    totaal: statussen.length,
    nodig: statussen.filter((s) => s.nodigVoor.length > 0).length,
    bijna: statussen.filter((s) => s.toon === 'vervallen' || s.toon === 'vandaag' || s.toon === 'bijna').length,
    vervallen: statussen.filter((s) => s.toon === 'vervallen' || s.toon === 'vandaag').length,
  };
}

/** Is een datum (yyyy-mm-dd) binnen de waarschuwingstermijn? Hulpje voor tests en labels. */
export const binnenWaarschuwing = (dagenTot: number | undefined) => dagenTot !== undefined && dagenTot >= 0 && dagenTot <= WAARSCHUW_DAGEN;

// ── Korte dagnamen ───────────────────────────────────────────────────────────

/**
 * Korte dagnaam ("di", "mar.", "Di", "Tue") in de taal van het toestel. Met een geldige datum die dag; anders de
 * weekdag van de dagcode. Gebruikt een middag-tijdstip zodat een tijdzone de dag niet verschuift.
 */
export function korteDag(dag: DagCode, datum: string | undefined, locale: string): string {
  const iso = isoDatum(datum);
  let d: Date;
  if (iso) d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)), 12);
  else {
    const i = WEEKDAGEN.indexOf(dag);
    // 29 november 2026 is een zondag (index 0).
    d = new Date(2026, 10, 29 + Math.max(0, i), 12);
  }
  return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d).replace(/\.$/, '');
}

/** De dagnamen voor het label "voor di, do": dubbels weg, hoogstens `max` en daarna "+n". */
export function nodigLabel(nodigVoor: readonly { dag: DagCode; datum?: string }[], locale: string, max = 2): string {
  const namen = [...new Set(nodigVoor.map((n) => korteDag(n.dag, n.datum, locale)))];
  if (namen.length <= max) return namen.join(', ');
  return `${namen.slice(0, max).join(', ')} +${namen.length - max}`;
}

// ── Filter via het overzicht bovenaan In huis ────────────────────────────────

/** WEEK-378: tik op "nodig deze week" of "bijna vervallen" filtert de lijst; undefined = alles. */
export type OverzichtFilter = 'nodig' | 'bijna' | undefined;

/** Tik op een vakje: dat filter aan; nog eens op hetzelfde vakje: filter uit (geen extra knop, afspraak eigenaar). */
export function wisselOverzichtFilter(huidig: OverzichtFilter, gekozen: 'nodig' | 'bijna'): OverzichtFilter {
  return huidig === gekozen ? undefined : gekozen;
}

/** Hoort een product bij het filter? "bijna" telt ook wat vandaag op moet of al vervallen is (zoals het getal erboven). */
export function pastBijOverzicht(status: InHuisStatus, filter: OverzichtFilter): boolean {
  if (!filter) return true;
  if (filter === 'nodig') return status.nodigVoor.length > 0;
  return status.toon === 'bijna' || status.toon === 'vandaag' || status.toon === 'vervallen';
}

/**
 * Het filter dat echt geldt: valt er niets meer onder (bv. het laatste bijna vervallen product werd weggehaald of
 * opgegeten), dan gaat het vanzelf uit, zodat je nooit naar een lege lijst kijkt zonder te weten waarom.
 */
export function geldigOverzichtFilter(filter: OverzichtFilter, o: InHuisOverzicht): OverzichtFilter {
  if (filter === 'nodig' && o.nodig === 0) return undefined;
  if (filter === 'bijna' && o.bijna === 0) return undefined;
  return filter;
}
