// WEEK-384: bij het eerste bezoek aan een pagina wijst een handje naar de uitleg (i).
// Afspraak eigenaar (keuze A): het handje herhaalt zacht tot je op (i) tikt of de pagina verlaat; daarna nooit meer
// op die pagina, ook niet na een update. Pure logica: de opslag en de animatie zitten in src/opslag en src/ui.

/** De pagina's met een uitleg-icoon. De naam is ook wat op het toestel onthouden wordt: nooit hernoemen. */
export const UITLEG_PAGINAS = ['weekmenu', 'lijst', 'frigo', 'kies', 'gerechten', 'eigenRecept', 'bereiding', 'scan', 'gezin'] as const;
export type UitlegPagina = (typeof UITLEG_PAGINAS)[number];

/** Leest de lijst met pagina's waar het handje al getoond werd. Alles wat geen geldige lijst is, telt als leeg. */
export function leesGezien(ruw: string | null | undefined): UitlegPagina[] {
  if (!ruw) return [];
  try {
    const waarde: unknown = JSON.parse(ruw);
    if (!Array.isArray(waarde)) return [];
    const geldig = waarde.filter((p): p is UitlegPagina => typeof p === 'string' && (UITLEG_PAGINAS as readonly string[]).includes(p));
    return [...new Set(geldig)];
  } catch {
    return [];
  }
}

/** De lijst met deze pagina erbij (zonder dubbels, in een vaste volgorde). */
export function metGezien(gezien: readonly UitlegPagina[], pagina: UitlegPagina): UitlegPagina[] {
  const set = new Set<UitlegPagina>([...gezien, pagina]);
  return UITLEG_PAGINAS.filter((p) => set.has(p));
}

/**
 * Toestand van het handje op één pagina:
 * - laden: nog niet gelezen of het al gezien is (dan nooit tonen: liever niets dan een flits);
 * - wacht: nog niet gezien, maar de pagina is niet zichtbaar of het (i)-icoon is er (nog) niet;
 * - toont: het handje beweegt;
 * - klaar: gezien; komt nooit meer terug.
 */
export type HandjeToestand = 'laden' | 'wacht' | 'toont' | 'klaar';

export type HandjeGebeurtenis =
  | { soort: 'geladen'; gezien: boolean; zichtbaar: boolean }
  | { soort: 'zichtbaar'; zichtbaar: boolean }
  | { soort: 'tik' }
  | { soort: 'weg' };

export type HandjeStap = { toestand: HandjeToestand; bewaar: boolean };

/**
 * De volgende toestand. `bewaar` zegt of "gezien" nu op het toestel moet worden onthouden: enkel wanneer het handje
 * echt getoond werd en de gebruiker op (i) tikt, de pagina verlaat of de pagina verdwijnt. Wie nooit het handje zag
 * (bv. de pagina was nooit zichtbaar), krijgt het de volgende keer nog.
 */
export function handjeStap(toestand: HandjeToestand, g: HandjeGebeurtenis): HandjeStap {
  const blijf = { toestand, bewaar: false };
  switch (g.soort) {
    case 'geladen':
      if (toestand !== 'laden') return blijf;
      if (g.gezien) return { toestand: 'klaar', bewaar: false };
      return { toestand: g.zichtbaar ? 'toont' : 'wacht', bewaar: false };
    case 'zichtbaar':
      if (toestand === 'wacht' && g.zichtbaar) return { toestand: 'toont', bewaar: false };
      if (toestand === 'toont' && !g.zichtbaar) return { toestand: 'klaar', bewaar: true };
      return blijf;
    case 'tik':
      // Op (i) tikken zonder dat het handje er was (bv. nog aan het laden) telt ook: de gebruiker vond de uitleg zelf.
      if (toestand === 'klaar') return blijf;
      return { toestand: 'klaar', bewaar: true };
    case 'weg':
      if (toestand === 'toont') return { toestand: 'klaar', bewaar: true };
      return blijf;
  }
}
