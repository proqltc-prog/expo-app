import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { inHuisVoorstellen, MAX_VOORSTELLEN, voorstelBijEnter, type InHuisVoorstel } from '@/lib/inHuisZoeken';
import type { LosVoorstel } from '@/lib/losVoorstellen';

const eerder = (naam: string, laatst = '2026-11-01T10:00:00.000Z'): LosVoorstel => ({ naam, afdeling: 'overig', laatst });
const label = (v: InHuisVoorstel) => (v.soort === 'ingredient' ? `i:${v.item.code}` : v.soort === 'eerder' ? `e:${v.voorstel.naam}` : `n:${v.naam}`);

describe('één zoekveld in In huis (WEEK-353)', () => {
  test('leeg zoekveld: geen voorstellen', () => {
    assert.deepEqual(inHuisVoorstellen('', 'nl', [eerder('Zakdoekjes')]), []);
    assert.deepEqual(inHuisVoorstellen('   ', 'nl', []), []);
  });

  test('een gekend ingrediënt staat bovenaan, ook in het meervoud', () => {
    const v = inHuisVoorstellen('tomaten', 'nl', []);
    assert.equal(label(v[0]), 'i:tomaat');
    assert.ok(!v.some((x) => x.soort === 'nieuw'), 'geen "nieuw product" als het ingrediënt gekend is');
  });

  test('ingrediënten die met de zoekterm beginnen, komen eerst', () => {
    const v = inHuisVoorstellen('ui', 'nl', []).filter((x) => x.soort === 'ingredient');
    assert.equal(label(v[0]), 'i:ui');
  });

  test('wat het gezin eerder toevoegde, verschijnt ook', () => {
    const v = inHuisVoorstellen('zak', 'nl', [eerder('Zakdoekjes'), eerder('Wc-papier')]);
    assert.ok(v.some((x) => label(x) === 'e:Zakdoekjes'));
    assert.ok(!v.some((x) => label(x) === 'e:Wc-papier'));
  });

  test('onbekend product: "toevoegen als nieuw product" staat achteraan', () => {
    const v = inHuisVoorstellen('Fil dentaire', 'fr', []);
    assert.equal(label(v[v.length - 1]), 'n:Fil dentaire');
  });

  test('een eerder product met precies die naam: geen dubbel "nieuw product"', () => {
    const v = inHuisVoorstellen('zakdoekjes', 'nl', [eerder('Zakdoekjes')]);
    assert.ok(!v.some((x) => x.soort === 'nieuw'));
  });

  test('een eerder product dat een gekend ingrediënt is, staat er niet dubbel', () => {
    const v = inHuisVoorstellen('tomaat', 'nl', [eerder('tomaten')]);
    assert.deepEqual(v.filter((x) => x.soort === 'eerder'), []);
  });

  test('nooit meer dan het maximum, plus eventueel "nieuw product"', () => {
    const veel = Array.from({ length: 30 }, (_, i) => eerder(`a product ${i}`));
    const v = inHuisVoorstellen('a', 'nl', veel);
    assert.ok(v.filter((x) => x.soort !== 'nieuw').length <= MAX_VOORSTELLEN);
  });

  test('Enter kiest het exacte ingrediënt, anders het eerdere product, anders nieuw', () => {
    const a = inHuisVoorstellen('tomaten', 'nl', []);
    assert.equal(label(voorstelBijEnter(a, 'tomaten', 'nl')!), 'i:tomaat');
    const b = inHuisVoorstellen('zakdoekjes', 'nl', [eerder('Zakdoekjes')]);
    assert.equal(label(voorstelBijEnter(b, 'zakdoekjes', 'nl')!), 'e:Zakdoekjes');
    const c = inHuisVoorstellen('Mijn jam', 'nl', []);
    assert.equal(label(voorstelBijEnter(c, 'Mijn jam', 'nl')!), 'n:Mijn jam');
    assert.equal(voorstelBijEnter([], '', 'nl'), undefined);
  });
});
