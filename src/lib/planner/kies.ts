// Zelf kiezen en verwijderen van een maaltijd in het weekmenu (WEEK-44).
// Pure logica: het scherm schrijft het resultaat weg.
import { Moment, MOMENTEN, Soort, StijlCode } from '@/data/recept';
import type { Vermijd } from '@/data/vermijden';
import type { Taal } from '@/i18n';
import { afdelingVanEigen, EigenRecept } from '@/lib/eigenrecepten';
import type { LijstItem } from '@/lib/lijst';
import { geschaaldeHoeveelheid, Gezin, schaalFactor } from '@/lib/schaal';
import { schaalKeukenMaat } from '@/lib/eenheden';
import type { DbPoolRecept } from './dbplan';
import { kooktijdVan, DagCode, KooktijdCode, PlanDag, PlanRecept, Weekplan, WEEKDAGEN } from './types';
import { momentVan } from './moment';
import { vermijdtRecept } from './vermijden';
import { stam } from '@/lib/stam'; // WEEK-353: gedeeld met het herkennen van producten in huis

/** Kleine letters, zonder accenten, zodat "croque" ook "Croqué" vindt. */
export const zoeksleutel = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLocaleLowerCase();

// ---------------------------------------------------------------- WEEK-342: zoeken op naam én ingrediënten

/** De zoekwoorden: kleine letters zonder accenten, losse woorden van minstens 2 tekens. */
export function zoekwoorden(zoek: string): string[] {
  return zoeksleutel(zoek)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
}


/** Komt dit zoekwoord voor in de tekst? Als deel van een woord, of een woord dat met dezelfde stam begint. */
function komtVoor(woord: string, tekst: string): boolean {
  if (tekst.includes(woord)) return true;
  const st = stam(woord);
  if (st.length < 3) return false;
  return tekst.split(/[^\p{L}\p{N}]+/u).some((t) => t && stam(t).startsWith(st));
}

/** Een gerecht zoals het zoeken het ziet: de naam (eventueel in elke taal) en de ingrediënten (in elke taal). */
export type Doorzoekbaar = {
  naam: string;
  titels?: Partial<Record<string, string>>;
  ingredienten: readonly { naam: string; code?: string; namen?: Partial<Record<string, string>> }[];
};

/**
 * Hoe goed past een gerecht bij de zoekterm? 0 = niet; 1 = elk woord in de naam of een ingrediënt; 2 = elk woord in de naam.
 * Leeg zoekveld: alles past (2).
 */
export function zoekTreffer(g: Doorzoekbaar, zoek: string): 0 | 1 | 2 {
  const woorden = zoekwoorden(zoek);
  if (!woorden.length) return 2;
  const naam = zoeksleutel([g.naam, ...Object.values(g.titels ?? {})].join(' '));
  if (woorden.every((w) => komtVoor(w, naam))) return 2;
  const ingredienten = zoeksleutel(
    g.ingredienten.flatMap((i) => [i.naam, ...(i.code ? [i.code.replace(/_/g, ' ')] : []), ...Object.values(i.namen ?? {})]).join(' | ')
  );
  return woorden.every((w) => komtVoor(w, naam) || komtVoor(w, ingredienten)) ? 1 : 0;
}

/** Sorteert op treffer (eerst de naam), de oorspronkelijke volgorde blijft binnen dezelfde treffer. */
function opTreffer<T>(lijst: readonly T[], treffer: (x: T) => number): T[] {
  return lijst
    .map((x, i) => ({ x, i, t: treffer(x) }))
    .filter((y) => y.t > 0)
    .sort((a, b) => b.t - a.t || a.i - b.i)
    .map((y) => y.x);
}

export type KiesFilter = {
  moment: Moment;
  kooktijden: readonly KooktijdCode[];
  stijlen: readonly StijlCode[];
  vermijd: readonly Vermijd[];
  /** WEEK-190: enkel vegetarische recepten. */
  enkelVegetarisch?: boolean;
  /** WEEK-216: enkel deze soorten (vis, vegetarisch, vlees); leeg of weggelaten = alle soorten. */
  soorten?: readonly Soort[];
  zoek: string;
  taal: Taal;
};

