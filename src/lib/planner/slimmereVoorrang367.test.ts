// WEEK-367: de voorrang voor wat in huis ligt kijkt naar de hoeveelheid en geeft bederfbare producten die al lang in
// huis liggen geen extra gewicht meer (analyse gezinsruimte, 29/11/2026: 80 g crème fraîche woog even zwaar als 190 g).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { FrigoItem } from '@/lib/frigo';
import { BEDERFBAAR_MAX_DAGEN, genoegInHuis, inHuisScore, ouderdomBonus } from '@/lib/planner/frigovoorrang';

const NU = new Date('2026-11-29T16:00:00.000Z');
const dagenGeleden = (d: number) => new Date(NU.getTime() - d * 86400000).toISOString();
const product = (code: string, hoeveelheid: number | undefined, eenheid: string, dagen = 0): FrigoItem => ({
  id: `${code}-${hoeveelheid}`, naam: code, code, bron: 'planner', ...(hoeveelheid !== undefined ? { hoeveelheid } : {}), eenheid, afdeling: 'overig', toegevoegdOp: dagenGeleden(dagen),
});
const creme = { naam: 'crème fraîche', code: 'creme_fraiche', hoeveelheid: 190, eenheid: 'g' };

describe('hoeveelheid in huis telt mee (WEEK-367)', () => {
  test('genoeg in huis: volledig gewicht', () => {
    assert.equal(genoegInHuis(creme, [product('creme_fraiche', 200, 'g')]), 1);
  });

  test('een deel in huis: minder gewicht, maar nooit nul', () => {
    const deel = genoegInHuis(creme, [product('creme_fraiche', 80, 'g')]);
    assert.ok(deel > 0.25 && deel < 0.6, String(deel));
  });

  test('verschillende eenheden worden omgerekend (kg ↔ g) en meerdere producten opgeteld', () => {
    assert.equal(genoegInHuis(creme, [product('creme_fraiche', 0.1, 'kg'), product('creme_fraiche', 90, 'g')]), 1);
  });

  test('hoeveelheid onbekend of niet om te rekenen: telt volledig, zoals vroeger', () => {
    assert.equal(genoegInHuis(creme, [product('creme_fraiche', undefined, 'g')]), 1);
    assert.equal(genoegInHuis({ ...creme, hoeveelheid: undefined }, [product('creme_fraiche', 10, 'g')]), 1);
  });

  test('een gerecht met 80 g van 190 g scoort lager dan met genoeg in huis', () => {
    const weinig = inHuisScore([creme], [product('creme_fraiche', 80, 'g')], NU);
    const genoeg = inHuisScore([creme], [product('creme_fraiche', 250, 'g')], NU);
    assert.ok(weinig < genoeg);
  });
});

describe('bederfbare producten die al lang in huis liggen (WEEK-367)', () => {
  test('zuivel na meer dan 10 dagen: geen extra gewicht meer', () => {
    assert.equal(ouderdomBonus(creme, BEDERFBAAR_MAX_DAGEN + 5), 1);
  });

  test('zuivel van een week oud: wat extra gewicht (snel opmaken)', () => {
    assert.ok(ouderdomBonus(creme, 7) > 1);
  });

  test('regressie: wat niet bederft (rijst, linzen) krijgt nog altijd tot +50% na 14 dagen', () => {
    assert.equal(ouderdomBonus({ naam: 'linzen', code: 'linzen' }, 30), 1.5);
    assert.equal(ouderdomBonus({ naam: 'rijst', code: 'rijst_basmati' }, 0), 1);
  });

  test('regressie: een houdbaarheidsdatum die bijna verloopt, geeft nog altijd voorrang', () => {
    const vervalt: FrigoItem = { ...product('creme_fraiche', 250, 'g', 2), houdbaarTot: new Date(NU.getTime() + 86400000).toISOString().slice(0, 10) };
    assert.ok(inHuisScore([creme], [vervalt], NU) > inHuisScore([creme], [product('creme_fraiche', 250, 'g', 2)], NU));
  });
});
