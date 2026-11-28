// WEEK-343: Vlaams (winkel-Vlaams) in plaats van Nederlands, en de oude Nederlandse woorden blijven herkend.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INGREDIENTEN_DB } from '@/data/ingredienten.gegenereerd';
import { dbCodeVanNaam, OUDE_NAMEN } from '@/data/ingredienten';
import { koppelIngredient } from './receptLink';

const NEDERLANDS = /(knoflook|sperziebon|stamppot|taugé|doperwt|kipfilet|kipgehakt|kipdij|hutspot|witlof|rundergehakt|winterpeen|koekenpan|hagelslag|zilvervlies|\bkun je\b|\bkunt\b|\bkwark\b)/i;

describe('WEEK-343: geen Nederlandse woorden in de Nederlandse teksten', () => {
  it('schermteksten van de app', () => {
    const regels = readFileSync('src/i18n/vertalingen/nl.ts', 'utf8').split(/\r?\n/).filter((r) => NEDERLANDS.test(r));
    assert.deepEqual(regels, []);
  });
  it('namen van de ingrediënten', () => {
    const fout = Object.entries(INGREDIENTEN_DB).filter(([, [, , namen]]) => NEDERLANDS.test(namen[0])).map(([c, [, , n]]) => `${c}: ${n[0]}`);
    assert.deepEqual(fout, []);
  });
});

describe('WEEK-343: de oude namen worden nog herkend', () => {
  it('bij het inlezen van een recept (Nederlandse website)', () => {
    const verwacht: Record<string, string> = { knoflook: 'knoflook', knoflookteentjes: 'knoflook', sperziebonen: 'sperziebonen', doperwten: 'doperwten', kipfilets: 'kipfilet', taugé: 'tauge', kwark: 'kwark', witlof: 'witlof', zilvervliesrijst: 'volkorenrijst' };
    for (const [naam, code] of Object.entries(verwacht)) assert.equal(koppelIngredient(naam, ['nl'])?.code, code, naam);
  });
  it('de Vlaamse namen ook', () => {
    const verwacht: Record<string, string> = { look: 'knoflook', 'groene boontjes': 'sperziebonen', boontjes: 'sperziebonen', erwtjes: 'doperwten', kippenfilet: 'kipfilet', sojascheuten: 'tauge', 'platte kaas': 'kwark', witloof: 'witlof' };
    for (const [naam, code] of Object.entries(verwacht)) assert.equal(koppelIngredient(naam, ['nl'])?.code, code, naam);
  });
  it('bij een product In huis (naam → ingrediënt)', () => {
    for (const [naam, code] of OUDE_NAMEN) assert.equal(dbCodeVanNaam(naam), code, naam);
    assert.equal(dbCodeVanNaam('look'), 'knoflook');
  });
  it('negatief: sojaboontjes zijn geen groene boontjes', () => {
    assert.notEqual(koppelIngredient('verse sojaboontjes', ['nl'])?.code, 'sperziebonen');
  });
});
