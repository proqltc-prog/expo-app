import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRIVACY_URL, verwijderUrl } from './privacy';

describe('WEEK-324: account en gegevens laten verwijderen', () => {
  test('de link wijst naar het juiste deel van het privacybeleid', () => {
    assert.equal(verwijderUrl('nl'), `${PRIVACY_URL}#verwijderen`);
    assert.equal(verwijderUrl('fr'), `${PRIVACY_URL}#delete`);
    assert.equal(verwijderUrl('en'), `${PRIVACY_URL}#delete`);
  });
  test('regressie: het privacybeleid heeft beide ankers en is versie 6 of later', () => {
    const md = readFileSync(join(__dirname, '..', '..', 'store', 'privacybeleid.md'), 'utf8');
    assert.ok(md.includes('{#verwijderen}'));
    assert.ok(md.includes('{#delete}'));
    assert.match(md, /Versie (\d+)/);
    assert.ok(Number(/Versie (\d+)/.exec(md)![1]) >= 6);
  });
});

describe('WEEK-359: privacybeleid en prijsstatistieken', () => {
  const md = readFileSync(join(__dirname, '..', '..', 'store', 'privacybeleid.md'), 'utf8');
  test('versie 7 of later', () => {
    assert.ok(Number(/Versie (\d+)/.exec(md)![1]) >= 7);
  });
  test('vermeldt de toestemming, wat bewaard wordt, de verkoop, de bewaartermijn en wat nooit bewaard wordt (nl en en)', () => {
    for (const woord of ['toestemming', 'kasticket', 'verkocht', '3 jaar', 'klantenkaart', 'betaalgegevens', 'gratis versie van Gemini']) {
      assert.ok(md.includes(woord), `nl mist "${woord}"`);
    }
    for (const woord of ['consent', 'receipt', 'sold', '3 years', 'loyalty card', 'payment details', 'free version of Gemini']) {
      assert.ok(md.includes(woord), `en mist "${woord}"`);
    }
  });
  test('negatief: geen oude zin dat er nooit gegevens verkocht worden of dat de foto nergens bewaard wordt', () => {
    assert.ok(!md.includes('- Geen verkoop van gegevens.'));
    assert.ok(!md.includes('De foto wordt nergens bewaard.'));
  });
});
