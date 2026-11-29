// WEEK-369: kant-en-klare maaltijden in huis worden gemeld bij het kiezen van de dagen (gezinsruimte: soep, mini
// pizza's, vissticks, cordons bleus, cheddar burgers).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INGREDIENT_CODES } from '@/data/ingredienten';
import type { FrigoItem } from '@/lib/frigo';
import { TALEN, vertaal } from '@/i18n';
import { isKantEnKlaar, KANT_EN_KLAAR_CODES, kantEnKlaarInHuis } from '@/lib/kantEnKlaar';

const OP = '2026-11-29T10:00:00.000Z';
const los = (naam: string): FrigoItem => ({ id: naam, naam, bron: 'los', afdeling: 'diepvries', toegevoegdOp: OP });
const ingr = (code: string, naam = code): FrigoItem => ({ id: code, naam, code, bron: 'planner', afdeling: 'overig', toegevoegdOp: OP });

describe('kant-en-klare maaltijden in huis (WEEK-369)', () => {
  test('de producten uit de gezinsruimte worden herkend', () => {
    for (const naam of ['Soupe de courgettes', 'Mini pizzas tomates mozzarella', 'Fish stick', 'Cordons bleus', 'Cheddar burger']) {
      assert.equal(isKantEnKlaar(los(naam)), true, naam);
    }
  });

  test('ingrediënten van de app die een maaltijd zijn', () => {
    assert.equal(isKantEnKlaar(ingr('diepvriespizza')), true);
    assert.equal(isKantEnKlaar(ingr('tomatensoep')), true);
  });

  test('regressie: ingrediënten om mee te koken zijn geen maaltijd', () => {
    for (const code of ['soepgroenten', 'soepballetjes', 'pizzadeeg', 'pizzasaus', 'lasagnebladen', 'hamburger', 'hamburgerbroodje', 'aardappel']) {
      assert.equal(isKantEnKlaar(ingr(code)), false, code);
    }
    for (const naam of ['Feuilles de lasagne', 'Pâte à pizza', 'Fil dentaire', 'Glaces']) assert.equal(isKantEnKlaar(los(naam)), false, naam);
  });

  test('elke code bestaat in de app', () => {
    for (const code of KANT_EN_KLAAR_CODES) assert.ok(INGREDIENT_CODES.includes(code), code);
  });

  test('de lijst met namen: elk één keer, in de taal van het toestel', () => {
    const frigo = [ingr('vissticks'), ingr('vissticks'), los('Soupe de courgettes'), ingr('aardappel'), los('Mini pizzas tomates mozzarella')];
    assert.deepEqual(kantEnKlaarInHuis(frigo, 'nl'), ['vissticks', 'Soupe de courgettes', 'Mini pizzas tomates mozzarella']);
    assert.deepEqual(kantEnKlaarInHuis([], 'nl'), []);
  });

  test('de melding bestaat in elke taal en staat bij het kiezen van de dagen', () => {
    for (const taal of TALEN) assert.match(vertaal(taal, 'planning.kantEnKlaar'), /\{namen\}/, taal);
    const scherm = readFileSync(join(__dirname, '..', '..', 'app', 'index.tsx'), 'utf8');
    assert.match(scherm, /kantEnKlaarInHuis\(inHuis, taal\)/);
  });
});
