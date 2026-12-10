import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  afdelingStijl,
  alInHuis,
  alInHuisVoorRegel,
  inHuisPerGerecht,
  wisselOverzichtFilter,
  pastBijOverzicht,
  geldigOverzichtFilter,
  binnenWaarschuwing,
  GERECHT_STIJL,
  inHuisOverzicht,
  inHuisStatus,
  KLEUREN,
  korteDag,
  nodigLabel,
  sectieVoortgang,
  toonKleur,
  voortgang,
} from './voorraadBeeld';
import { AFDELINGEN } from '@/data/ingredienten';
import { trekFrigoAf, type FrigoItem } from './frigo';
import { itemsUitPlan } from './lijst';
import type { PlanDag } from './planner/types';

// Woensdag 2 december 2026, 10 uur (lokale tijd).
const NU = new Date(2026, 11, 2, 10);

const f = (x: Partial<FrigoItem> & { naam: string }): FrigoItem => ({
  id: x.id ?? `f-${x.naam}-${Math.random()}`,
  afdeling: 'overig',
  toegevoegdOp: '2026-12-01T10:00:00Z',
  bron: 'planner',
  ...x,
});

const dag = (d: PlanDag['dag'], datum: string | undefined, ingredienten: { naam: string; code?: string; hoeveelheid?: number; eenheid?: string }[]): PlanDag =>
  ({ dag: d, ...(datum ? { datum } : {}), bevestigd: true, recept: { id: `db-${d}`, naam: `Gerecht ${d}`, soort: 'vegetarisch', minuten: 20, stijlen: [], ingredienten } }) as PlanDag;

describe('WEEK-378: kleurtaal en categoriestijl', () => {
  test('elke afdeling heeft een eigen icoon en kleur; overig voor onbekend', () => {
    const iconen = new Set(AFDELINGEN.map((a) => afdelingStijl(a).icoon));
    assert.equal(iconen.size, AFDELINGEN.length, 'geen twee afdelingen met hetzelfde icoon');
    for (const a of AFDELINGEN) assert.notEqual(afdelingStijl(a).icoon, afdelingStijl('overig').icoon);
    assert.deepEqual(afdelingStijl(undefined), afdelingStijl('overig'));
    assert.deepEqual(afdelingStijl('bestaat-niet'), afdelingStijl('overig'));
    assert.deepEqual(afdelingStijl('__proto__'), afdelingStijl('overig'), 'geen rare objectsleutels');
  });
  test('oranje = kopen, groen = in huis; een gerecht op de lijst is oranje', () => {
    assert.equal(GERECHT_STIJL.kleur, KLEUREN.inHuis); // WEEK-395: petrol
    assert.notEqual(KLEUREN.kopen, KLEUREN.inHuis);
    assert.equal(toonKleur('nodig').kleur, KLEUREN.inHuis);
    assert.equal(toonKleur('bijna').kleur, KLEUREN.bijna);
    assert.equal(toonKleur('vervallen').kleur, KLEUREN.vervallen);
    assert.equal(toonKleur('vandaag').kleur, KLEUREN.vervallen);
    assert.equal(toonKleur('gewoon').kleur, KLEUREN.neutraal);
  });
});

