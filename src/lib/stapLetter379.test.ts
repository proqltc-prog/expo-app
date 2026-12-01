import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { geschaald, STAP_KORT, STAP_LETTER, STAP_LETTER_MIN, stapLetter, TEKST_STANDEN } from './tekstgrootte';

describe('WEEK-379: lange stap past beter in het kader', () => {
  it('korte stap: de gewone letter, zoals vroeger (21 / 31)', () => {
    assert.deepEqual(stapLetter(80, 0), { grootte: 21, regel: 31 });
    assert.equal(stapLetter(STAP_KORT, 0).grootte, STAP_LETTER);
  });
  it('langer = kleiner, geleidelijk', () => {
    const a = stapLetter(220, 0).grootte;
    const b = stapLetter(260, 0).grootte;
    assert.ok(a < STAP_LETTER && b <= a, `${a} ${b}`);
  });
  it('nooit onder de leesbare grens, ook niet bij een heel lange stap', () => {
    assert.equal(stapLetter(5000, 0).grootte, STAP_LETTER_MIN);
    assert.equal(stapLetter(1e9, 0).grootte, STAP_LETTER_MIN);
  });
  it('A−/A+ geldt daarbovenop: grotere stand = grotere letter, ook voor een lange stap', () => {
    for (let stand = 1; stand < TEKST_STANDEN.length; stand++) {
      assert.ok(stapLetter(80, stand).grootte > stapLetter(80, stand - 1).grootte);
      assert.ok(stapLetter(600, stand).grootte > stapLetter(600, stand - 1).grootte);
      assert.ok(stapLetter(600, stand).grootte >= geschaald(STAP_LETTER_MIN, stand));
    }
  });
  it('rare invoer (0, negatief, NaN) = gewone letter', () => {
    for (const n of [0, -5, NaN, Infinity]) assert.equal(stapLetter(n, 0).grootte, STAP_LETTER, String(n));
    assert.equal(stapLetter(80, 99).grootte, STAP_LETTER, 'onbekende stand = normaal');
  });
  it('regelhoogte groeit mee (altijd ruimer dan de letter)', () => {
    for (const n of [50, 250, 900]) for (const st of [0, 3]) {
      const l = stapLetter(n, st);
      assert.ok(l.regel > l.grootte);
    }
  });
  it('het scherm gebruikt stapLetter voor de stap', () => {
    const code = readFileSync(join(__dirname, '..', '..', 'app', 'bereiding.tsx'), 'utf8');
    assert.ok(code.includes('stapLetter('));
  });
});
