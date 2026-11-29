// WEEK-364: Franse, Engelse en korte namen, en een meervoud in elk woord, worden herkend als ingrediënt.
// Gevonden in een gezinsruimte (29/11/2026): 6 van de 19 niet-herkende producten bestonden wel in de app.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WINKELNAMEN } from '@/data/ingredienten';
import { herkenIngredient, teltVoorRecepten, zonderMeervoud, type FrigoItem } from '@/lib/frigo';

const migratie = readFileSync(join(__dirname, '..', '..', 'supabase', 'migrations', '20261129180000_week364_franse_namen.sql'), 'utf8');
const los = (naam: string): FrigoItem => ({ id: naam, naam, afdeling: 'overig', toegevoegdOp: '2026-11-29T10:00:00.000Z', bron: 'los' });

describe('Franse en Engelse namen bij In huis (WEEK-364)', () => {
  const VERWACHT: [string, string][] = [
    ['Betteraves', 'rode_biet'],
    ['Anchois', 'ansjovis'],
    ['ansjovis', 'ansjovis'],
    ['Frites', 'frieten_diepvries'],
    ['Graines de courge ou potiron', 'pompoenpitten'],
    ['Glaces', 'roomijs'],
    ['Fish stick', 'vissticks'],
    ['fish sticks', 'vissticks'],
    ['Cordons bleus', 'cordon_bleu'],
    ['Vinaigre', 'wijnazijn'],
    ['Légumes asiatiques', 'wokgroenten'],
    ['Légumes mexicains', 'mexicaanse_roerbakgroente'],
    ['oeufs', 'eieren'],
    ['Champignons de Paris', 'champignons'],
  ];
  test('elke naam wordt herkend', () => {
    for (const [naam, code] of VERWACHT) assert.equal(herkenIngredient(naam), code, naam);
  });

  test('zo telt het product mee voor de gerechten', () => {
    for (const [naam] of VERWACHT) assert.equal(teltVoorRecepten(los(naam)), true, naam);
  });

  test('meervoud in elk woord: enkel -s of -x op het einde van een woord van minstens 4 letters', () => {
    assert.equal(zonderMeervoud('Cordons bleus'), 'Cordon bleu');
    assert.equal(zonderMeervoud('choux-rouges'), 'chou-rouge');
    assert.equal(zonderMeervoud('riz'), 'riz');
    assert.equal(zonderMeervoud('ijs'), 'ijs');
  });

  test('regressie: wat al herkend werd, blijft hetzelfde', () => {
    const blijft: [string, string][] = [
      ['haricots verts', 'sperziebonen'],
      ['pommes de terre', 'aardappel'],
      ['oignons rouges', 'rode_ui'],
      ['Courgettes', 'courgette'],
      ['ajuinen', 'ui'],
      ['bonen', 'sperziebonen'],
      ['œufs', 'eieren'],
      ['Beurre', 'boter'],
    ];
    for (const [naam, code] of blijft) assert.equal(herkenIngredient(naam), code, naam);
  });

  test('regressie: wat geen ingrediënt is, blijft een los product', () => {
    for (const naam of ['Fil dentaire', 'Softs', 'Rauw Power – Kefir', 'Cheddar burger', 'Mini pizzas tomates mozzarella', 'Soupe de courgettes', 'wc-papier', 'kaasblokjes', 'shampoo']) {
      assert.equal(herkenIngredient(naam), undefined, naam);
    }
  });
});

describe('prijsstatistiek herkent zoals de app (WEEK-364)', () => {
  test('elke nieuwe winkelnaam staat ook in de databank', () => {
    const nieuw = WINKELNAMEN.slice(WINKELNAMEN.findIndex(([n]) => n === 'betterave'), WINKELNAMEN.findIndex(([n]) => n === 'champignons de paris') + 1);
    assert.ok(nieuw.length >= 20);
    for (const [naam, code] of nieuw) assert.ok(migratie.includes(`('${naam}', '${code}')`), naam);
  });

  test('de databank zoekt als laatste stap het meervoud in elk woord, zoals de app', () => {
    assert.ok(migratie.includes(String.raw`regexp_replace(v_schoon, '([[:alpha:]]{3,})[sx]([^[:alnum:]]|$)', '\1\2', 'g')`));
    const volgorde = ['ingredient_exact(v_schoon)', 'stam_sleutel(v_schoon)', "regexp_replace(v_schoon, 'en$', '')", 'ingredient_exact(v_enkelvoud)', 'stam_sleutel(v_enkelvoud)'];
    const plaats = volgorde.map((d) => migratie.lastIndexOf(d));
    assert.ok(plaats.every((p) => p > 0));
    assert.deepEqual([...plaats].sort((a, b) => a - b), plaats);
  });
});
