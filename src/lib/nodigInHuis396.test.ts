// WEEK-396: "600 g nodig, 500 g al in huis" op de boodschappenlijst; rechts blijft staan wat nog te kopen is.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { vertaal, hoeveelheidTekst, type Taal } from '@/i18n';
import { trekFrigoAf, type FrigoItem } from './frigo';
import { itemsUitPlan, samenvoegen } from './lijst';
import { alInHuisVoorRegel, breekNaKomma, inHuisPerGerecht, nodigPerGerecht, nodigVoorRegel } from './voorraadBeeld';
import type { PlanDag } from './planner/types';

const dag = (d: PlanDag['dag'], hoeveelheid: number, code = 'tomaat_blokjes', eenheid = 'g'): PlanDag =>
  ({ dag: d, bevestigd: true, recept: { id: `db-${d}`, naam: `Gerecht ${d}`, soort: 'vegetarisch', minuten: 20, stijlen: [], ingredienten: [{ naam: code, code, hoeveelheid, eenheid }] } }) as unknown as PlanDag;
const inHuis = (hoeveelheid?: number, code = 'tomaat_blokjes', eenheid = 'g'): FrigoItem =>
  ({ id: 'f1', naam: code, code, eenheid, afdeling: 'overig', toegevoegdOp: '2026-12-01T10:00:00Z', bron: 'planner', ...(hoeveelheid === undefined ? {} : { hoeveelheid }) }) as FrigoItem;

/** Zoals het scherm: per regel op de lijst wat te kopen, wat nodig en wat in huis is. */
function regels(dagen: PlanDag[], frigo: FrigoItem[], samen = false) {
  const lijst = trekFrigoAf(itemsUitPlan(dagen, 'p'), frigo);
  const kaart = inHuisPerGerecht(dagen, 'p', frigo);
  const nodig = nodigPerGerecht(dagen, 'p');
  const groepen = samen ? samenvoegen(lijst) : lijst.flatMap((i) => samenvoegen([i]));
  return groepen.map((r) => {
    const al = alInHuisVoorRegel({ naam: r.naam, code: 'tomaat_blokjes', eenheid: r.eenheid, afgevinkt: false, ids: r.ids }, kaart, () => true, frigo);
    return { kopen: r.hoeveelheid, al, nodig: nodigVoorRegel(r.ids, al, nodig) };
  });
}

describe('WEEK-396: nodig en al in huis', () => {
  test('melding van de eigenaar: twee gerechten van 600 g, 500 g in huis', () => {
    assert.deepEqual(regels([dag('maandag', 600), dag('dinsdag', 600)], [inHuis(500)]), [
      { kopen: 100, al: { soort: 'hoeveelheid', hoeveelheid: 500, eenheid: 'g' }, nodig: 600 },
      { kopen: 600, al: undefined, nodig: undefined }, // afspraak: bij het tweede gerecht staat niets
    ]);
  });
  test('het eerste gerecht volledig in huis: enkel het tweede op de lijst, met de rest van de voorraad', () => {
    assert.deepEqual(regels([dag('maandag', 100), dag('dinsdag', 600)], [inHuis(500)]), [
      { kopen: 200, al: { soort: 'hoeveelheid', hoeveelheid: 400, eenheid: 'g' }, nodig: 600 },
    ]);
  });
  test('weergave per categorie: samengeteld, en nodig = kopen + in huis', () => {
    assert.deepEqual(regels([dag('maandag', 600), dag('dinsdag', 600)], [inHuis(500)], true), [
      { kopen: 700, al: { soort: 'hoeveelheid', hoeveelheid: 500, eenheid: 'g' }, nodig: 1200 },
    ]);
  });
  test('regressie: niets in huis → geen tekst; zelf toegevoegd of onbekende hoeveelheid → de korte tekst', () => {
    assert.deepEqual(regels([dag('maandag', 600)], []), [{ kopen: 600, al: undefined, nodig: undefined }]);
    const nodig = nodigPerGerecht([dag('maandag', 600)], 'p');
    assert.equal(nodigVoorRegel(['los-1'], { soort: 'hoeveelheid', hoeveelheid: 500, eenheid: 'g' }, nodig), undefined);
    assert.equal(nodigVoorRegel([...nodig.keys()], { soort: 'iets' }, nodig), undefined);
    assert.equal(nodigVoorRegel([], { soort: 'hoeveelheid', hoeveelheid: 500, eenheid: 'g' }, nodig), undefined);
  });
  test('nooit "nodig" als er evenveel of meer in huis is dan nodig', () => {
    const nodig = nodigPerGerecht([dag('maandag', 500)], 'p');
    assert.equal(nodigVoorRegel([...nodig.keys()], { soort: 'hoeveelheid', hoeveelheid: 500, eenheid: 'g' }, nodig), undefined);
  });
  test('afbreken kan enkel na de komma', () => {
    assert.equal(breekNaKomma('600 g nodig, 500 g al in huis'), '600\u00a0g\u00a0nodig, 500\u00a0g\u00a0al\u00a0in\u00a0huis');
    assert.equal(breekNaKomma('1,5 kg nodig, 1 kg al in huis').split(' ').length, 2, 'een decimale komma telt niet');
  });
  test('de tekst in de vier talen', () => {
    const tekst = (taal: Taal) => vertaal(taal, 'lijst.nodigInHuis').replace('{nodig}', hoeveelheidTekst(taal, 600, 'g')).replace('{hoeveelheid}', hoeveelheidTekst(taal, 500, 'g'));
    assert.equal(tekst('nl'), '600 g nodig, 500 g al in huis');
    assert.equal(tekst('fr'), 'Il faut 600 g, 500 g déjà à la maison');
    assert.equal(tekst('de'), '600 g nötig, 500 g schon zu Hause');
    assert.equal(tekst('en'), '600 g needed, 500 g already at home');
  });
});