describe('WEEK-378: voortgang', () => {
  test('12 van 43 gekocht', () => {
    const v = voortgang(31, 43);
    assert.equal(v.gekocht, 12);
    assert.equal(v.totaal, 43);
    assert.ok(Math.abs(v.fractie - 12 / 43) < 1e-9);
    assert.equal(v.klaar, false);
  });
  test('alles gekocht = klaar; lege lijst = 0 % en niet klaar', () => {
    assert.deepEqual(voortgang(0, 5), { gekocht: 5, totaal: 5, fractie: 1, klaar: true });
    assert.deepEqual(voortgang(0, 0), { gekocht: 0, totaal: 0, fractie: 0, klaar: false });
  });
  test('rare invoer wordt begrensd (negatief, meer open dan totaal, NaN, kommagetallen)', () => {
    assert.deepEqual(voortgang(-3, 4), { gekocht: 4, totaal: 4, fractie: 1, klaar: true });
    assert.deepEqual(voortgang(9, 4), { gekocht: 0, totaal: 4, fractie: 0, klaar: false });
    assert.deepEqual(voortgang(NaN, NaN), { gekocht: 0, totaal: 0, fractie: 0, klaar: false });
    assert.deepEqual(voortgang(1.7, 3.9), { gekocht: 2, totaal: 3, fractie: 2 / 3, klaar: false });
    assert.ok(voortgang(2, Infinity).totaal === 0);
  });
  test('per groep: afgevinkte regels tellen als gekocht', () => {
    assert.deepEqual(sectieVoortgang([{ afgevinkt: true }, { afgevinkt: false }, { afgevinkt: true }]), { gekocht: 2, totaal: 3, fractie: 2 / 3, klaar: false });
    assert.equal(sectieVoortgang([]).klaar, false);
  });
});

describe('WEEK-378: al in huis bij een product op de lijst', () => {
  const regel = (x: Partial<{ naam: string; code: string; eenheid: string; afgevinkt: boolean; ids: string[] }> = {}) => ({
    naam: 'kokosmelk',
    code: 'kokosmelk',
    eenheid: 'ml',
    afgevinkt: false,
    ids: ['lijst-1'],
    ...x,
  });
  test('200 ml kokosmelk in huis → "200 ml al in huis"', () => {
    assert.deepEqual(alInHuis(regel(), [f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 200, eenheid: 'ml' })]), { soort: 'hoeveelheid', hoeveelheid: 200, eenheid: 'ml' });
  });
  test('meerdere producten worden samengeteld en omgerekend (l naar ml)', () => {
    const r = alInHuis(regel(), [
      f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 0.25, eenheid: 'l' }),
      f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 100, eenheid: 'ml' }),
    ]);
    assert.deepEqual(r, { soort: 'hoeveelheid', hoeveelheid: 350, eenheid: 'ml' });
  });
  test('niets in huis → niets tonen', () => {
    assert.equal(alInHuis(regel(), []), undefined);
    assert.equal(alInHuis(regel(), [f({ naam: 'rijst', code: 'rijst', hoeveelheid: 500, eenheid: 'g' })]), undefined);
  });
  test('afgevinkte regel → niets (je hebt het net gekocht)', () => {
    assert.equal(alInHuis(regel({ afgevinkt: true }), [f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 200, eenheid: 'ml' })]), undefined);
  });
  test('wat uit precies deze lijstregel gekocht werd, telt niet (geen "al in huis" door je eigen vinkje)', () => {
    assert.equal(alInHuis(regel(), [f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 400, eenheid: 'ml', lijstId: 'lijst-1' })]), undefined);
    assert.deepEqual(
      alInHuis(regel(), [
        f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 400, eenheid: 'ml', lijstId: 'lijst-1' }),
        f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 100, eenheid: 'ml', lijstId: 'ander' }),
      ]),
      { soort: 'hoeveelheid', hoeveelheid: 100, eenheid: 'ml' },
    );
  });
  test('zonder hoeveelheid in huis → enkel "ook in huis"', () => {
    assert.deepEqual(alInHuis(regel(), [f({ naam: 'kokosmelk', code: 'kokosmelk' })]), { soort: 'iets' });
  });
  test('hoeveelheid 0 of negatief in huis telt als "iets", nooit als een negatief getal', () => {
    assert.deepEqual(alInHuis(regel(), [f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 0, eenheid: 'ml' })]), { soort: 'iets' });
    assert.deepEqual(alInHuis(regel(), [f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: -50, eenheid: 'ml' })]), { soort: 'iets' });
  });
  test('stuks: naar beneden afgerond, minder dan 1 stuk → "ook in huis"', () => {
    const ui = (h: number) => f({ naam: 'ui', code: 'ui', hoeveelheid: h, eenheid: 'stuk' });
    assert.deepEqual(alInHuis(regel({ naam: 'ui', code: 'ui', eenheid: 'stuk' }), [ui(2.7)]), { soort: 'hoeveelheid', hoeveelheid: 2, eenheid: 'stuk' });
    assert.deepEqual(alInHuis(regel({ naam: 'ui', code: 'ui', eenheid: 'stuk' }), [ui(0.5)]), { soort: 'iets' });
  });
  test('eenheden die niet om te rekenen zijn (g tegenover ml): geen product van een andere soort', () => {
    assert.equal(alInHuis(regel({ naam: 'aardappel', code: 'aardappel', eenheid: 'g' }), [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 2, eenheid: 'l' })]), undefined);
  });
  test('eigen product zonder code met dezelfde naam telt (WEEK-371)', () => {
    const eigen = f({ naam: 'Oma’s kruidenmix', bron: 'los', hoeveelheid: 30, eenheid: 'g' });
    assert.deepEqual(alInHuis({ naam: 'oma’s kruidenmix', eenheid: 'g', afgevinkt: false, ids: ['x'] }, [eigen]), { soort: 'hoeveelheid', hoeveelheid: 30, eenheid: 'g' });
  });
  test('merkproduct dat geen gekend ingrediënt is, telt niet voor een ingrediënt met code', () => {
    assert.equal(alInHuis(regel(), [f({ naam: 'Alpro kokosdrank', bron: 'los', hoeveelheid: 1, eenheid: 'l' })]), undefined);
  });
});

