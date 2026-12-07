import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { filterOpSterren, gevuldTot, sterrenVan, tikSter, type MinSterren } from './sterrenFilter';
import type { Beoordeling } from './beoordeling';
import { VERTALINGEN } from '@/i18n';

const b = (receptId: number, sterren: number): Beoordeling => ({ id: `db-${receptId}`, receptId, sterren, op: '2026-12-01T10:00:00Z' });
const scores = [b(1, 5), b(2, 3), b(3, 1), b(4, 4)];
const lijst = [
  { id: 'db-2', naam: 'Lasagne' },
  { id: 'db-9', naam: 'Nooit gekookt' },
  { id: 'eigen-1', naam: 'Oma’s stoofvlees' },
  { id: 'db-1', naam: 'Spaghetti pesto' },
  { id: 'db-3', naam: 'Spruitjes' },
  { id: 'db-4', naam: 'Curry' },
];
const namen = (l: { naam: string }[]) => l.map((x) => x.naam);

describe('WEEK-377: tikken op de sterren', () => {
  test('standaard uit; ster 1 → vanaf 1, ster 4 → vanaf 4', () => {
    assert.equal(tikSter(0, 1), 1);
    assert.equal(tikSter(0, 4), 4);
    assert.equal(tikSter(1, 4), 4, 'van 1 naar 4');
    assert.equal(tikSter(4, 2), 2, 'van 4 terug naar 2');
  });
  test('nogmaals op dezelfde ster → filter uit', () => {
    for (const n of [1, 2, 3, 4, 5] as MinSterren[]) assert.equal(tikSter(n, n), 0);
  });
  test('waarden buiten 1 tot 5 worden begrensd', () => {
    assert.equal(tikSter(0, 0), 1);
    assert.equal(tikSter(0, 9), 5);
  });
  test('gevuld: tijdens indrukken de ster onder de vinger, anders de keuze', () => {
    assert.equal(gevuldTot(0, undefined), 0);
    assert.equal(gevuldTot(3, undefined), 3);
    assert.equal(gevuldTot(3, 5), 5);
  });
});

describe('WEEK-377: filteren op sterren', () => {
  test('filter uit → de lijst blijft precies zoals ze was', () => {
    assert.deepEqual(namen(filterOpSterren(lijst, 0, scores)), namen(lijst));
  });
  test('vanaf 1 ster → alle beoordeelde gerechten, hoogste eerst; niet beoordeelde en eigen vallen weg', () => {
    assert.deepEqual(namen(filterOpSterren(lijst, 1, scores)), ['Spaghetti pesto', 'Curry', 'Lasagne', 'Spruitjes']);
  });
  test('vanaf 4 sterren → enkel 4 en 5', () => {
    assert.deepEqual(namen(filterOpSterren(lijst, 4, scores)), ['Spaghetti pesto', 'Curry']);
  });
  test('vanaf 5 sterren → enkel de toppers', () => {
    assert.deepEqual(namen(filterOpSterren(lijst, 5, scores)), ['Spaghetti pesto']);
  });
  test('gelijke score: de volgorde van de lijst (bv. van het zoeken) blijft', () => {
    const l = [{ id: 'db-7', naam: 'B' }, { id: 'db-8', naam: 'A' }];
    assert.deepEqual(namen(filterOpSterren(l, 3, [b(7, 4), b(8, 4)])), ['B', 'A']);
  });
  test('nog geen enkele beoordeling → filter aan geeft een lege lijst', () => {
    assert.deepEqual(filterOpSterren(lijst, 1, []), []);
  });
  test('de oorspronkelijke lijst wordt niet aangepast', () => {
    const kopie = [...lijst];
    filterOpSterren(lijst, 3, scores);
    assert.deepEqual(lijst, kopie);
  });
  test('sterren van een gerecht: enkel voor gerechten van de app', () => {
    assert.equal(sterrenVan('db-1', scores), 5);
    assert.equal(sterrenVan('db-9', scores), undefined);
    assert.equal(sterrenVan('eigen-1', scores), undefined);
  });
});

describe('WEEK-377: scherm Zelf kiezen', () => {
  const code = readFileSync(join(__dirname, '..', '..', 'app', 'kies.tsx'), 'utf8');
  test('de filter staat in Zelf kiezen, start uit en volgt op zoeken, soort en tabs', () => {
    assert.ok(code.includes('<SterrenFilter'));
    assert.ok(code.includes('setMinSterren(0)'));
    assert.ok(code.includes('filterOpSterren(keuzesVoorBron(bron, app, gezinKeuzes), minSterren, beoordelingen)'));
  });
  test('lege lijst met filter: eigen uitleg', () => {
    assert.ok(code.includes("t('kies.sterrenLeeg', { n: minSterren })"));
  });
  test('teksten in alle talen', () => {
    const sleutels = ['kies.sterrenTitel', 'kies.sterrenTik', 'kies.sterrenNogGeen', 'kies.sterrenVanaf', 'kies.sterrenAantal', 'kies.sterrenLabel', 'kies.sterrenUit', 'kies.sterrenLeeg'];
    for (const [taal, v] of Object.entries(VERTALINGEN)) {
      for (const k of sleutels) assert.ok((v as Record<string, string>)[k], `${taal}: ${k}`);
    }
  });
});

describe('regressie: het automatische weekmenu gebruikt de sterren niet (afspraak WEEK-316)', () => {
  test('de planner leest geen beoordelingen', () => {
    for (const f of ['dbplan.ts', 'kies.ts', 'frigovoorrang.ts']) {
      const code = readFileSync(join(__dirname, 'planner', f), 'utf8');
      assert.ok(!/beoordeling|sterrenFilter/.test(code), f);
    }
  });
});
