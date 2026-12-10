// WEEK-384: de uitleg achter (i), als korte lijst: per knop of symbool één regel met het icoon zoals op het scherm,
// een titel van enkele woorden en één korte zin. Geen lappen tekst: een telefoon leest men in één oogopslag.
// Pure logica: welke regels er per pagina zijn en welke vertaalsleutels ze gebruiken. Het scherm tekent ze
// (src/ui/infoBlad.tsx). Teksten: info.<venster>.titel / .intro / .voet, info.<venster>.kop.<groep>,
// info.<venster>.<regel>.titel / .tekst (en .pil voor een knop met tekst).
import { PALET } from '@/lib/thema';
import { KLEUREN } from '@/lib/voorraadBeeld';
import { UITLEG_ICONEN, type UitlegIcoon, type UitlegIcoonNaam } from '@/lib/uitlegIconen';
import { icoonTitelSleutel, icoonUitlegSleutel, WEEKMENU_ICONEN } from '@/lib/planner/weekmenuIconen';

/**
 * Hoe het icoon getekend wordt, zoals op het scherm:
 * rond = omrande ronde knop · knop = gevulde ronde knop · vak = getint vierkant (tabbladen, categorieën) ·
 * kaal = enkel het icoon · vink = het oranje vinkvak · tegel = een vakje van het overzicht · pil = knop met tekst.
 */
export type InfoVorm = 'rond' | 'knop' | 'vak' | 'kaal' | 'vink' | 'tegel' | 'pil';

type RegelDef = { id: string; icoon?: UitlegIcoonNaam; vorm: InfoVorm; pil?: boolean; kleur?: string; zacht?: string; plusje?: boolean };
type GroepDef = { kop?: string; noot?: boolean; regels: RegelDef[] };
type VensterDef = { intro: boolean; voet: boolean; groepen: GroepDef[] };

export const INFO_VENSTERS = {
  lijst: {
    intro: true,
    voet: false,
    groepen: [
      {
        kop: 'lijst',
        regels: [
          { id: 'weekmenu', icoon: 'weekplanner', vorm: 'vak' },
          { id: 'andere', icoon: 'andere', vorm: 'vak' },
          { id: 'afvinken', vorm: 'vink' },
          { id: 'groep', vorm: 'vink' },
          { id: 'alInHuis', icoon: 'inHuis', vorm: 'kaal' },
        ],
      },
      {
        kop: 'knoppen',
        regels: [
          { id: 'groeperen', icoon: 'perGerecht', vorm: 'rond' },
          { id: 'zoeken', icoon: 'zoek', vorm: 'rond' },
          { id: 'scannen', icoon: 'camera', vorm: 'rond' },
          { id: 'winkels', icoon: 'winkels', vorm: 'kaal' },
        ],
      },
    ],
  },
  frigo: {
    intro: true,
    voet: true,
    groepen: [
      {
        kop: 'overzicht',
        noot: true,
        regels: [
          { id: 'inHuis', icoon: 'inHuis', vorm: 'tegel', zacht: KLEUREN.inHuisZacht },
          { id: 'nodig', icoon: 'nodig', vorm: 'tegel', zacht: PALET.petrolZacht },
          { id: 'bijna', icoon: 'bijna', vorm: 'tegel', zacht: KLEUREN.bijnaZacht },
        ],
      },
      {
        kop: 'knoppen',
        regels: [
          { id: 'groeperen', icoon: 'perCategorie', vorm: 'pil' },
          { id: 'zoeken', icoon: 'zoek', vorm: 'rond' },
          { id: 'scannen', icoon: 'scan', vorm: 'rond' },
          { id: 'kasticket', icoon: 'kasticket', vorm: 'rond' },
        ],
      },
      {
        kop: 'product',
        regels: [
          { id: 'hoeveelheid', icoon: 'potlood', vorm: 'kaal' },
          { id: 'houdbaarheid', icoon: 'kalender', vorm: 'kaal' },
          { id: 'weghalen', icoon: 'sluit', vorm: 'kaal' },
        ],
      },
    ],
  },
  kies: {
    intro: true,
    voet: true,
    groepen: [
      {
        regels: [
          { id: 'gezin', icoon: 'huisje', vorm: 'pil' },
          { id: 'zoeken', icoon: 'zoek', vorm: 'kaal' },
          { id: 'soort', vorm: 'pil', pil: true, kleur: KLEUREN.vervallen },
          { id: 'sterren', icoon: 'ster', vorm: 'kaal' },
        ],
      },
    ],
  },
  gerechten: {
    intro: true,
    voet: true,
    groepen: [
      {
        regels: [
          { id: 'nieuw', icoon: 'boekje', vorm: 'rond', plusje: true },
          { id: 'huisje', icoon: 'huisje', vorm: 'kaal' },
          { id: 'wijzigen', icoon: 'volgende', vorm: 'kaal' },
        ],
      },
    ],
  },
  eigenRecept: {
    intro: true,
    voet: true,
    groepen: [
      {
        kop: 'inlezen',
        regels: [
          { id: 'link', icoon: 'link', vorm: 'vak' },
          { id: 'foto', icoon: 'foto', vorm: 'vak' },
        ],
      },
      {
        kop: 'nakijken',
        regels: [
          { id: 'gebruik', icoon: 'klaar', vorm: 'knop' },
          { id: 'hoeveelheid', icoon: 'weegschaal', vorm: 'knop' },
          { id: 'kiezen', icoon: 'potlood', vorm: 'rond' },
          { id: 'overslaan', icoon: 'overslaan', vorm: 'rond' },
          { id: 'opzoeken', icoon: 'opnieuw', vorm: 'rond' },
        ],
      },
    ],
  },
  bereiding: {
    intro: true,
    voet: false,
    groepen: [
      {
        regels: [
          { id: 'stappen', icoon: 'volgende', vorm: 'knop' },
          { id: 'klaar', icoon: 'klaar', vorm: 'knop' },
          { id: 'wekker', icoon: 'wekker', vorm: 'pil' },
          { id: 'tekst', vorm: 'pil', pil: true },
          { id: 'inHuis', icoon: 'inHuisVink', vorm: 'kaal' },
        ],
      },
    ],
  },
  scan: {
    intro: true,
    voet: true,
    groepen: [
      {
        regels: [
          { id: 'intypen', icoon: 'intypen', vorm: 'knop' },
          { id: 'historiek', icoon: 'historiek', vorm: 'knop' },
          { id: 'vergelijken', icoon: 'vergelijken', vorm: 'rond' },
          { id: 'delen', icoon: 'delen', vorm: 'rond' },
        ],
      },
    ],
  },
  gezin: {
    intro: true,
    voet: false,
    groepen: [
      {
        regels: [
          { id: 'menu', icoon: 'menu', vorm: 'vak' },
          { id: 'lijst', icoon: 'boodschappen', vorm: 'vak' },
          { id: 'frigo', icoon: 'inHuisTab', vorm: 'vak' },
          { id: 'gerechten', icoon: 'boekje', vorm: 'vak' },
          { id: 'gezin', icoon: 'gezin', vorm: 'vak' },
          { id: 'sterren', icoon: 'ster', vorm: 'vak' },
          { id: 'uitleg', icoon: 'info', vorm: 'vak' },
        ],
      },
    ],
  },
} as const satisfies Record<string, VensterDef>;

