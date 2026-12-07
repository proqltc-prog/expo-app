// WEEK-387 (afspraak eigenaar): beoordelen kan enkel via Gekookt (weekmenu of bereiding). De vraag komt telkens terug,
// ook als het gezin al sterren gaf (dan staan ze ingevuld). Geen knop Beoordeel meer (vervangt WEEK-376) en geen
// sterren meer aanpassen door op de kaart te tikken.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sterrenNaKoken } from './beoordeling';
import { TALEN, VERTALINGEN } from '@/i18n';

const lees = (...p: string[]) => readFileSync(join(__dirname, '..', '..', ...p), 'utf8');

describe('WEEK-387: de sterrenvraag na Gekookt', () => {
  test('na Gekookt van een gerecht van de app: altijd de vraag', () => {
    assert.equal(sterrenNaKoken({ gedaan: true, recept: { id: 'db-7' } }), 7);
  });
  test('regressie WEEK-316: niet bij terugzetten, niet voor eigen gerechten, niet zonder dag', () => {
    assert.equal(sterrenNaKoken({ gedaan: false, recept: { id: 'db-7' } }), undefined);
    assert.equal(sterrenNaKoken({ recept: { id: 'db-7' } }), undefined);
    assert.equal(sterrenNaKoken({ gedaan: true, recept: { id: 'eigen:mwqhqh2432d' } }), undefined);
    assert.equal(sterrenNaKoken(undefined), undefined);
  });
  test('weekmenu en bereiding gebruiken dezelfde regel na Gekookt (WEEK-333)', () => {
    assert.match(lees('app', 'index.tsx'), /const receptId = sterrenNaKoken\(dag\);/);
    assert.match(lees('app', 'bereiding.tsx'), /const receptId = sterrenNaKoken\(gekookt\);/);
  });
  test('het venster toont de huidige sterren van het gezin', () => {
    for (const scherm of ['index.tsx', 'bereiding.tsx'])
      assert.match(lees('app', scherm), /beoordeling=\{beoordelingen\.find\(\(b\) => b\.receptId === sterrenVoor\?\.receptId\)\}/, scherm);
  });
});

describe('WEEK-387: geen andere manieren om te beoordelen', () => {
  const index = lees('app', 'index.tsx');
  const bereiding = lees('app', 'bereiding.tsx');
  test('geen knop Beoordeel meer op het weekmenu', () => {
    assert.doesNotMatch(index, /planning\.beoordeel'|nogTeBeoordelen|beoordeelKnop/);
    for (const taal of TALEN) {
      assert.equal((VERTALINGEN[taal] as Record<string, string>)['planning.beoordeel'], undefined, taal);
      assert.equal((VERTALINGEN[taal] as Record<string, string>)['planning.beoordeelLabel'], undefined, taal);
    }
  });
  test('de sterren op de kaart zijn geen knop', () => {
    const sterren = index.slice(index.indexOf('sterrenOpKaart(recept.id, beoordelingen)'), index.indexOf('</View>', index.indexOf('style={s.sterren}')));
    assert.doesNotMatch(sterren, /Pressable|onPress|setSterrenVoor/);
    assert.match(sterren, /style=\{s\.sterren\} accessible accessibilityLabel=/);
  });
  test('de sterrenvraag opent in het weekmenu enkel na Gekookt', () => {
    const opens = index.match(/setSterrenVoor\(\{/g) ?? [];
    assert.equal(opens.length, 1);
  });
  test('de bereiding van een gerecht dat al gekookt is, opent geen sterrenvraag meer', () => {
    assert.doesNotMatch(bereiding, /sterrenNaBereiding|teBeoordelen/);
    const opens = bereiding.match(/setSterrenVoor\(\{/g) ?? [];
    assert.equal(opens.length, 1);
  });
});
