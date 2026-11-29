import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { FrigoItem, receptFrigo } from '@/lib/frigo';
import { koppelBronnen } from '@/lib/frigoSheets';

// WEEK-353: In huis wordt één lijst. De eenmalige omzetting geeft bestaande producten die een gekend ingrediënt zijn hun code.
const item = (id: string, naam: string, over: Partial<FrigoItem> = {}): FrigoItem => ({
  id,
  naam,
  afdeling: 'overig',
  toegevoegdOp: '2026-11-01T10:00:00.000Z',
  bron: 'los',
  ...over,
});

describe('omzetting van bestaande producten (WEEK-353)', () => {
  test('Franse namen in het enkel- of meervoud krijgen de code van het ingrediënt', () => {
    const na = koppelBronnen([item('a', 'Beurre'), item('b', 'Concombre'), item('c', 'Lentilles'), item('d', 'Tomates')]);
    assert.deepEqual(na.map((f) => [f.code, f.bron]), [
      ['boter', 'planner'],
      ['komkommer', 'planner'],
      ['linzen', 'planner'],
      ['tomaat', 'planner'],
    ]);
  });

  test('de naam, hoeveelheid, afdeling en houdbaarheid blijven zoals ze waren', () => {
    const [f] = koppelBronnen([item('a', 'Beurre', { hoeveelheid: 250, eenheid: 'g', afdeling: 'zuivel-eieren', houdbaarTot: '2026-12-01' })]);
    assert.equal(f.naam, 'Beurre');
    assert.equal(f.hoeveelheid, 250);
    assert.equal(f.eenheid, 'g');
    assert.equal(f.afdeling, 'zuivel-eieren');
    assert.equal(f.houdbaarTot, '2026-12-01');
  });

  test('negatief: merkproducten en onbekende producten blijven ongewijzigd en tellen niet mee', () => {
    const voor = [item('a', 'Ferrero – Nutella'), item('b', 'Fil dentaire'), item('c', 'Rauw Power – Kefir')];
    const na = koppelBronnen(voor);
    assert.deepEqual(na, voor);
    assert.deepEqual(receptFrigo(na), []);
  });

  test('niets verdwijnt en het aantal blijft gelijk', () => {
    const voor = [item('a', 'Beurre'), item('b', 'Chips'), item('c', 'tomaat', { bron: 'planner', code: 'tomaat' }), item('d', 'look', { lijstId: 'l1' })];
    const na = koppelBronnen(voor);
    assert.equal(na.length, voor.length);
    assert.deepEqual(na.map((f) => f.id), ['a', 'b', 'c', 'd']);
  });

  test('twee keer omzetten verandert niets meer', () => {
    const een = koppelBronnen([item('a', 'Beurre'), item('b', 'Chips'), item('c', 'aardappelen', { lijstId: 'l2', bron: 'los' })]);
    assert.deepEqual(koppelBronnen(een), een);
  });

  test('regressie: een product met code blijft van het weekmenu', () => {
    const [f] = koppelBronnen([item('a', 'spinazie', { code: 'spinazie', bron: 'los' })]);
    assert.equal(f.bron, 'planner');
    assert.equal(f.code, 'spinazie');
  });

  test('WEEK-358: een herkend product dat bij "overig" stond, komt in de afdeling van het ingrediënt; een gekozen afdeling blijft', () => {
    const [a, b] = koppelBronnen([item('a', 'Ajuinen'), item('b', 'Beurre', { afdeling: 'diepvries' })]);
    assert.equal(a.code, 'ui');
    assert.equal(a.afdeling, 'groenten-fruit');
    assert.equal(b.afdeling, 'diepvries');
  });

  test('WEEK-358: ook een product dat al een code had maar bij "overig" stond, krijgt de juiste afdeling', () => {
    const [f] = koppelBronnen([item('a', 'Ajuinen', { code: 'ui', bron: 'planner' })]);
    assert.equal(f.afdeling, 'groenten-fruit');
  });
});
