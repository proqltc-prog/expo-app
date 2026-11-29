import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { FrigoItem, herkenIngredient, receptFrigo, teltVoorRecepten, trekFrigoAf, verbruik, verdeelFrigo } from '@/lib/frigo';
import type { LijstItem } from '@/lib/lijst';
import { frigoScoreNamen } from '@/lib/planner/frigovoorrang';
import { markeerOntbrekend, werkOntbrekendBij } from '@/lib/planner/status';
import type { PlanDag, Weekplan } from '@/lib/planner/types';

// WEEK-353 (draait WEEK-158 om): elk product in huis dat een gekend ingrediënt is, telt mee voor de gerechten.
// Een product dat geen gekend ingrediënt is (merknaam, onbekend kruid), telt niet.
const NU = new Date('2026-10-24T12:00:00.000Z');

const product = (id: string, naam: string, bron: 'planner' | 'los', hoeveelheid?: number, eenheid?: string): FrigoItem => ({
  id,
  naam,
  afdeling: 'groenten-fruit',
  toegevoegdOp: '2026-10-20T10:00:00.000Z',
  bron,
  ...(hoeveelheid !== undefined ? { hoeveelheid } : {}),
  ...(eenheid ? { eenheid } : {}),
});

const lijstItem = (id: string, naam: string, hoeveelheid: number, eenheid: string): LijstItem => ({
  id,
  naam,
  categorie: 'avondeten',
  afgevinkt: false,
  hoeveelheid,
  eenheid,
  afdeling: 'groenten-fruit',
});

const dag = (naam: string, ingredienten: { naam: string; hoeveelheid: number; eenheid: string }[], ontbreekt?: string[]): PlanDag => ({
  dag: 'maandag',
  recept: {
    id: naam,
    naam,
    soort: 'vegetarisch',
    minuten: 20,
    stijlen: ['italiaans'],
    ingredienten: ingredienten.map((i) => ({ ...i, afdeling: 'groenten-fruit' as const })),
  },
  ...(ontbreekt ? { ontbreekt } : {}),
});

const plan = (...dagen: PlanDag[]): Weekplan => ({
  dagen,
  kooktijden: [],
  stijlen: [],
  taal: 'nl',
  porties: 1,
  bron: 'lokaal',
  gemaaktOp: NU.toISOString(),
} as Weekplan);

describe('receptFrigo: alle gekende ingrediënten (WEEK-353)', () => {
  test('een ander product dat een gekend ingrediënt is, telt nu mee', () => {
    const frigo = [product('p', 'tomaat', 'planner', 500, 'g'), product('l', 'tomaat', 'los', 500, 'g')];
    assert.deepEqual(receptFrigo(frigo).map((f) => f.id), ['p', 'l']);
  });
  test('negatief: een merkproduct of onbekend product telt niet', () => {
    const frigo = [product('n', 'Ferrero – Nutella', 'los'), product('k', 'mysterieus kruid', 'los', 1, 'stuk')];
    assert.deepEqual(receptFrigo(frigo), []);
    assert.equal(teltVoorRecepten(frigo[0]), false);
  });
  test('regressie: een product van het weekmenu telt altijd, ook zonder gekende naam', () => {
    assert.equal(teltVoorRecepten(product('p', 'mysterieus kruid', 'planner')), true);
  });
});

describe('herkenIngredient: elke taal, enkel- of meervoud (WEEK-353)', () => {
  test('exacte naam in een taal', () => {
    assert.equal(herkenIngredient('tomaat'), 'tomaat');
    assert.equal(herkenIngredient('Tomate'), 'tomaat');
  });
  test('meervoud of enkelvoud', () => {
    assert.equal(herkenIngredient('tomaten'), 'tomaat');
    assert.equal(herkenIngredient('Tomates'), 'tomaat');
  });
  test('negatief: merknaam, onbekend of leeg', () => {
    assert.equal(herkenIngredient('Ferrero – Nutella'), undefined);
    assert.equal(herkenIngredient('mysterieus kruid'), undefined);
    assert.equal(herkenIngredient(''), undefined);
    assert.equal(herkenIngredient('   '), undefined);
  });
});

