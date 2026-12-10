// WEEK-394: kleurthema "Trend 2027" (gekozen in Figma, voorstel D).
// Hoofdkleur blauwgroen naar Pantone 2027 Aqua Splash, iets dieper zodat witte tekst leesbaar blijft;
// Boodschappen persimmon en In huis koel blauw uit het Pinterest-palet 2026; Onze gerechten blijft amber.
// Elk tabblad heeft zo een eigen kleur. Pure constanten, zonder React Native, zodat ze testbaar zijn.

/** Hoofdkleur van de app en van het Weekmenu (was petrol #16736F en groen #16736F). */
export const HOOFD = '#16736F';
/** Zachte tint van de hoofdkleur: vlakjes, kopbalk van het Weekmenu. */
export const HOOFD_ZACHT = '#D8F0EE';

/** Boodschappen: persimmon (was #DB6A35). */
export const BOODSCHAPPEN = '#DB6A35';
export const BOODSCHAPPEN_ZACHT = '#FCE6DA';

/** In huis: koel blauw (had vroeger dezelfde kleur als het Weekmenu). */
export const IN_HUIS = '#3468B5';
export const IN_HUIS_ZACHT = '#E0EAF8';

/** Onze gerechten: de amber van WEEK-393 (zie src/ui/kleuren.ts). */
export const GERECHTEN_ZACHT = '#FAEDD7';

/** Achtergrond van de pagina's (was #F5F9F8). */
export const PAPIER = '#F5F9F8';

/** Kopbalk en actief tabblad per tab. */
export const TAB_KLEUREN = {
  index: { kleur: HOOFD, zacht: HOOFD_ZACHT },
  lijst: { kleur: BOODSCHAPPEN, zacht: BOODSCHAPPEN_ZACHT },
  frigo: { kleur: IN_HUIS, zacht: IN_HUIS_ZACHT },
  'mijn-recepten': { kleur: '#8C5E1C', zacht: GERECHTEN_ZACHT }, // ACCENT_TEKST: leesbaar als kleine tekst
} as const;
