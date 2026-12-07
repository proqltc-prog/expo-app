import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KOP_RAND, kopRandRechts } from './kopRand';

describe('WEEK-385: rand van de ronde knoppen in een kop over een foto', () => {
  it('zonder schuifbalk (telefoon): even ver van de rand als de terugpijl links', () => {
    assert.equal(kopRandRechts(0), KOP_RAND);
    assert.equal(KOP_RAND, 16);
  });
  it('met een schuifbalk (web op de computer): de breedte komt erbij', () => {
    assert.equal(kopRandRechts(15), 31);
    assert.equal(kopRandRechts(16.6), 33);
  });
  it('vreemde metingen geven nooit een kleinere of absurde marge', () => {
    assert.equal(kopRandRechts(-3), 16);
    assert.equal(kopRandRechts(Number.NaN), 16);
    assert.equal(kopRandRechts(Infinity), 16);
    assert.equal(kopRandRechts(500), 56);
  });
});
