// WEEK-365: zoeken bij In huis filtert ook wat al in huis ligt, wat er al ligt kan je wijzigen of verwijderen, en zoeken
// is snel genoeg voor elke toets op een smartphone.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { dbCodeVanNaam, ingredientenLijstVersie, voegIngredientenToe } from '@/data/ingredienten';
import { herkenIngredient, type FrigoItem } from '@/lib/frigo';
import { catalogus, zoekCatalogus, zoekDatabank } from '@/lib/frigoSheets';
import { filterInHuis, inHuisVoorCode, inHuisVoorNaam, inHuisVoorstellen } from '@/lib/inHuisZoeken';

const OP = '2026-11-29T10:00:00.000Z';
const item = (id: string, naam: string, code?: string): FrigoItem => ({ id, naam, ...(code ? { code, bron: 'planner' as const } : { bron: 'los' as const }), afdeling: 'overig', toegevoegdOp: OP });
const frigo: FrigoItem[] = [
  item('1', 'haricots verts', 'sperziebonen'),
  item('2', 'Crème fraîche', 'creme_fraiche'),
  item('3', 'Fil dentaire'),
  item('4', 'Cordons bleus'),
  item('5', 'witte bonen', 'witte_bonen'),
];
const ids = (l: FrigoItem[]) => l.map((f) => f.id);

describe('In huis filteren tijdens het zoeken (WEEK-365)', () => {
  test('leeg zoekveld: alles blijft zichtbaar', () => {
    assert.deepEqual(ids(filterInHuis(frigo, '  ', 'nl')), ['1', '2', '3', '4', '5']);
  });

  test('op een deel van de naam, zonder hoofdletters of accenten', () => {
    assert.deepEqual(ids(filterInHuis(frigo, 'creme', 'nl')), ['2']);
    assert.deepEqual(ids(filterInHuis(frigo, 'FIL', 'nl')), ['3']);
  });

  test('op de naam van het ingrediënt in een andere taal ("boontjes" vindt "haricots verts")', () => {
    assert.deepEqual(ids(filterInHuis(frigo, 'boontjes', 'nl')), ['1']);
    assert.deepEqual(ids(filterInHuis(frigo, 'bonen', 'nl')), ['1', '5'], 'bonen = groene boontjes (WEEK-360) en witte bonen');
  });

  test('een herkend ingrediënt vindt het product in huis ("cordon bleu" vindt "Cordons bleus")', () => {
    assert.deepEqual(ids(filterInHuis(frigo, 'cordon bleu', 'nl')), ['4']);
  });

  test('niets gevonden: lege lijst', () => {
    assert.deepEqual(filterInHuis(frigo, 'xyz', 'nl'), []);
  });
});

describe('wat al in huis ligt wijzigen of verwijderen vanuit het zoeken (WEEK-365)', () => {
  test('per ingrediënt: alle producten met die code, ook een herkende naam zonder code', () => {
    assert.deepEqual(ids(inHuisVoorCode(frigo, 'sperziebonen')), ['1']);
    assert.deepEqual(ids(inHuisVoorCode(frigo, 'cordon_bleu')), ['4']);
  });

  test('per eerder product: dezelfde naam zonder hoofdletters of accenten', () => {
    assert.deepEqual(ids(inHuisVoorNaam(frigo, 'fil DENTAIRE')), ['3']);
    assert.deepEqual(ids(inHuisVoorNaam(frigo, 'creme fraiche')), ['2']);
  });
});

describe('zoeken is snel (WEEK-365)', () => {
  test('één toets kost minder dan 2 ms (vroeger 5 tot 10 ms op een pc, veel meer op een smartphone)', () => {
    inHuisVoorstellen('a', 'nl', []);
    const start = performance.now();
    for (const q of ['b', 'bo', 'bon', 'bone', 'bonen', 'c', 'cr', 'cre', 'crem', 'creme']) inHuisVoorstellen(q, 'nl', []);
    assert.ok((performance.now() - start) / 10 < 2, `${((performance.now() - start) / 10).toFixed(2)} ms`);
  });

  test('regressie: zoeken geeft hetzelfde als vroeger (alfabetisch, ook op winkelnaam)', () => {
    const namen = catalogus('nl').map((c) => c.naam);
    assert.deepEqual(namen, [...namen].sort((a, b) => a.localeCompare(b, 'nl')));
    assert.ok(zoekCatalogus('grapefruit', 'nl').some((c) => c.code === 'pompelmoes'));
    assert.ok(zoekDatabank('tomaat', 'nl').every((c) => c.naam.toLowerCase().includes('tomaat') || c.naam.toLowerCase().includes('tomat')));
  });

  test('een nieuw ingrediënt uit de databank is meteen vindbaar en herkenbaar (de tabellen worden opnieuw opgebouwd)', () => {
    const voor = ingredientenLijstVersie();
    assert.equal(herkenIngredient('zeekraal365'), undefined);
    voegIngredientenToe({ zeekraal365: ['groente', 'g', ['zeekraal365', 'salicorne365', 'Queller365', 'samphire365']] });
    assert.ok(ingredientenLijstVersie() > voor);
    assert.equal(dbCodeVanNaam('salicorne365'), 'zeekraal365');
    assert.equal(herkenIngredient('Zeekraal365'), 'zeekraal365');
    assert.ok(zoekCatalogus('zeekraal3', 'nl').some((c) => c.code === 'zeekraal365'));
  });
});