const momentVolgorde = (m: Moment) => MOMENTEN.indexOf(m);

/** WEEK-216: laat de soort door als er geen soortfilter is, of als de soort erin zit. "Enkel vegetarisch" (WEEK-190) blijft gelden. */
export function soortToegelaten(soort: Soort, f: Pick<KiesFilter, 'enkelVegetarisch' | 'soorten'>): boolean {
  if (f.enkelVegetarisch && soort !== 'vegetarisch') return false;
  return !f.soorten?.length || f.soorten.includes(soort);
}

/** WEEK-216: de startstand van de soortfilter op het kiesscherm, uit de voorkeur "enkel vegetarisch". */
export function startSoorten(enkelVegetarisch: boolean | undefined): Soort[] {
  return enkelVegetarisch ? ['vegetarisch'] : [];
}

/** WEEK-216: zet een soort aan of uit in de filter. */
export function wisselSoort(soorten: readonly Soort[], soort: Soort): Soort[] {
  return soorten.includes(soort) ? soorten.filter((s) => s !== soort) : [...soorten, soort];
}

/**
 * Recepten uit de databank (WEEK-191, tab "Ontdek"), gefilterd op de voorkeuren en de zoekterm.
 * Het moment, de kooktijd, de stijl, de vermijd-ingrediënten en de zoekterm bepalen de lijst.
 */
export function kiesbarePoolRecepten(pool: readonly DbPoolRecept[], f: KiesFilter): DbPoolRecept[] {
  const passend = pool.filter(
    (k) =>
      k.moment === f.moment &&
      (!f.kooktijden.length || f.kooktijden.includes(k.kooktijd)) &&
      (!f.stijlen.length || k.stijlen.some((s) => f.stijlen.includes(s))) &&
      !vermijdtRecept({ ingredienten: k.recept.ingredienten, soort: k.soort }, f.vermijd) &&
      soortToegelaten(k.soort, f)
  );
  // WEEK-342: zoeken op woorden uit de naam én op ingrediënten; eerst de gerechten met alle woorden in de naam.
  return opTreffer(passend, (k) => zoekTreffer(k.recept, f.zoek));
}

/**
 * Eigen recepten van het gezin (WEEK-191, tab "Ons gezin"). Eigen recepten gelden als avondeten.
 * De gezinsstijl (WEEK-192) laat het stijl-filter altijd door; andere eigen recepten vallen onder de gekozen stijlen.
 */
export function kiesbareEigenRecepten(lijst: readonly EigenRecept[], f: KiesFilter): EigenRecept[] {
  const passend = lijst.filter(
    (r) =>
      f.moment === 'avond' &&
      (!f.kooktijden.length || f.kooktijden.includes(kooktijdVan(r.minuten))) &&
      (!f.stijlen.length || r.gezinStijl === true || r.stijlen.some((s) => f.stijlen.includes(s))) &&
      !vermijdtRecept(r, f.vermijd) &&
      soortToegelaten(r.soort, f)
  );
  // WEEK-342: ook bij de eigen gerechten op naam én ingrediënten.
  return opTreffer(passend, (r) => zoekTreffer(r, f.zoek));
}

/**
 * WEEK-371: de eigen gerechten voor "Zelf kiezen". Past er geen enkel bij de kooktijd en keuken van het weekmenu, dan
 * toch alle eigen gerechten (nog wel met soort, vermijden en zoekterm), met `buitenFilter` = true zodat het scherm uitlegt
 * waarom. Vroeger leek het dan alsof het gezin geen gerechten had (gevonden in de testronde).
 */
