import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { leesToestemming, magMeetellen, postcodeVoorStatistiek, statistiekVelden, vraagToestemmingNu } from '@/lib/prijsstatistiek';

describe('toestemming voor anonieme prijsstatistieken (WEEK-359)', () => {
  test('enkel "ja" of "nee" telt als antwoord', () => {
    assert.equal(leesToestemming('ja'), 'ja');
    assert.equal(leesToestemming('nee'), 'nee');
    assert.equal(leesToestemming(null), undefined);
    assert.equal(leesToestemming('true'), undefined);
    assert.equal(leesToestemming(true), undefined);
  });

  test('de vraag komt één keer, na het welkomstscherm', () => {
    assert.equal(vraagToestemmingNu(undefined, '/', true), true);
    assert.equal(vraagToestemmingNu(undefined, '/welkom', true), false, 'niet tijdens het welkomstscherm');
    assert.equal(vraagToestemmingNu(undefined, '/', false), false, 'niet vóór de taal gekozen is');
    assert.equal(vraagToestemmingNu('ja', '/', true), false, 'niet opnieuw na een antwoord');
    assert.equal(vraagToestemmingNu('nee', '/frigo', true), false, 'ook niet na "nee"');
  });

  test('zonder uitdrukkelijk "ja" telt niets mee (ook niet zonder antwoord)', () => {
    assert.equal(magMeetellen('ja'), true);
    assert.equal(magMeetellen('nee'), false);
    assert.equal(magMeetellen(undefined), false);
  });

  test('enkel een Belgische postcode van 4 cijfers', () => {
    assert.equal(postcodeVoorStatistiek('9000'), '9000');
    assert.equal(postcodeVoorStatistiek(' 1000 '), '1000');
    assert.equal(postcodeVoorStatistiek('0900'), undefined);
    assert.equal(postcodeVoorStatistiek('90000'), undefined);
    assert.equal(postcodeVoorStatistiek('Gent'), undefined);
    assert.equal(postcodeVoorStatistiek(undefined), undefined);
  });

  test('wat de app meestuurt: enkel met toestemming, en dan enkel de postcode', () => {
    assert.deepEqual(statistiekVelden(undefined, '9000'), {});
    assert.deepEqual(statistiekVelden('nee', '9000'), {});
    assert.deepEqual(statistiekVelden('ja', '9000'), { statistiek: { postcode: '9000' } });
    assert.deepEqual(statistiekVelden('ja', 'onbekend'), { statistiek: {} });
    // Geen gebruiker, geen gezin, geen namen: enkel deze sleutels.
    assert.deepEqual(Object.keys(statistiekVelden('ja', '9000').statistiek ?? {}), ['postcode']);
  });
});
