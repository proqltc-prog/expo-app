// WEEK-374: het weekmenu kiest gerechten waarvoor je het minst moet kopen: naast wat uit huis gebruikt wordt, telt ook
// welk deel van het gerecht al in huis ligt. Simulatie met de voorraad van een gezin (40 rondes): nog te kopen per gerecht
// 5,5 → 4,1 hoofdingrediënten.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { FrigoItem } from '@/lib/frigo';
import { inHuisDekking, inHuisKeuzeScore, inHuisScore } from '@/lib/planner/frigovoorrang';

const NU = new Date('2026-11-29T18:00:00.000Z');
const inHuis = (code: string, hoeveelheid = 1000, eenheid = 'g'): FrigoItem => ({ id: code, naam: code, code, bron: 'planner', hoeveelheid, eenheid, afdeling: 'overig', toegevoegdOp: NU.toISOString() });
const ing = (code: string, hoeveelheid = 100, eenheid = 'g') => ({ naam: code, code, hoeveelheid, eenheid });

describe('minst te kopen (WEEK-374)', () => {
  test('alles in huis: dekking 1; niets in huis: 0', () => {
    const gerecht = [ing('linzen'), ing('rijst')];
    assert.equal(inHuisDekking(gerecht, [inHuis('linzen'), inHuis('rijst')]), 1);
    assert.equal(inHuisDekking(gerecht, []), 0);
  });

  test('zout, olie en specerijen tellen niet mee in het deel', () => {
    const gerecht = [ing('linzen'), ing('olijfolie', 15, 'ml'), ing('zout', 2), ing('komijn', 3)];
    assert.equal(inHuisDekking(gerecht, [inHuis('linzen')]), 1);
  });

  test('een restje telt gedeeltelijk', () => {
    const d = inHuisDekking([ing('linzen', 200)], [inHuis('linzen', 100)]);
    assert.ok(d > 0.4 && d < 0.6, String(d));
  });

  test('een klein gerecht dat bijna volledig in huis ligt, wint van een groot gerecht met evenveel producten uit huis', () => {
    const frigo = ['linzen', 'rijst', 'spinazie'].map((c) => inHuis(c));
    const klein = [ing('linzen'), ing('rijst'), ing('spinazie'), ing('kokosmelk', 200, 'ml')];
    const groot = [ing('linzen'), ing('rijst'), ing('spinazie'), ing('kipfilet'), ing('paprika', 1, 'stuk'), ing('courgette'), ing('aubergine'), ing('tomaat', 2, 'stuk')];
    const k = inHuisKeuzeScore(inHuisScore(klein, frigo, NU), inHuisDekking(klein, frigo));
    const g = inHuisKeuzeScore(inHuisScore(groot, frigo, NU), inHuisDekking(groot, frigo));
    assert.ok(k > g, `${k} > ${g}`);
  });

  test('wat een ander gerecht van de week al opmaakt, telt niet als in huis', () => {
    const gerecht = [ing('linzen'), ing('kipfilet')];
    assert.equal(inHuisDekking(gerecht, [inHuis('linzen'), inHuis('kipfilet')], new Set(['linzen'])), 0.5);
  });

  test('regressie: boter en melk in huis maken een gerecht niet "bijna volledig in huis"', () => {
    const gerecht = [ing('pasta_spaghetti'), ing('kaas_parmezaan', 50), ing('boter', 10), ing('melk', 100, 'ml')];
    assert.equal(inHuisDekking(gerecht, [inHuis('boter'), inHuis('melk', 2000, 'ml')]), 0);
  });

  test('zonder dekking blijft de score gelijk; volledig in huis telt dubbel', () => {
    assert.equal(inHuisKeuzeScore(3, 0), 3);
    assert.equal(inHuisKeuzeScore(3, 1), 6);
  });
});