describe('WEEK-378: status van een product in huis', () => {
  const dinsdag = dag('dinsdag', '2026-12-08', [{ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 400, eenheid: 'ml' }]);
  const donderdag = dag('donderdag', '2026-12-03', [{ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 200, eenheid: 'ml' }]);
  const melk = [f({ naam: 'kokosmelk', code: 'kokosmelk', hoeveelheid: 400, eenheid: 'ml' })];

  test('nodig voor het weekmenu → groen, met de dagen in de volgorde van het weekmenu', () => {
    const s = inHuisStatus(melk, undefined, [dinsdag, donderdag], NU);
    assert.equal(s.toon, 'nodig');
    assert.deepEqual(s.nodigVoor.map((n) => n.dag), ['dinsdag', 'donderdag']);
  });
  test('niet nodig en geen datum → gewoon (grijs)', () => {
    assert.equal(inHuisStatus([f({ naam: 'rijst', code: 'rijst', hoeveelheid: 1, eenheid: 'kg' })], undefined, [dinsdag], NU).toon, 'gewoon');
  });
  test('grenzen van de houdbaarheid: gisteren, vandaag, +3 dagen, +4 dagen', () => {
    assert.equal(inHuisStatus(melk, '2026-12-01', [], NU).toon, 'vervallen');
    assert.equal(inHuisStatus(melk, '2026-12-01', [], NU).dagenTot, -1);
    assert.equal(inHuisStatus(melk, '2026-12-02', [], NU).toon, 'vandaag');
    assert.equal(inHuisStatus(melk, '2026-12-05', [], NU).toon, 'bijna');
    assert.equal(inHuisStatus(melk, '2026-12-06', [], NU).toon, 'gewoon');
  });
  test('vervalt bijna én nodig → dringendste kleur (oranje), maar het gerecht blijft gekend', () => {
    const s = inHuisStatus(melk, '2026-12-04', [dinsdag], NU);
    assert.equal(s.toon, 'bijna');
    assert.deepEqual(s.nodigVoor.map((n) => n.dag), ['dinsdag']);
  });
  test('ongeldige of rare datum → als zonder datum (er wordt niets geschat)', () => {
    for (const d of ['31-12-2026', '2026-02-31', 'morgen', '', '2026-13-01']) {
      const s = inHuisStatus(melk, d, [], NU);
      assert.equal(s.toon, 'gewoon', d);
      assert.equal(s.houdbaarTot, undefined, d);
    }
  });
  test('net na middernacht telt de nieuwe dag (lokale tijd)', () => {
    assert.equal(inHuisStatus(melk, '2026-12-02', [], new Date(2026, 11, 2, 0, 1)).toon, 'vandaag');
    assert.equal(inHuisStatus(melk, '2026-12-02', [], new Date(2026, 11, 3, 0, 1)).toon, 'vervallen');
  });
  test('eenzelfde gerecht twee keer op dezelfde dag telt één keer; zelfde dag op een andere datum twee keer', () => {
    const s = inHuisStatus(melk, undefined, [dinsdag, dinsdag, dag('dinsdag', '2026-12-15', dinsdag.recept.ingredienten)], NU);
    assert.equal(s.nodigVoor.length, 2);
  });
  test('product dat niet meetelt voor gerechten (merk zonder ingrediënt) is nooit "nodig"', () => {
    const merk = [f({ naam: 'Nutella', bron: 'los', hoeveelheid: 1, eenheid: 'stuk' })];
    assert.equal(inHuisStatus(merk, undefined, [dag('vrijdag', undefined, [{ naam: 'Nutella', eenheid: 'stuk' }])], NU).toon, 'gewoon');
  });
  test('geen weekmenu (lege dagen) → niets nodig', () => {
    assert.deepEqual(inHuisStatus(melk, undefined, [], NU).nodigVoor, []);
  });
});