describe('verdeelFrigo: andere producten dekken nu een recept (WEEK-353)', () => {
  test('een ander product met dezelfde naam dekt de behoefte', () => {
    const [d] = verdeelFrigo([{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }], [product('l', 'tomaat', 'los', 500, 'g')]);
    assert.equal(d.gedekt, 'geheel');
  });
  test('ook in het meervoud en in een andere taal', () => {
    const [d] = verdeelFrigo([{ naam: 'tomaat', code: 'tomaat', hoeveelheid: 300, eenheid: 'g' }], [product('l', 'Tomates', 'los', 200, 'g')]);
    assert.deepEqual(d, { gedekt: 'deels', rest: 100 });
  });
  test('negatief: een onbekend product dekt niets', () => {
    const [d] = verdeelFrigo([{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }], [product('l', 'Ferrero – Nutella', 'los', 500, 'g')]);
    assert.equal(d.gedekt, 'niet');
  });
  test('regressie: een planner-product dekt de behoefte wel', () => {
    const [d] = verdeelFrigo([{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }], [product('p', 'tomaat', 'planner', 500, 'g')]);
    assert.equal(d.gedekt, 'geheel');
  });
});

describe('trekFrigoAf: de boodschappenlijst houdt rekening met alles in huis (WEEK-353)', () => {
  test('een ander product haalt het tekort van de lijst', () => {
    const lijst = [lijstItem('a', 'tomaat', 300, 'g')];
    assert.deepEqual(trekFrigoAf(lijst, [product('l', 'tomaat', 'los', 200, 'g')]).map((i) => i.hoeveelheid), [100]);
  });
  test('negatief: een onbekend product haalt niets af', () => {
    const lijst = [lijstItem('a', 'tomaat', 300, 'g')];
    assert.deepEqual(trekFrigoAf(lijst, [product('l', 'Ferrero – Nutella', 'los', 500, 'g')]).map((i) => i.hoeveelheid), [300]);
  });
});

describe('frigoScoreNamen: andere producten geven nu voorrang (WEEK-353)', () => {
  test('een ander product dat een gekend ingrediënt is, scoort', () => {
    assert.ok(frigoScoreNamen(['tomaat'], [product('l', 'tomaat', 'los')], NU) > 0);
  });
  test('negatief: een onbekend product scoort niet', () => {
    assert.equal(frigoScoreNamen(['tomaat'], [product('l', 'Ferrero – Nutella', 'los')], NU), 0);
  });
});

describe('status "ingrediënt ontbreekt" met andere producten (WEEK-353)', () => {
  test('een ander product dat het ingrediënt is, heft het ontbreken op', () => {
    const p = plan(dag('Pasta', [{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }], ['tomaat']));
    const na = werkOntbrekendBij(p, [product('l', 'tomaat', 'los', 500, 'g')]);
    assert.equal(na.dagen[0].ontbreekt, undefined);
  });
  test('negatief: een onbekend product heft niets op', () => {
    const p = plan(dag('Pasta', [{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }], ['tomaat']));
    const na = werkOntbrekendBij(p, [product('l', 'Ferrero – Nutella', 'los', 500, 'g')]);
    assert.deepEqual(na.dagen[0].ontbreekt, ['tomaat']);
  });
  test('regressie: een verwijderd product zonder rest maakt het ingrediënt ontbrekend', () => {
    const p = plan(dag('Pasta', [{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }]));
    const na = markeerOntbrekend(p, [product('l', 'tomaat', 'los', 500, 'g')], []);
    assert.deepEqual(na.dagen[0].ontbreekt, ['tomaat']);
  });
});

describe('koken: Gekookt verbruikt ook andere producten (WEEK-353)', () => {
  test('het oudste exemplaar eerst, van welke bron ook', () => {
    const oud = { ...product('l', 'tomaat', 'los', 500, 'g'), toegevoegdOp: '2026-10-18T10:00:00.000Z' };
    const frigo = [oud, product('p', 'tomaat', 'planner', 500, 'g')];
    const uit = verbruik(frigo, [{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }]);
    assert.deepEqual(uit.verbruikt.map((f) => f.id), ['l']);
    assert.ok(uit.frigo.some((f) => f.id === 'l' && f.hoeveelheid === 200));
    assert.ok(uit.frigo.some((f) => f.id === 'p' && f.hoeveelheid === 500));
  });
  test('negatief: een onbekend product blijft staan', () => {
    const frigo = [product('n', 'Ferrero – Nutella', 'los', 400, 'g')];
    const uit = verbruik(frigo, [{ naam: 'tomaat', hoeveelheid: 300, eenheid: 'g' }]);
    assert.deepEqual(uit.verbruikt, []);
    assert.equal(uit.frigo.length, 1);
  });
});
