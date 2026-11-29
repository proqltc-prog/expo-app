import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { afdelingVan, dbCodeVanNaam, eenheidVan, gewichtPerStuk, ingredientNaam, INGREDIENT_CODES, WINKELNAMEN } from '@/data/ingredienten';
import { herkenIngredient, receptFrigo, type FrigoItem } from '@/lib/frigo';
import { zoekDatabank } from '@/lib/frigoSheets';
import { inHuisVoorstellen } from '@/lib/inHuisZoeken';
import { TALEN } from '@/i18n';

// WEEK-355: 17 nieuwe groenten en fruit, koolrabi met zijn juiste naam, en winkelnamen die het ingrediënt vinden.
const NIEUW = [
  'clementine', 'perzik', 'kaki', 'verse_veenbessen', 'kokosnoot', 'physalis', 'zwarte_bessen', 'kruisbessen',
  'okra', 'postelein', 'topinamboer', 'snijbiet', 'palmkool', 'minimais', 'sugarsnaps', 'spaghettipompoen', 'hopscheuten',
];

describe('nieuwe groenten en fruit (WEEK-355)', () => {
  test('elk nieuw ingrediënt bestaat, in 4 talen, in de afdeling groenten & fruit', () => {
    for (const code of NIEUW) {
      assert.ok(INGREDIENT_CODES.includes(code), `${code} ontbreekt`);
      for (const taal of TALEN) assert.ok(ingredientNaam(code, taal).trim(), `${code} mist ${taal}`);
      assert.equal(afdelingVan(code), 'groenten-fruit', code);
    }
  });

  test('stukfruit en -groenten hebben een gewicht per stuk', () => {
    for (const code of NIEUW.filter((c) => eenheidVan(c) === 'stuk')) assert.ok(gewichtPerStuk(code), code);
  });

  test('koolrabi heet koolrabi; de oude naam koolraap wordt nog herkend', () => {
    assert.equal(ingredientNaam('koolraap', 'nl'), 'koolrabi');
    assert.equal(dbCodeVanNaam('koolraap'), 'koolraap');
    assert.equal(dbCodeVanNaam('koolrabi'), 'koolraap');
  });

  test('geen dubbele namen tussen de nieuwe en de bestaande ingrediënten', () => {
    for (const taal of TALEN) {
      const namen = INGREDIENT_CODES.map((c) => ingredientNaam(c, taal).toLowerCase());
      for (const code of NIEUW) {
        const naam = ingredientNaam(code, taal).toLowerCase();
        assert.equal(namen.filter((n) => n === naam).length, 1, `${taal}: ${naam}`);
      }
    }
  });
});

describe('winkelnamen (WEEK-355)', () => {
  test('elke winkelnaam wijst naar een bestaand ingrediënt', () => {
    for (const [naam, code] of WINKELNAMEN) assert.ok(INGREDIENT_CODES.includes(code), `${naam} → ${code}`);
  });

  test('zoeken op de winkelnaam vindt het ingrediënt (ook deels getypt)', () => {
    assert.ok(zoekDatabank('grapefruit', 'nl').some((i) => i.code === 'pompelmoes'));
    assert.ok(zoekDatabank('knolsel', 'nl').some((i) => i.code === 'knolselderij'));
    assert.ok(zoekDatabank('braambes', 'nl').some((i) => i.code === 'braam'));
    assert.ok(zoekDatabank('appelsien', 'nl').some((i) => i.code === 'sinaasappel'));
  });

  test('In huis: de winkelnaam staat bovenaan, zonder "nieuw product"', () => {
    const v = inHuisVoorstellen('Braambessen', 'nl', []);
    assert.equal(v[0].soort === 'ingredient' && v[0].item.code, 'braam');
    assert.ok(!v.some((x) => x.soort === 'nieuw'));
  });

  test('een product met de winkelnaam telt mee voor de gerechten', () => {
    assert.equal(herkenIngredient('Cherrytomaatjes'), 'kerstomaten');
    assert.equal(herkenIngredient('Aardpeer'), 'topinamboer');
    const f: FrigoItem = { id: 'a', naam: 'Prinsessenbonen', afdeling: 'groenten-fruit', toegevoegdOp: '2026-11-29T10:00:00.000Z', bron: 'los' };
    assert.equal(receptFrigo([f]).length, 1);
  });

  test('negatief: een onbekende naam blijft onbekend', () => {
    assert.equal(herkenIngredient('drakenvrucht van Mars'), undefined);
    assert.deepEqual(zoekDatabank('xyzzy', 'nl'), []);
  });
});
