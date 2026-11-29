import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { FrigoItem, frigoBron, normaliseerFrigo, verbruik, voegZelfToe } from '@/lib/frigo';

const nu = new Date('2026-10-18T10:00:00Z');
const item = (over: Partial<FrigoItem>): FrigoItem => ({
  id: 'x',
  naam: 'Kipfilet',
  hoeveelheid: 500,
  eenheid: 'g',
  afdeling: 'overig',
  toegevoegdOp: nu.toISOString(),
  ...over,
});

describe('frigoBron (WEEK-71)', () => {
  test('een expliciete soort wint', () => {
    assert.equal(frigoBron(item({ bron: 'los', lijstId: 'l1' })), 'los');
    assert.equal(frigoBron(item({ bron: 'planner' })), 'planner');
  });
  test('oude items: uit de boodschappenlijst is planner, de rest is los', () => {
    assert.equal(frigoBron(item({ lijstId: 'l1' })), 'planner');
    assert.equal(frigoBron(item({})), 'los');
  });
});

describe('vrij toevoegen maakt losse producten', () => {
  test('zelf ingegeven product is los', () => {
    const [p] = voegZelfToe([], 'Mijn eigen jam', nu);
    assert.equal(p.bron, 'los');
  });
  test('met expliciete soort planner blijft planner', () => {
    const [p] = voegZelfToe([], 'Kipfilet', nu, { bron: 'planner' });
    assert.equal(p.bron, 'planner');
  });
});

describe('verbruik bij koken (WEEK-353: alle gekende ingrediënten)', () => {
  const ingredient = [{ naam: 'Kipfilet', hoeveelheid: 300, eenheid: 'g' }];
  test('een planner-item gaat weg bij koken', () => {
    const resultaat = verbruik([item({ bron: 'planner' })], ingredient);
    assert.equal(resultaat.frigo.length, 1);
    assert.equal(resultaat.frigo[0].hoeveelheid, 200);
    assert.equal(resultaat.verbruikt.length, 1);
  });
  // WEEK-353: een ander product dat een gekend ingrediënt is (kipfilet), telt nu ook mee; een onbekend product niet.
  test('WEEK-353: een ander product met een gekende naam wordt nu ook verbruikt', () => {
    const resultaat = verbruik([item({ bron: 'los' })], ingredient);
    assert.deepEqual(resultaat.frigo.map((f) => f.hoeveelheid), [200]);
    assert.equal(resultaat.verbruikt.length, 1);
  });
  test('WEEK-353 negatief: een onbekend product blijft staan bij een ander ingrediënt', () => {
    const resultaat = verbruik([item({ bron: 'los', naam: 'Mijn eigen jam' })], [{ naam: 'Confituur van oma', hoeveelheid: 300, eenheid: 'g' }]);
    assert.deepEqual(resultaat.frigo.map((f) => f.hoeveelheid), [500]);
    assert.deepEqual(resultaat.verbruikt, []);
  });
  test('WEEK-371 (vervangt WEEK-353): een eigen product met exact dezelfde naam als een eigen ingrediënt zonder code wordt verbruikt', () => {
    const resultaat = verbruik([item({ bron: 'los', naam: 'Mijn eigen jam' })], [{ naam: 'Mijn eigen jam', hoeveelheid: 300, eenheid: 'g' }]);
    assert.deepEqual(resultaat.frigo.map((f) => f.hoeveelheid), [200]);
  });
  test('bij gemengde frigo gaat het oudste exemplaar eerst', () => {
    const frigo = [item({ id: 'los', bron: 'los', hoeveelheid: 500, toegevoegdOp: '2026-10-17T10:00:00Z' }), item({ id: 'pl', bron: 'planner', hoeveelheid: 500 })];
    const resultaat = verbruik(frigo, ingredient);
    assert.equal(resultaat.frigo.find((f) => f.id === 'los')?.hoeveelheid, 200);
    assert.equal(resultaat.frigo.find((f) => f.id === 'pl')?.hoeveelheid, 500);
  });
  test('oude items met lijstId blijven meetellen (regressie)', () => {
    const resultaat = verbruik([item({ lijstId: 'l1', hoeveelheid: 300 })], ingredient);
    assert.equal(resultaat.frigo.length, 0);
    assert.equal(resultaat.verbruikt.length, 1);
  });
});

describe('normaliseerFrigo bewaart de soort', () => {
  test('een geldige soort blijft behouden', () => {
    const [p] = normaliseerFrigo([{ id: 'a', naam: 'Ui', afdeling: 'overig', toegevoegdOp: nu.toISOString(), bron: 'los' }]);
    assert.equal(p.bron, 'los');
  });
  test('een ongeldige soort wordt weggelaten en afgeleid', () => {
    const [p] = normaliseerFrigo([{ id: 'a', naam: 'Ui', afdeling: 'overig', toegevoegdOp: nu.toISOString(), bron: 'onzin' }]);
    assert.equal(p.bron, undefined);
    assert.equal(frigoBron(p), 'los');
  });
});
