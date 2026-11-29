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

describe('WEEK-361: privacybeleid zonder postcode van het gezin', () => {
  const md = readFileSync(join(__dirname, '..', '..', 'store', 'privacybeleid.md'), 'utf8');
  const html = readFileSync(join(__dirname, '..', '..', 'docs', 'privacybeleid', 'index.html'), 'utf8');
  test('versie 8 of later, ook in de gepubliceerde pagina', () => {
    assert.ok(Number(/Versie (\d+)/.exec(md)![1]) >= 8);
    assert.ok(Number(/Versie (\d+)/.exec(html)![1]) >= 8);
  });
  test('de prijsstatistiek bewaart geen postcode van het gezin (nl en en)', () => {
    for (const tekst of [md, html]) {
      assert.ok(!tekst.includes('postcode van je gezin'));
      assert.ok(!/family(&#39;|'|’)s postcode/.test(tekst));
    }
    assert.ok(md.includes('woonplaats of postcode'));
    assert.ok(md.includes('place of residence or postcode'));
  });
});