export type InfoVensterNaam = keyof typeof INFO_VENSTERS;
export const INFO_VENSTER_NAMEN = Object.keys(INFO_VENSTERS) as InfoVensterNaam[];

/** Wat het scherm tekent: alles al vertaald, met de Ionicons-naam en de kleur (zonder kleur: die van de pagina). */
export type InfoRegelBeeld = { id: string; icoon?: string; kleur?: string; zacht?: string; vorm: InfoVorm; titel: string; tekst: string; pil?: string; plusje?: boolean };
export type InfoGroepBeeld = { kop?: string; regels: InfoRegelBeeld[]; noot?: string };
export type InfoBeeld = { titel: string; intro?: string; groepen: InfoGroepBeeld[]; voet?: string };

const def = (v: InfoVensterNaam): VensterDef => INFO_VENSTERS[v] as VensterDef;

/** Alle vertaalsleutels die een venster gebruikt (voor de tests: ze moeten in elke taal bestaan). */
export function infoSleutels(v: InfoVensterNaam): string[] {
  const d = def(v);
  const uit = [`info.${v}.titel`];
  if (d.intro) uit.push(`info.${v}.intro`);
  for (const g of d.groepen) {
    if (g.kop) uit.push(`info.${v}.kop.${g.kop}`);
    if (g.noot) uit.push(`info.${v}.noot.${g.kop}`);
    for (const r of g.regels) {
      uit.push(`info.${v}.${r.id}.titel`, `info.${v}.${r.id}.tekst`);
      if (r.pil) uit.push(`info.${v}.${r.id}.pil`);
    }
  }
  if (d.voet) uit.push(`info.${v}.voet`);
  return uit;
}

function regelBeeld(r: RegelDef, titel: string, tekst: string, pil?: string): InfoRegelBeeld {
  const ic: UitlegIcoon | undefined = r.icoon ? UITLEG_ICONEN[r.icoon] : undefined;
  const kleur = r.kleur ?? ic?.kleur;
  return { id: r.id, vorm: r.vorm, titel, tekst, ...(ic ? { icoon: ic.naam } : {}), ...(kleur ? { kleur } : {}), ...(r.zacht ? { zacht: r.zacht } : {}), ...(pil ? { pil } : {}), ...(r.plusje ? { plusje: true } : {}) };
}

/** Het venster van een pagina, vertaald met `t`. */
export function infoBeeld(v: InfoVensterNaam, t: (sleutel: string) => string): InfoBeeld {
  const d = def(v);
  return {
    titel: t(`info.${v}.titel`),
    ...(d.intro ? { intro: t(`info.${v}.intro`) } : {}),
    groepen: d.groepen.map((g) => ({
      ...(g.kop ? { kop: t(`info.${v}.kop.${g.kop}`) } : {}),
      ...(g.noot ? { noot: t(`info.${v}.noot.${g.kop}`) } : {}),
      regels: g.regels.map((r) => regelBeeld(r, t(`info.${v}.${r.id}.titel`), t(`info.${v}.${r.id}.tekst`), r.pil ? t(`info.${v}.${r.id}.pil`) : undefined)),
    })),
    ...(d.voet ? { voet: t(`info.${v}.voet`) } : {}),
  };
}

/** De icoontjes van een weekmenukaart (WEEK-264) in hetzelfde venster; de knop Gekookt is een pilvorm. */
export function weekmenuInfoBeeld(t: (sleutel: string) => string): InfoBeeld {
  return {
    titel: t('planning.iconen.titel'),
    intro: t('planning.iconen.intro'),
    groepen: [
      {
        regels: WEEKMENU_ICONEN.map((i) => {
          const titel = t(icoonTitelSleutel(i));
          const vorm: InfoVorm = i.vorm === 'knop' ? 'pil' : i.vorm;
          // De knop Gekookt: een pilvorm met enkel het rondje (de titel ernaast zegt al Gekookt; met tekst past ze niet).
          return { id: i.sleutel, icoon: i.icoon, vorm, titel, tekst: t(icoonUitlegSleutel(i)) };
        }),
      },
    ],
  };
}
