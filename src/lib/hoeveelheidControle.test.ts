// WEEK-368: een hoeveelheid die niet logisch lijkt, geeft een melding (gezinsruimte: 400 stuks lasagnebladen).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAX_KG_OF_L, MAX_STUKS, twijfelHoeveelheid } from '@/lib/hoeveelheidControle';
import { TALEN, vertaal } from '@/i18n';

describe('onlogische hoeveelheid (WEEK-368)', () => {
  test('400 stuks lasagnebladen: melding', () => {
    assert.deepEqual(twijfelHoeveelheid(400, 'stuk'), { soort: 'veelStuks' });
  });

  test('25 kg of 30 l: melding met een voorstel in g of ml', () => {
    assert.deepEqual(twijfelHoeveelheid(25, 'kg'), { soort: 'veelKilo', voorstel: 'g' });
    assert.deepEqual(twijfelHoeveelheid(30, 'l'), { soort: 'veelKilo', voorstel: 'ml' });
  });

  test('gewone hoeveelheden: geen melding', () => {
    for (const [h, e] of [[12, 'stuk'], [MAX_STUKS, 'stuk'], [6, 'teentje'], [2, 'kg'], [MAX_KG_OF_L, 'l'], [400, 'g'], [3000, 'g'], [2000, 'ml']] as const) {
      assert.equal(twijfelHoeveelheid(h, e), undefined, `${h} ${e}`);
    }
  });

  test('onbekende hoeveelheid of eenheid: geen melding', () => {
    assert.equal(twijfelHoeveelheid(undefined, 'stuk'), undefined);
    assert.equal(twijfelHoeveelheid(500, undefined), undefined);
    assert.equal(twijfelHoeveelheid(Number.NaN, 'kg'), undefined);
  });

  test('de melding bestaat in elke taal', () => {
    for (const taal of TALEN) {
      assert.match(vertaal(taal, 'frigo.twijfelStuks'), /\{tekst\}/, taal);
      assert.match(vertaal(taal, 'frigo.twijfelKilo'), /\{voorstel\}/, taal);
    }
  });

  test('In huis toont de melding bij het product, bij het toevoegen en in het venster om te wijzigen', () => {
    const lees = (p: string) => readFileSync(join(__dirname, '..', '..', p), 'utf8');
    assert.match(lees('app/frigo.tsx'), /<TwijfelMelding hoeveelheid=\{item\.hoeveelheid\}/);
    assert.match(lees('src/ui/inHuisInvoer.tsx'), /<TwijfelMelding /);
    assert.match(lees('src/ui/losPopup.tsx'), /<TwijfelMelding /);
  });
});