export function eigenKeuzes(lijst: readonly EigenRecept[], f: KiesFilter): { recepten: EigenRecept[]; buitenFilter: boolean } {
  const passend = kiesbareEigenRecepten(lijst, f);
  if (passend.length || !lijst.length) return { recepten: passend, buitenFilter: false };
  const ruimer = kiesbareEigenRecepten(lijst, { ...f, kooktijden: [], stijlen: [] });
  return { recepten: ruimer, buitenFilter: ruimer.length > 0 };
}

/** Zet een eigen recept om naar een planrecept, met de gezinsgrootte als schaal (zoals de databank). */
export function eigenNaarPlanRecept(r: EigenRecept, gezin: Gezin): PlanRecept {
  return {
    id: r.id,
    naam: r.naam,
    soort: r.soort,
    minuten: r.minuten,
    stijlen: [...r.stijlen],
    ingredienten: r.ingredienten.map((i) => ({
      naam: i.naam,
      hoeveelheid: geschaaldeHoeveelheid(i.hoeveelheid, gezin, i.eenheid),
      eenheid: i.eenheid,
      ...(afdelingVanEigen(i) ? { afdeling: afdelingVanEigen(i) } : {}),
      ...(i.code ? { code: i.code } : {}),
      // WEEK-270: de gekozen keukeneenheid schaalt mee met het gezin (2 el per volwassene → 5 el voor 2,5 porties).
      ...(i.keuken ? { keuken: schaalKeukenMaat(i.keuken, schaalFactor(gezin)) } : {}),
    })),
  };
}

/** Zet een ander recept op dezelfde plek: dag, moment en datum blijven, de voortgang (gekookt, frigo) gaat weg. */
export function vervangDoorPlanRecept(plan: Weekplan, index: number, recept: PlanRecept): Weekplan {
  const huidig = plan.dagen[index];
  // WEEK-272: een gekookt gerecht blijft vast.
  if (!huidig || huidig.gedaan) return plan;
  const nieuw: PlanDag = {
    dag: huidig.dag,
    ...(huidig.moment ? { moment: huidig.moment } : {}),
    ...(huidig.datum ? { datum: huidig.datum } : {}), // WEEK-204: de datum bleef vroeger niet bewaard
    recept,
  };
  return { ...plan, dagen: plan.dagen.map((d, i) => (i === index ? nieuw : d)) };
}

/**
 * Verwijdert de maaltijd op `index`. Enkel als die nog niet gekookt is en nog hetzelfde is als wat het scherm toonde;
 * anders blijft het plan ongewijzigd (een ander gezinslid kan het intussen veranderd hebben).
 */
export function verwijderDag(plan: Weekplan, index: number, verwacht: { gemaaktOp: string; receptNaam: string }): Weekplan {
  const huidig = plan.dagen[index];
  if (!huidig || huidig.gedaan || plan.gemaaktOp !== verwacht.gemaaktOp || huidig.recept.naam !== verwacht.receptNaam) return plan;
  return { ...plan, dagen: plan.dagen.filter((_, i) => i !== index) };
}

/** Haalt de ingrediënten van één recept van de boodschappenlijst. Geeft het aantal verwijderde items terug. */
export function zonderReceptVanLijst(
  items: readonly LijstItem[],
  dag: DagCode,
  naam: string
): { over: LijstItem[]; verwijderd: number } {
  const over: LijstItem[] = items.filter((i) => !(i.recept && i.recept.dag === dag && i.recept.naam === naam));
  return { over, verwijderd: items.length - over.length };
}

/** WEEK-321: Zelf kiezen toont alle gerechten samen, of enkel die van de app of van het gezin. */
export type KiesBron = 'alle' | 'app' | 'gezin';
export const KIES_BRONNEN: readonly KiesBron[] = ['alle', 'app', 'gezin'];

/** WEEK-321: de keuzes voor de gekozen bron. Bij "alle" eerst de eigen gerechten van het gezin, dan die van de app. */
export function keuzesVoorBron<T>(bron: KiesBron, app: readonly T[], gezin: readonly T[]): T[] {
  if (bron === 'app') return [...app];
  if (bron === 'gezin') return [...gezin];
  return [...gezin, ...app];
}
