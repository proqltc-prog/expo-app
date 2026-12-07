import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { eerstOpgebruiken, herstel, verbruik, type FrigoItem } from './frigo';
import { zetGedaan } from './planner/gedaan';
import type { Weekplan } from './planner/types';

// Maandag 7 december 2026, 10 uur (lokale tijd).
const NU = new Date(2026, 11, 7, 10);
const room = (id: string, toegevoegdOp: string, houdbaarTot?: string, hoeveelheid = 200): FrigoItem => ({
  id,
  naam: 'room',
  code: 'room',
  hoeveelheid,
  eenheid: 'ml',
  afdeling: 'zuivel-eieren',
  toegevoegdOp,
  bron: 'planner',
  ...(houdbaarTot ? { houdbaarTot } : {}),
});
const nodig = (ml: number) => [{ naam: 'room', code: 'room', hoeveelheid: ml, eenheid: 'ml' }];
const ids = (r: { verbruikt: FrigoItem[] }) => r.verbruikt.map((f) => f.id);

describe('WEEK-383: Gekookt gebruikt eerst wat bijna vervalt, daarna het oudste', () => {
  it('voorbeeld van de eigenaar: oud pakje lang houdbaar, nieuw pakje vervalt morgen → eerst het nieuwe', () => {
    const a = room('A', '2026-12-01T09:00:00Z', '2026-12-20');
    const b = room('B', '2026-12-03T09:00:00Z', '2026-12-08');
    const r = verbruik([a, b], nodig(200), NU);
    assert.deepEqual(ids(r), ['B']);
    assert.deepEqual(r.frigo.map((f) => f.id), ['A']);
  });
  it('zonder datum: het oudste eerst (zoals vroeger)', () => {
    const r = verbruik([room('nieuw', '2026-12-05T09:00:00Z'), room('oud', '2026-12-01T09:00:00Z')], nodig(200), NU);
    assert.deepEqual(ids(r), ['oud']);
  });
  it('een verre vervaldatum duwt een product niet naar achteren: oud zonder datum vóór nieuw met verre datum', () => {
    const r = verbruik([room('nieuwVer', '2026-12-05T09:00:00Z', '2027-03-01'), room('oudZonder', '2026-11-20T09:00:00Z')], nodig(200), NU);
    assert.deepEqual(ids(r), ['oudZonder']);
  });
  it('twee dringende: de vroegste vervaldatum eerst, ook al is de andere ouder', () => {
    const r = verbruik([room('oud', '2026-11-30T09:00:00Z', '2026-12-10'), room('morgen', '2026-12-06T09:00:00Z', '2026-12-08')], nodig(200), NU);
    assert.deepEqual(ids(r), ['morgen']);
  });
  it('al vervallen gaat eerst (het product ligt er nog, de gebruiker beslist zelf)', () => {
    const r = verbruik([room('goed', '2026-12-01T09:00:00Z'), room('vervallen', '2026-12-04T09:00:00Z', '2026-12-05')], nodig(200), NU);
    assert.deepEqual(ids(r), ['vervallen']);
  });
  it('grens: vervalt over 3 dagen telt als dringend, over 4 dagen niet', () => {
    const drie = room('drie', '2026-12-06T09:00:00Z', '2026-12-10');
    const vier = room('vier', '2026-12-06T09:00:00Z', '2026-12-11');
    const oud = room('oud', '2026-12-01T09:00:00Z');
    assert.deepEqual(ids(verbruik([oud, drie], nodig(200), NU)), ['drie']);
    assert.deepEqual(ids(verbruik([oud, vier], nodig(200), NU)), ['oud']);
  });
  it('ongeldige datum telt als geen datum (er wordt niets geschat)', () => {
    const r = verbruik([room('raar', '2026-12-05T09:00:00Z', '2026-02-31'), room('oud', '2026-12-01T09:00:00Z')], nodig(200), NU);
    assert.deepEqual(ids(r), ['oud']);
  });
  it('meer nodig dan één pakje: eerst het dringende helemaal, dan het oudste', () => {
    const a = room('A', '2026-12-01T09:00:00Z', '2026-12-20');
    const b = room('B', '2026-12-03T09:00:00Z', '2026-12-08');
    const r = verbruik([a, b], nodig(300), NU);
    assert.deepEqual(r.verbruikt.map((f) => [f.id, f.hoeveelheid]), [['B', 200], ['A', 100]]);
    assert.deepEqual(r.frigo.map((f) => [f.id, f.hoeveelheid]), [['A', 100]]);
  });
  it('vergelijking is een echte volgorde (zelfde product = 0, omgekeerd = tegengesteld teken)', () => {
    const a = room('A', '2026-12-01T09:00:00Z', '2026-12-20');
    const b = room('B', '2026-12-03T09:00:00Z', '2026-12-08');
    assert.equal(eerstOpgebruiken(a, a, NU), 0);
    assert.ok(eerstOpgebruiken(b, a, NU) < 0 && eerstOpgebruiken(a, b, NU) > 0);
  });
});

describe('regressie WEEK-19: Gekookt ongedaan maken zet precies terug', () => {
  it('na verbruik en herstel ligt alles er weer, met de juiste hoeveelheden en datums', () => {
    const a = room('A', '2026-12-01T09:00:00Z', '2026-12-20');
    const b = room('B', '2026-12-03T09:00:00Z', '2026-12-08');
    const r = verbruik([a, b], nodig(300), NU);
    const terug = herstel(r.frigo, r.verbruikt);
    const kort = (l: FrigoItem[]) => l.map((f) => `${f.id}:${f.hoeveelheid}:${f.houdbaarTot ?? ''}`).sort();
    assert.deepEqual(kort(terug), kort([a, b]));
  });
  it('zetGedaan geeft de dag door en gebruikt dezelfde volgorde', () => {
    const plan = {
      dagen: [{ dag: 'maandag', bevestigd: true, recept: { id: 'db-1', naam: 'Pasta', soort: 'vegetarisch', minuten: 20, stijlen: [], ingredienten: nodig(200) } }],
    } as unknown as Weekplan;
    const a = room('A', '2026-12-01T09:00:00Z', '2026-12-20');
    const b = room('B', '2026-12-03T09:00:00Z', '2026-12-08');
    const na = zetGedaan(plan, 0, true, [a, b], NU);
    assert.deepEqual(na.frigo.map((f) => f.id), ['A']);
    const terug = zetGedaan(na.plan, 0, false, na.frigo, NU);
    assert.deepEqual(terug.frigo.map((f) => f.id).sort(), ['A', 'B']);
  });
});
