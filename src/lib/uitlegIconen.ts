// WEEK-384: in de uitleg achter (i) staat bij een knop hetzelfde icoon als in de app, zodat je de link meteen legt.
// In de vertaling schrijf je [[naam]] waar het icoon moet komen, bv. "Tik op het vergrootglas [[zoek]] en typ".
// Pure logica: het scherm tekent elk icoon met Ionicons in de kleur hieronder (zonder kleur: de kleur van de pagina).
import { vetteDelen } from '@/lib/opmaak';
import { KLEUREN } from '@/lib/voorraadBeeld';
import { IN_HUIS_ICOON, SHEET_ICOON } from '@/lib/frigoSheets';
import { BOODSCHAPPEN_ICOON, WINKEL_ICOON } from '@/lib/lijstIcoon';

export type UitlegIcoon = {
  /** Ionicons-naam, dezelfde als op het scherm. */
  naam: string;
  /** Vaste kleur zoals in de app; zonder: de kleur van de pagina. */
  kleur?: string;
};

const HUIS = '#B4472B'; // het huisje van eigen gerechten (Zelf kiezen, Onze gerechten)
const GOUD = '#f5a623'; // de sterren
const SCAN_GROEN = '#2e7d4f'; // de scanner naast een lijstregel en de scanpagina

/** Elk icoon dat in een uitleg mag staan. De namen volgen de knoppen in de app (zie de pagina's in app/). */
export const UITLEG_ICONEN = {
  info: { naam: 'information-circle-outline' },
  // De tabbladen onderaan (app/_layout.tsx).
  menu: { naam: 'restaurant-outline' },
  inHuisTab: { naam: IN_HUIS_ICOON },
  zoek: { naam: 'search' },
  camera: { naam: 'camera-outline' }, // Boodschappen: een product scannen
  scan: { naam: 'scan-outline' }, // In huis: een product scannen
  barcode: { naam: 'barcode-outline', kleur: SCAN_GROEN }, // naast een lijstregel
  kasticket: { naam: 'receipt-outline' },
  potlood: { naam: 'create-outline' },
  kalender: { naam: 'calendar-outline' },
  perGerecht: { naam: 'restaurant-outline' },
  perCategorie: { naam: 'grid-outline' },
  openklappen: { naam: 'chevron-down' },
  weekplanner: { naam: SHEET_ICOON.planner },
  andere: { naam: SHEET_ICOON.los },
  boodschappen: { naam: BOODSCHAPPEN_ICOON },
  winkels: { naam: WINKEL_ICOON },
  kaart: { naam: 'map-outline' },
  afvinken: { naam: 'square-outline', kleur: KLEUREN.kopen },
  afgevinkt: { naam: 'checkbox', kleur: KLEUREN.inHuis },
  inHuis: { naam: 'home-outline', kleur: KLEUREN.inHuisDonker },
  nodig: { naam: 'restaurant-outline', kleur: KLEUREN.inHuisDonker }, // vakje "nodig deze week" in In huis
  bijna: { naam: 'time-outline', kleur: KLEUREN.bijnaDonker }, // vakje "bijna vervallen" in In huis
  weg: { naam: 'close-circle-outline' },
  huisje: { naam: 'home', kleur: HUIS },
  ster: { naam: 'star', kleur: GOUD },
  boekje: { naam: 'book-outline' },
  toevoegen: { naam: 'add-circle-outline' },
  link: { naam: 'link' },
  foto: { naam: 'camera' },
  galerij: { naam: 'images-outline' },
  opnieuw: { naam: 'cloud-download-outline' },
  vorige: { naam: 'chevron-back' },
  volgende: { naam: 'chevron-forward' },
  klaar: { naam: 'checkmark' },
  inHuisVink: { naam: 'checkmark-circle' },
  wekker: { naam: 'timer-outline' },
  wekkerAf: { naam: 'alarm-outline' },
  intypen: { naam: 'keypad-outline', kleur: SCAN_GROEN },
  vergelijken: { naam: 'git-compare-outline', kleur: SCAN_GROEN },
  delen: { naam: 'share-social-outline', kleur: SCAN_GROEN },
  bevestigen: { naam: 'checkmark-circle-outline' },
  anderGerecht: { naam: 'refresh-outline' },
  gezin: { naam: 'people-outline' },
  locatie: { naam: 'location-outline' },
  taal: { naam: 'language-outline' },
} as const satisfies Record<string, UitlegIcoon>;

export type UitlegIcoonNaam = keyof typeof UITLEG_ICONEN;

export type UitlegDeel = { tekst: string; vet: boolean } | { icoon: UitlegIcoonNaam; vet: boolean };

const TEKEN = /\[\[([A-Za-z]+)\]\]/g;

export function isUitlegIcoon(naam: string): naam is UitlegIcoonNaam {
  return Object.prototype.hasOwnProperty.call(UITLEG_ICONEN, naam);
}

/** Alle [[namen]] in een tekst, in volgorde (ook onbekende, zodat een test ze kan vinden). */
export function iconenIn(tekst: string): string[] {
  return [...tekst.matchAll(TEKEN)].map((m) => m[1]);
}

/**
 * Splitst een alinea in tekst (gewoon of **vet**) en iconen. Een onbekend [[teken]] valt weg, zodat de gebruiker
 * nooit haakjes ziet (de tests bewaken dat alle tekens bekend zijn). Lege tekstdelen vallen weg.
 */
export function uitlegDelen(alinea: string): UitlegDeel[] {
  const uit: UitlegDeel[] = [];
  for (const d of vetteDelen(alinea)) {
    let vorige = 0;
    for (const m of d.tekst.matchAll(TEKEN)) {
      const begin = m.index ?? 0;
      if (begin > vorige) uit.push({ tekst: d.tekst.slice(vorige, begin), vet: d.vet });
      if (isUitlegIcoon(m[1])) uit.push({ icoon: m[1], vet: d.vet });
      vorige = begin + m[0].length;
    }
    if (vorige < d.tekst.length) uit.push({ tekst: d.tekst.slice(vorige), vet: d.vet });
  }
  return uit.filter((d) => !('tekst' in d) || d.tekst.length > 0);
}

/** Tekst zonder iconen, bv. voor een schermlezer of een test: [[teken]] valt weg, dubbele spaties worden één. */
export function zonderIconen(tekst: string): string {
  return tekst.replace(TEKEN, '').replace(/ {2,}/g, ' ').replace(/ ([.,;:!?)])/g, '$1');
}
