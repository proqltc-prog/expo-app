// WEEK-384: in de uitleg achter (i) staat bij een knop hetzelfde icoon als in de app, zodat je de link meteen legt.
// Pure gegevens: het scherm tekent elk icoon met Ionicons in de kleur hieronder (zonder kleur: de kleur van de pagina).
import { KLEUREN } from '@/lib/voorraadBeeld';
import { IN_HUIS_ICOON, SHEET_ICOON } from '@/lib/frigoSheets';
import { BOODSCHAPPEN_ICOON, WINKEL_ICOON } from '@/lib/lijstIcoon';

export type UitlegIcoon = {
  /** Ionicons-naam, dezelfde als op het scherm. */
  naam: string;
  /** Vaste kleur zoals in de app; zonder: de kleur van de pagina. */
  kleur?: string;
};

const HUIS = '#C98A2E'; // het huisje van eigen gerechten (Zelf kiezen, Onze gerechten); WEEK-393: amber = ACCENT in src/ui/kleuren.ts
const GOUD = '#f5a623'; // de sterren
const SCAN_GROEN = '#16736F'; // de scanner naast een lijstregel en de scanpagina

/** Elk icoon dat in een uitleg mag staan. De namen volgen de knoppen in de app (zie de pagina's in app/). */
export const UITLEG_ICONEN = {
  info: { naam: 'information-circle-outline' },
  // De tabbladen onderaan (app/_layout.tsx).
  menu: { naam: 'restaurant-outline' },
  inHuisTab: { naam: IN_HUIS_ICOON },
  zoek: { naam: 'search' },
  camera: { naam: 'camera-outline' }, // Boodschappen: een product scannen
  scan: { naam: 'scan-outline' }, // In huis: een product scannen
  kasticket: { naam: 'receipt-outline' },
  potlood: { naam: 'create-outline' },
  kalender: { naam: 'calendar-outline' },
  perGerecht: { naam: 'restaurant-outline' },
  perCategorie: { naam: 'grid-outline' },
  weekplanner: { naam: SHEET_ICOON.planner },
  andere: { naam: SHEET_ICOON.los },
  boodschappen: { naam: BOODSCHAPPEN_ICOON },
  winkels: { naam: WINKEL_ICOON },
  inHuis: { naam: 'home-outline', kleur: KLEUREN.inHuisDonker },
  nodig: { naam: 'restaurant-outline', kleur: KLEUREN.inHuisDonker }, // vakje "nodig deze week" in In huis
  bijna: { naam: 'time-outline', kleur: KLEUREN.bijnaDonker }, // vakje "bijna vervallen" in In huis
  sluit: { naam: 'close' },
  weegschaal: { naam: 'scale-outline' },
  overslaan: { naam: 'trash-outline' },
  historiek: { naam: 'time-outline' },
  huisje: { naam: 'home', kleur: HUIS },
  ster: { naam: 'star', kleur: GOUD },
  boekje: { naam: 'book-outline' },
  link: { naam: 'link' },
  foto: { naam: 'camera' },
  opnieuw: { naam: 'cloud-download-outline' },
  volgende: { naam: 'chevron-forward' },
  klaar: { naam: 'checkmark' },
  inHuisVink: { naam: 'checkmark-circle' },
  wekker: { naam: 'timer-outline' },
  intypen: { naam: 'keypad-outline', kleur: SCAN_GROEN },
  vergelijken: { naam: 'git-compare-outline', kleur: SCAN_GROEN },
  delen: { naam: 'share-social-outline', kleur: SCAN_GROEN },
  gezin: { naam: 'people-outline' },
} as const satisfies Record<string, UitlegIcoon>;

export type UitlegIcoonNaam = keyof typeof UITLEG_ICONEN;

export function isUitlegIcoon(naam: string): naam is UitlegIcoonNaam {
  return Object.prototype.hasOwnProperty.call(UITLEG_ICONEN, naam);
}