describe('WEEK-378: overzicht bovenaan In huis', () => {
  test('telt producten, nodig en bijna/vervallen apart', () => {
    const o = inHuisOverzicht([
      { toon: 'nodig', nodigVoor: [{ dag: 'dinsdag' }] },
      { toon: 'bijna', nodigVoor: [{ dag: 'woensdag' }], dagenTot: 2 },
      { toon: 'vervallen', nodigVoor: [], dagenTot: -1 },
      { toon: 'vandaag', nodigVoor: [], dagenTot: 0 },
      { toon: 'gewoon', nodigVoor: [] },
    ]);
    assert.deepEqual(o, { totaal: 5, nodig: 2, bijna: 3, vervallen: 2 });
  });
  test('leeg In huis → alles 0', () => {
    assert.deepEqual(inHuisOverzicht([]), { totaal: 0, nodig: 0, bijna: 0, vervallen: 0 });
  });
  test('waarschuwingstermijn: 0 tot 3 dagen', () => {
    assert.equal(binnenWaarschuwing(undefined), false);
    assert.equal(binnenWaarschuwing(-1), false);
    assert.equal(binnenWaarschuwing(0), true);
    assert.equal(binnenWaarschuwing(3), true);
    assert.equal(binnenWaarschuwing(4), false);
  });
});

describe('WEEK-378: korte dagnamen', () => {
  test('met datum de echte weekdag, in elke taal', () => {
    assert.match(korteDag('maandag', '2026-12-08', 'nl-BE'), /^di/i, 'de datum gaat voor op de dagcode');
    assert.match(korteDag('dinsdag', '2026-12-08', 'fr-BE'), /^mar/i);
    assert.match(korteDag('dinsdag', '2026-12-08', 'de-DE'), /^Di/);
    assert.match(korteDag('dinsdag', '2026-12-08', 'en-GB'), /^Tue/);
  });
  test('zonder (geldige) datum de weekdag van de dagcode', () => {
    assert.match(korteDag('zondag', undefined, 'nl-BE'), /^zo/i);
    assert.match(korteDag('zaterdag', 'onzin', 'nl-BE'), /^za/i);
  });
  test('geen punt achteraan ("mar." wordt "mar")', () => {
    assert.ok(!korteDag('dinsdag', '2026-12-08', 'fr-BE').endsWith('.'));
  });
  test('label: dubbels weg, hoogstens 2 dagen en dan +n', () => {
    assert.match(nodigLabel([{ dag: 'dinsdag', datum: '2026-12-08' }], 'nl-BE'), /^di$/i);
    assert.match(nodigLabel([{ dag: 'dinsdag', datum: '2026-12-08' }, { dag: 'dinsdag', datum: '2026-12-08' }], 'nl-BE'), /^di$/i);
    const drie = nodigLabel([{ dag: 'maandag' }, { dag: 'dinsdag' }, { dag: 'woensdag' }, { dag: 'donderdag' }], 'nl-BE');
    assert.match(drie, /^ma, di \+2$/i);
    assert.equal(nodigLabel([], 'nl-BE'), '');
  });
});

