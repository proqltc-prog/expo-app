// Sterren na Gekookt (WEEK-316): een beoordeling van 1 tot 5 sterren per gerecht van de app. Enkel sterren, geen redenen.
// Pure logica: de opslag en het versturen naar de databank staan in src/opslag/beoordelingen.ts.
// De automatische planner gebruikt de sterren niet.

/**
 * Een beoordeling van een gerecht van de app.
 * WEEK-387: één score per gezin. Ze wordt gedeeld in de gezinsruimte (soort "beoordeling", id `db-<receptId>`);
 * de laatste wijziging geldt voor iedereen. `door` = wie ze gaf (gebruikers-id); enkel die stuurt ze naar de tabel
 * recept_beoordelingen, zodat een gezin één stem telt. Wat al verstuurd is, staat apart op het toestel (verstuurdSleutel).
 */
export type Beoordeling = { id: string; receptId: number; sterren: number; op: string; door?: string };

/** Het id van een gerecht van de app (`db-123` → 123); undefined voor eigen gerechten van het gezin. */
export function dbReceptId(id: string | undefined): number | undefined {
  const m = /^db-(\d+)$/.exec(id ?? '');
  return m ? Number(m[1]) : undefined;
}

/** WEEK-387: het id van een beoordeling in de gezinsruimte: hetzelfde als het id van het gerecht. */
export const beoordelingId = (receptId: number) => `db-${receptId}`;

const tijd = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? -Infinity : t;
};

/** Leest één beoordeling (ook een rij uit de gezinsruimte); null als ze onbruikbaar is. */
export function leesBeoordeling(r: unknown): Beoordeling | null {
  const b = r as Partial<Beoordeling> | null;
  if (!b || !Number.isInteger(b.receptId) || !Number.isInteger(b.sterren) || b.sterren! < 1 || b.sterren! > 5) return null;
  return {
    id: beoordelingId(b.receptId!),
    receptId: b.receptId!,
    sterren: b.sterren!,
    op: typeof b.op === 'string' ? b.op : '',
    ...(typeof b.door === 'string' && b.door ? { door: b.door } : {}),
  };
}

/** Leest de opgeslagen beoordelingen; onbruikbare rijen vallen weg, per gerecht blijft de nieuwste. */
export function normaliseerBeoordelingen(ruw: unknown): Beoordeling[] {
  if (!Array.isArray(ruw)) return [];
  const per = new Map<number, Beoordeling>();
  for (const r of ruw) {
    const b = leesBeoordeling(r);
    if (!b) continue;
    const was = per.get(b.receptId);
    if (!was || tijd(b.op) >= tijd(was.op)) per.set(b.receptId, b);
  }
  return [...per.values()];
}

/** Zet de sterren van een gerecht (1 tot 5), voor het hele gezin; `door` = wie ze geeft. */
export function zetSterren(lijst: readonly Beoordeling[], receptId: number, sterren: number, nu: string, door?: string): Beoordeling[] {
  const s = Math.min(5, Math.max(1, Math.round(sterren)));
  return [...lijst.filter((b) => b.receptId !== receptId), { id: beoordelingId(receptId), receptId, sterren: s, op: nu, ...(door ? { door } : {}) }];
}

/** WEEK-387: oude beoordelingen (van vóór het delen) zijn van wie dit toestel gebruikt. */
export function metDoor(lijst: readonly Beoordeling[], mijnId: string | undefined): Beoordeling[] {
  if (!mijnId) return [...lijst];
  return lijst.map((b) => (b.door ? b : { ...b, door: mijnId }));
}

/** Herkent één versie van een beoordeling (gerecht + tijdstip). */
export const verstuurdSleutel = (b: Pick<Beoordeling, 'receptId' | 'op'>) => `${b.receptId}|${b.op}`;

/**
 * De beoordelingen die dit toestel nog naar de databank moet sturen: enkel de eigen (of van vóór het delen),
 * en enkel de versies die nog niet verstuurd zijn. Zo telt een score van een ander gezinslid niet dubbel.
 */
export function teVersturen(lijst: readonly Beoordeling[], verstuurd: readonly string[], mijnId: string | undefined): Beoordeling[] {
  const klaar = new Set(verstuurd);
  return lijst.filter((b) => (!b.door || b.door === mijnId) && !klaar.has(verstuurdSleutel(b)));
}

/** Onthoudt wat verstuurd is (de laatste 500 versies volstaan). */
export function markeerVerstuurd(verstuurd: readonly string[], weg: readonly Beoordeling[]): string[] {
  const alles = [...verstuurd.filter((k) => !weg.some((b) => verstuurdSleutel(b) === k)), ...weg.map(verstuurdSleutel)];
  return alles.slice(-500);
}

/** Leest de lijst van verstuurde versies. */
export function normaliseerVerstuurd(ruw: unknown): string[] {
  return Array.isArray(ruw) ? ruw.filter((k): k is string => typeof k === 'string') : [];
}

/** WEEK-387: de sterren van een gerecht op een kaart van het weekmenu (undefined = nog niet beoordeeld of eigen gerecht). */
export function sterrenOpKaart(id: string | undefined, beoordelingen: readonly Beoordeling[]): number | undefined {
  const receptId = dbReceptId(id);
  if (receptId === undefined) return undefined;
  return beoordelingen.find((b) => b.receptId === receptId)?.sterren;
}

/**
 * Vragen tot er een score is (afspraak eigenaar): wie op "Later" tikt, krijgt de vraag bij een volgende keer
 * koken opnieuw; wie het gerecht al beoordeelde, niet meer.
 */
export function moetVragen(beoordelingen: readonly Beoordeling[], receptId: number): boolean {
  return !beoordelingen.some((b) => b.receptId === receptId);
}

/** De rij voor de tabel recept_beoordelingen. */
export function naarRij(b: Beoordeling): { recept_id: number; sterren: number; bijgewerkt_op: string } {
  return { recept_id: b.receptId, sterren: b.sterren, bijgewerkt_op: b.op };
}

/**
 * WEEK-333: voor welk gerecht moet de sterrenvraag open na een tik op Gekookt (weekmenu én bereiding)?
 * Enkel als de dag nu gekookt is (niet bij terugzetten), voor gerechten van de app en zolang er geen score is.
 */
export function sterrenNaKoken(
  dag: { gedaan?: boolean; recept: { id?: string } } | undefined,
  beoordelingen: readonly Beoordeling[],
): number | undefined {
  if (!dag?.gedaan) return undefined;
  const receptId = dbReceptId(dag.recept.id);
  return receptId !== undefined && moetVragen(beoordelingen, receptId) ? receptId : undefined;
}

/**
 * WEEK-376: een gekookt gerecht van de app zonder score kan later nog beoordeeld worden (knop in het weekmenu).
 * Zelfde regel als na Gekookt: wie de vraag met "Later" sloot, kan het nadien alsnog doen.
 */
export const nogTeBeoordelen = sterrenNaKoken;

/**
 * WEEK-376: moet de sterrenvraag open na de laatste stap van de bereiding van een gerecht dat al gekookt is?
 * Enkel voor gerechten van de app zonder score; anders blijft het gewone einde ("al gekookt").
 */
export function sterrenNaBereiding(
  einde: 'koken' | 'alGekookt' | 'nietBevestigd',
  id: string | undefined,
  beoordelingen: readonly Beoordeling[],
): number | undefined {
  if (einde !== 'alGekookt') return undefined;
  const receptId = dbReceptId(id);
  return receptId !== undefined && moetVragen(beoordelingen, receptId) ? receptId : undefined;
}
