// WEEK-395: drie hoofdkleuren voor de hele app: petrol, oranje en een wit-groene achtergrond.
// Petrol = wat je aanklikt en wat in orde of in huis is; oranje = wat aandacht vraagt en het accent.
// Elke pagina haalt haar kleuren hier; thema395.test.ts laat geen losse kleurcodes meer toe.
// Pure constanten, zonder React Native, zodat ze testbaar zijn.
export const PALET = {
  // ── De drie hoofdkleuren, met hun tinten ──
  petrol: '#16736F',
  /** Zachte vlakjes en het actieve tabblad. */
  petrolZacht: '#D8F0EE',
  /** Tekst op een zacht petrol vlak. */
  petrolDonker: '#0F524F',
  oranje: '#DB6A35',
  oranjeZacht: '#FCE6DA',
  /** Oranje als kleine tekst, op wit en op zacht oranje. */
  oranjeTekst: '#9A3F05',
  /** Achtergrond van elke pagina. */
  papier: '#F5F9F8',

  // ── Neutraal ──
  wit: '#FFFFFF',
  inkt: '#17201A',
  grijs: '#5E6B63',
  grijsLicht: '#7F8B84',
  rand: '#E4E8E1',
  randDonker: '#C9CFC7',
  /** Neutraal vlak op wit: schakelaars, balken, uitlegvakjes. */
  mist: '#EBF1EF',

  // ── Signaalkleuren: die betekenen iets en horen niet bij het thema ──
  fout: '#C62828',
  foutZacht: '#FBE4E1',
  foutRand: '#F1C4C4',
  foutDonker: '#7F1D16',
  vegetarisch: '#4CAF50',
  vis: '#1E88E5',
  vlees: '#E53935',
  ster: '#F5A623',
  sterTekst: '#8A5A00',
  sterZacht: '#FFF7E6',
  sterRand: '#F2D49B',
} as const;

/** De kleur van een gerecht volgens zijn soort (signaalkleur). */
export const SOORT_KLEUR = { vegetarisch: PALET.vegetarisch, vis: PALET.vis, vlees: PALET.vlees } as const;