describe('WEEK-378: al in huis per gerecht (niets dubbel tonen)', () => {
  const aard = (h: number) => ({ naam: 'aardappel', code: 'aardappel', hoeveelheid: h, eenheid: 'g' });
  const di = dag('dinsdag', '2026-12-08', [aard(750)]);
  const vr = dag('vrijdag', '2026-12-11', [aard(600)]);
  const ids = (k: Map<string, unknown>) => [...k.keys()];

  test('500 g in huis, twee gerechten met aardappelen → enkel het eerste gerecht krijgt 500 g', () => {
    const k = inHuisPerGerecht([di, vr], 'p', [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 500, eenheid: 'g' })]);
    assert.equal(k.size, 1, `maar één gerecht: ${ids(k)}`);
    assert.deepEqual([...k.values()][0], { soort: 'hoeveelheid', hoeveelheid: 500, eenheid: 'g' });
    assert.match(ids(k)[0], /dinsdag/);
  });
  test('1000 g in huis → dinsdag 750 g, vrijdag 250 g (samen nooit meer dan in huis)', () => {
    const k = inHuisPerGerecht([di, vr], 'p', [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 1000, eenheid: 'g' })]);
    const w = [...k.entries()].map(([id, a]) => [/dinsdag/.test(id) ? 'di' : 'vr', a.soort === 'hoeveelheid' ? a.hoeveelheid : 0]);
    assert.deepEqual(w, [['di', 750], ['vr', 250]]);
  });
  test('wat net van de lijst gekocht werd, telt niet als "al in huis"', () => {
    const k = inHuisPerGerecht([di], 'p', [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 750, eenheid: 'g', lijstId: 'recept-p-dinsdag-aardappel-g' })]);
    assert.equal(k.size, 0);
  });
  test('niets in huis of geen gerechten → lege kaart', () => {
    assert.equal(inHuisPerGerecht([di, vr], 'p', []).size, 0);
    assert.equal(inHuisPerGerecht([], 'p', [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 500, eenheid: 'g' })]).size, 0);
  });
  test('in huis zonder hoeveelheid → "al iets in huis"', () => {
    const k = inHuisPerGerecht([di], 'p', [f({ naam: 'aardappel', code: 'aardappel', eenheid: 'g' })]);
    assert.deepEqual([...k.values()], [{ soort: 'iets' }]);
  });
  test('regel per categorie (dinsdag + vrijdag samengevoegd) telt de toewijzingen samen', () => {
    const k = inHuisPerGerecht([di, vr], 'p', [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 1000, eenheid: 'g' })]);
    const r = alInHuisVoorRegel({ naam: 'aardappel', code: 'aardappel', eenheid: 'g', afgevinkt: false, ids: [...k.keys()] }, k, () => true, []);
    assert.deepEqual(r, { soort: 'hoeveelheid', hoeveelheid: 1000, eenheid: 'g' });
  });
  test('regel van een gerecht zonder toewijzing → niets (ook al ligt er voor een ander gerecht iets)', () => {
    const k = inHuisPerGerecht([di, vr], 'p', [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 500, eenheid: 'g' })]);
    assert.equal(alInHuisVoorRegel({ naam: 'aardappel', code: 'aardappel', eenheid: 'g', afgevinkt: false, ids: ['recept-p-vrijdag-aardappel-g'] }, k, () => true, []), undefined);
  });
  test('zelf toegevoegd product (niet van een gerecht) → wat er in totaal in huis ligt', () => {
    const frigo = [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 500, eenheid: 'g' })];
    assert.deepEqual(
      alInHuisVoorRegel({ naam: 'aardappel', code: 'aardappel', eenheid: 'g', afgevinkt: false, ids: ['los-1'] }, new Map(), () => false, frigo),
      { soort: 'hoeveelheid', hoeveelheid: 500, eenheid: 'g' },
    );
  });
  test('afgevinkte regel → niets', () => {
    const k = inHuisPerGerecht([di], 'p', [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 500, eenheid: 'g' })]);
    assert.equal(alInHuisVoorRegel({ naam: 'aardappel', eenheid: 'g', afgevinkt: true, ids: [...k.keys()] }, k, () => true, []), undefined);
  });
  test('regressie: de lijst zelf (trekFrigoAf) en "al in huis" tellen samen op tot wat het gerecht nodig heeft', () => {
    const frigo = [f({ naam: 'aardappel', code: 'aardappel', hoeveelheid: 1000, eenheid: 'g' })];
    const lijst = trekFrigoAf(itemsUitPlan([di, vr], 'p'), frigo);
    const k = inHuisPerGerecht([di, vr], 'p', frigo);
    for (const [orig, nodig] of [['dinsdag', 750], ['vrijdag', 600]] as const) {
      const item = lijst.find((i) => i.id.includes(orig));
      const te = item?.hoeveelheid ?? 0;
      const id = itemsUitPlan([di, vr], 'p').find((i) => i.id.includes(orig))!.id;
      const al = k.get(id);
      assert.equal(te + (al?.soort === 'hoeveelheid' ? al.hoeveelheid : 0), nodig, orig);
    }
  });
});

