// WEEK-366: het label "♻ Al in huis" bij een gerecht toont weer welke ingrediënten in huis liggen (het bewaarde veld
// uitFrigo werd sinds de databankplanner niet meer ingevuld, dus het label verscheen nooit).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FrigoItem } from '@/lib/frigo';
import { AL_IN_HUIS_MAX, alInHuisNamen } from '@/lib/planner/frigovoorrang';

const OP = '2026-11-20T10:00:00.000Z';
const inHuis = (code: string, bron: FrigoItem['bron'] = 'planner'): FrigoItem => ({ id: code, naam: code, code, bron, hoeveelheid: 100, eenheid: 'g', afdeling: 'overig', toegevoegdOp: OP });
const ing = (code: string, naam = code) => ({ code, naam });
const gratin = [ing('prei'), ing('tempeh'), ing('creme_fraiche', 'crème fraîche'), ing('geitenkaas'), ing('olijfolie'), ing('zout'), ing('prei')];

describe('label "♻ Al in huis" (WEEK-366)', () => {
  test('toont de ingrediënten die in huis liggen, in de taal van het toestel', () => {
    const frigo = [inHuis('creme_fraiche'), inHuis('geitenkaas')];
    assert.deepEqual(alInHuisNamen(gratin, frigo, 'nl'), ['crème fraîche', 'geitenkaas']);
    assert.deepEqual(alInHuisNamen(gratin, frigo, 'fr'), ['crème fraîche', 'fromage de chèvre']);
  });

  test('niet olie, zout of specerijen: die sturen de keuze niet', () => {
    assert.deepEqual(alInHuisNamen(gratin, [inHuis('olijfolie'), inHuis('zout')], 'nl'), []);
  });

  test('elk ingrediënt één keer, en hoogstens het maximum', () => {
    const frigo = ['prei', 'tempeh', 'creme_fraiche', 'geitenkaas', 'aardappel', 'wortel'].map((c) => inHuis(c));
    const veel = [...gratin, ing('aardappel'), ing('wortel')];
    const namen = alInHuisNamen(veel, frigo, 'nl');
    assert.equal(namen.length, AL_IN_HUIS_MAX);
    assert.equal(new Set(namen).size, namen.length);
  });

  test('niets in huis: geen label', () => {
    assert.deepEqual(alInHuisNamen(gratin, [], 'nl'), []);
  });

  test('een herkend product dat je zelf intikte, telt ook ("Beurre" voor boter)', () => {
    const beurre: FrigoItem = { id: 'b', naam: 'Leeks', bron: 'los', afdeling: 'overig', toegevoegdOp: OP };
    assert.deepEqual(alInHuisNamen([ing('prei')], [beurre], 'nl'), ['prei']);
  });

  test('regressie: het weekmenu toont het label enkel bij een gerecht dat nog niet gekookt is', () => {
    const scherm = readFileSync(join(__dirname, '..', '..', '..', 'app', 'index.tsx'), 'utf8');
    assert.match(scherm, /const uitFrigo = gedaan \? \[\] : alInHuisNamen\(recept\.ingredienten, inHuis, taal\);/);
    assert.match(scherm, /bijWijziging\('frigo'/);
  });
});
