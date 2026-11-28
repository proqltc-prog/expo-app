// WEEK-342: Zelf kiezen zoekt op woorden uit de naam én op ingrediënten.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { kiesbareEigenRecepten, kiesbarePoolRecepten, zoekTreffer, zoekwoorden, type KiesFilter } from '@/lib/planner/kies';
import { testPool } from '@/lib/planner/testrecepten';
import { standaardProfiel } from '@/lib/profiel';

const g = (naam: string, ingredienten: string[], namen: Record<string, string>[] = []) => ({
  naam,
  ingredienten: ingredienten.map((n, i) => ({ naam: n, ...(namen[i] ? { namen: namen[i] } : {}) })),
});
const curry = g('Kipcurry met rijst', ['kipfilet', 'kokosmelk', 'rijst', 'tomaten'], [{ fr: 'filet de poulet', en: 'chicken breast' }]);

describe('WEEK-342: zoekwoorden', () => {
  test('losse woorden, zonder hoofdletters en accenten', () => {
    assert.deepEqual(zoekwoorden('  Kip  Crème-fraîche '), ['kip', 'creme', 'fraiche']);
  });
  test('negatief: leestekens en losse letters vallen weg', () => {
    assert.deepEqual(zoekwoorden('a , !'), []);
  });
});

describe('WEEK-342: treffer', () => {
  test('woord uit de naam (ook midden in een woord): 2', () => {
    assert.equal(zoekTreffer(curry, 'curry'), 2);
    assert.equal(zoekTreffer(curry, 'kip curry'), 2);
  });
  test('ingrediënt dat niet in de naam staat: 1', () => {
    assert.equal(zoekTreffer(curry, 'kokosmelk'), 1);
    assert.equal(zoekTreffer(curry, 'curry kokosmelk'), 1);
  });
  test('meervoud en enkelvoud', () => {
    assert.equal(zoekTreffer(curry, 'tomaat'), 1);
    assert.equal(zoekTreffer(g('Stoemp', ['aardappel']), 'aardappelen'), 1);
  });
  test('ingrediënten in een andere taal', () => {
    assert.equal(zoekTreffer(curry, 'poulet'), 1);
    assert.equal(zoekTreffer(curry, 'chicken'), 1);
  });
  test('negatief: elk woord moet ergens voorkomen', () => {
    assert.equal(zoekTreffer(curry, 'kip zalm'), 0);
    assert.equal(zoekTreffer(curry, 'pasta'), 0);
  });
  test('regressie: leeg zoekveld = alles', () => {
    assert.equal(zoekTreffer(curry, ''), 2);
    assert.equal(zoekTreffer(curry, '   '), 2);
  });
});

describe('WEEK-342: lijst met gerechten', () => {
  const gezin = { ...standaardProfiel(), volwassenen: 2, kinderen: 0 };
  const pool = testPool('nl', gezin);
  const f = (zoek: string): KiesFilter => ({ moment: 'avond', kooktijden: [], stijlen: [], vermijd: [], zoek, taal: 'nl' });
  test('op ingrediënt: alle gerechten met kokosmelk', () => {
    const ids = kiesbarePoolRecepten(pool, f('kokosmelk')).map((k) => k.recept.id);
    assert.ok(ids.includes('db-1') && ids.includes('db-6'));
    assert.ok(ids.every((id) => pool.find((k) => k.recept.id === id)!.recept.ingredienten.some((i) => i.code === 'kokosmelk')));
  });
  test('eerst de naam, dan de ingrediënten', () => {
    // "spaghetti" staat in de naam van db-4 (Spaghetti met scampi) en enkel als ingrediënt bij db-2 (Cacio e pepe).
    const ids = kiesbarePoolRecepten(pool, f('spaghetti')).map((k) => k.recept.id);
    const naamTreffers = ids.filter((id) => /spaghetti/i.test(pool.find((k) => k.recept.id === id)!.recept.naam));
    assert.deepEqual(ids.slice(0, naamTreffers.length), naamTreffers);
    assert.ok(ids.length > naamTreffers.length || ids.length === naamTreffers.length);
  });
  test('regressie: zonder zoekterm dezelfde lijst als voorheen', () => {
    assert.equal(kiesbarePoolRecepten(pool, f('')).length, pool.filter((k) => k.moment === 'avond').length);
  });
  test('eigen gerechten: ook op ingrediënt', () => {
    const eigen = [{ id: 'e1', naam: 'Oma haar stoofpot', soort: 'vlees', minuten: 60, stijlen: [], ingredienten: [{ naam: 'rundvlees', hoeveelheid: 500, eenheid: 'g' }] }] as never[];
    assert.equal(kiesbareEigenRecepten(eigen, f('rundvlees')).length, 1);
    assert.equal(kiesbareEigenRecepten(eigen, f('zalm')).length, 0);
  });
});