describe('WEEK-378: filter via het overzicht (twee keer tikken = uit)', () => {
  test('tik zet aan, nog eens op hetzelfde vakje zet uit, ander vakje wisselt', () => {
    assert.equal(wisselOverzichtFilter(undefined, 'nodig'), 'nodig');
    assert.equal(wisselOverzichtFilter('nodig', 'nodig'), undefined);
    assert.equal(wisselOverzichtFilter('nodig', 'bijna'), 'bijna');
    assert.equal(wisselOverzichtFilter('bijna', 'bijna'), undefined);
  });
  test('welke producten bij welk filter horen (zelfde regel als de getallen)', () => {
    const nodig = { toon: 'nodig' as const, nodigVoor: [{ dag: 'dinsdag' as const }] };
    const bijnaEnNodig = { toon: 'bijna' as const, nodigVoor: [{ dag: 'dinsdag' as const }], dagenTot: 1 };
    const vandaag = { toon: 'vandaag' as const, nodigVoor: [], dagenTot: 0 };
    const weg = { toon: 'vervallen' as const, nodigVoor: [], dagenTot: -2 };
    const gewoon = { toon: 'gewoon' as const, nodigVoor: [] };
    const alle = [nodig, bijnaEnNodig, vandaag, weg, gewoon];
    assert.equal(alle.filter((s) => pastBijOverzicht(s, undefined)).length, 5);
    assert.deepEqual(alle.filter((s) => pastBijOverzicht(s, 'nodig')), [nodig, bijnaEnNodig]);
    assert.deepEqual(alle.filter((s) => pastBijOverzicht(s, 'bijna')), [bijnaEnNodig, vandaag, weg]);
    const o = inHuisOverzicht(alle);
    assert.equal(alle.filter((s) => pastBijOverzicht(s, 'nodig')).length, o.nodig, 'filter en getal kloppen');
    assert.equal(alle.filter((s) => pastBijOverzicht(s, 'bijna')).length, o.bijna, 'filter en getal kloppen');
  });
  test('niets meer onder het filter → het gaat vanzelf uit', () => {
    assert.equal(geldigOverzichtFilter('bijna', { totaal: 3, nodig: 2, bijna: 0, vervallen: 0 }), undefined);
    assert.equal(geldigOverzichtFilter('nodig', { totaal: 3, nodig: 0, bijna: 1, vervallen: 0 }), undefined);
    assert.equal(geldigOverzichtFilter('nodig', { totaal: 3, nodig: 1, bijna: 0, vervallen: 0 }), 'nodig');
    assert.equal(geldigOverzichtFilter(undefined, { totaal: 0, nodig: 0, bijna: 0, vervallen: 0 }), undefined);
  });
});
