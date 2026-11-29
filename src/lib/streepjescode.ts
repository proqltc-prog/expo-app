// WEEK-352: streepjescodes (EAN/UPC) intypen en controleren, en "Scannen na elkaar". Pure logica.

export type CodeFout = 'leeg' | 'cijfers' | 'lengte' | 'controle';
export type CodeControle = { ok: true; code: string } | { ok: false; reden: CodeFout; lengte: number };

/** Spaties, streepjes en punten tussen de cijfers tellen niet mee ("5 410000 123456" = "5410000123456"). */
export function schoneCode(tekst: string): string {
  return tekst.replace(/[\s\-.]/g, '');
}

/** Het controlecijfer van een GTIN (EAN-8, UPC-A, EAN-13, GTIN-14): gewichten 3 en 1 van rechts. */
function controleCijfer(zonderControle: string): number {
  let som = 0;
  for (let i = 0; i < zonderControle.length; i++) {
    const cijfer = Number(zonderControle[zonderControle.length - 1 - i]);
    som += i % 2 === 0 ? cijfer * 3 : cijfer;
  }
  return (10 - (som % 10)) % 10;
}

function klopt(code: string): boolean {
  return controleCijfer(code.slice(0, -1)) === Number(code[code.length - 1]);
}

/** UPC-E (8 cijfers, begint met 0 of 1) uitgeschreven als UPC-A (12 cijfers). */
export function upcENaarUpcA(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [s, a, b, c, d, e, f, x] = code.split('');
  let midden: string;
  if (f === '0' || f === '1' || f === '2') midden = `${a}${b}${f}0000${c}${d}${e}`;
  else if (f === '3') midden = `${a}${b}${c}00000${d}${e}`;
  else if (f === '4') midden = `${a}${b}${c}${d}00000${e}`;
  else midden = `${a}${b}${c}${d}${e}0000${f}`;
  return `${s}${midden}${x}`;
}

/**
 * Controleert een ingetypte of gescande code. Geldig: EAN-8, UPC-E, UPC-A (12), EAN-13 en GTIN-14 met een juist
 * controlecijfer. Een UPC-E wordt uitgeschreven tot UPC-A, zodat Open Food Facts het product vindt.
 */
export function controleerCode(tekst: string): CodeControle {
  const code = schoneCode(tekst);
  if (!code) return { ok: false, reden: 'leeg', lengte: 0 };
  if (!/^\d+$/.test(code)) return { ok: false, reden: 'cijfers', lengte: code.length };
  if (![8, 12, 13, 14].includes(code.length)) return { ok: false, reden: 'lengte', lengte: code.length };
  if (klopt(code)) return { ok: true, code };
  if (code.length === 8) {
    const upcA = upcENaarUpcA(code);
    if (upcA && klopt(upcA)) return { ok: true, code: upcA };
  }
  return { ok: false, reden: 'controle', lengte: code.length };
}

// ---------------------------------------------------------------- Scannen na elkaar

/** Hoe lang dezelfde code genegeerd wordt nadat de camera ze zag (de camera ziet dezelfde verpakking vele keren). */
export const HERHAAL_VENSTER_MS = 3000;

export type LaatsteScan = { code: string; op: number } | null;

/**
 * Telt deze code als een nieuwe scan? Niet als dezelfde code minder dan HERHAAL_VENSTER_MS geleden ook gezien werd.
 * Wie twee dezelfde potjes wil toevoegen, haalt het eerste even weg en scant het tweede na een paar tellen.
 */
export function teltAlsNieuw(vorige: LaatsteScan, code: string, nu: number, venster = HERHAAL_VENSTER_MS): boolean {
  return !vorige || vorige.code !== code || nu - vorige.op >= venster;
}

/** Wat het scherm bijhoudt in de modus "Scannen na elkaar": wat er toegevoegd is, de laatste melding. */
export type NaElkaar = {
  toegevoegd: { code: string; naam: string }[];
  melding: { soort: 'toegevoegd'; naam: string } | { soort: 'niet-gevonden'; code: string } | { soort: 'fout' } | null;
};

export const NA_ELKAAR_START: NaElkaar = { toegevoegd: [], melding: null };

export function naToevoegen(s: NaElkaar, code: string, naam: string): NaElkaar {
  return { toegevoegd: [...s.toegevoegd, { code, naam }], melding: { soort: 'toegevoegd', naam } };
}

export function naNietGevonden(s: NaElkaar, code: string): NaElkaar {
  return { ...s, melding: { soort: 'niet-gevonden', code } };
}

export function naFout(s: NaElkaar): NaElkaar {
  return { ...s, melding: { soort: 'fout' } };
}

/** Kan "Scannen na elkaar" hier? Enkel als het product naar In huis mag: niet vanaf de boodschappenlijst of bij details van één product. */
export function naElkaarMogelijk(van: string | undefined, item: string | undefined): boolean {
  return van !== 'lijst' && !item;
}
