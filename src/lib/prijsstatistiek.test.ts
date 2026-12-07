import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { leesToestemming, magMeetellen, statistiekVelden, vraagToestemmingNu } from '@/lib/prijsstatistiek';
import { VERTALINGEN as vertalingen } from '@/i18n';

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

  test('wat de app meestuurt: enkel of er toestemming is (WEEK-361: geen postcode van het gezin)', () => {
    assert.deepEqual(statistiekVelden(undefined), {});
    assert.deepEqual(statistiekVelden('nee'), {});
    assert.deepEqual(statistiekVelden('ja'), { statistiek: true });
  });
});

describe('geen postcode van het gezin in de prijsstatistiek (WEEK-361)', () => {
  const root = join(__dirname, '..', '..');
  const lees = (...pad: string[]) => readFileSync(join(root, ...pad), 'utf8');

  test('de app leest het gezinsprofiel niet meer om een kasticket te laten lezen', () => {
    const opslag = lees('src', 'opslag', 'kasticket.ts');
    assert.doesNotMatch(opslag, /laadProfiel|postcode/);
  });

  test('de functie kasticket stuurt geen gezinspostcode door, ook niet als een oudere app ze meestuurt', () => {
    const functie = lees('supabase', 'functions', 'kasticket', 'index.ts');
    assert.doesNotMatch(functie, /gezin_postcode/);
    assert.doesNotMatch(functie, /statistiek\.postcode/);
    // regressie: de plaats van de winkel blijft wel mee
    assert.match(functie, /winkel_postcode: tekst\(ticket\.winkelPostcode, 4\)/);
    assert.match(functie, /winkel_gemeente: tekst\(ticket\.winkelGemeente, 60\)/);
  });

  test('de databank heeft geen kolom gezin_postcode meer en de bewaarfunctie gebruikt ze niet', () => {
    const migratie = lees('supabase', 'migrations', '20261129160000_week361_zonder_gezinspostcode.sql');
    assert.match(migratie, /alter table marktdata\.kasticket drop column if exists gezin_postcode;/);
    const functie = migratie.slice(migratie.indexOf('create or replace function'), migratie.lastIndexOf('alter table'));
    assert.doesNotMatch(functie, /gezin_postcode|gp/);
    assert.match(functie, /marktdata\.provincie\(wp\)/);
  });

  test('de uitleg in elke taal vermeldt geen postcode van het gezin meer, wel dat we niet bewaren waar je woont', () => {
    for (const [taal, tekst] of Object.entries(vertalingen)) {
      assert.equal((tekst as Record<string, string>)['statistiek.bewaard.postcode'], undefined, taal);
    }
    // WEEK-386: de korte uitleg zegt dat we nooit je adres bewaren.
    assert.match(vertalingen.nl['statistiek.kort'], /Nooit je naam, adres/);
    assert.match(vertalingen.en['statistiek.kort'], /Never your name, address/);
    assert.match(vertalingen.fr['statistiek.kort'], /Jamais votre nom, votre adresse/);
    assert.match(vertalingen.de['statistiek.kort'], /deine Adresse/);
    for (const tekst of Object.values(vertalingen)) assert.doesNotMatch((tekst as Record<string, string>)['statistiek.kort'], /postcode|code postal|Postleitzahl/i);
  });
});
