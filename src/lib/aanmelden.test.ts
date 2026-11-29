import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AANBIEDERS, aanmeldWijze, isAlGekoppeld, leesTokensUitUrl, terugkeerAdres, terugkeerMetFout } from '@/lib/aanmelden';
import { VERTALINGEN } from '@/i18n';

describe('aanmelden (WEEK-166, WEEK-185, WEEK-225)', () => {
  test('het aanmeldscherm biedt enkel Google aan (WEEK-225, WEEK-362)', () => {
    assert.deepEqual(AANBIEDERS, ['google']);
  });

  test('een anoniem toestel koppelt zijn gegevens aan het account', () => {
    assert.equal(aanmeldWijze(true), 'koppelen');
  });

  test('een toestel zonder anonieme sessie logt in op een bestaand account', () => {
    assert.equal(aanmeldWijze(false), 'inloggen');
  });

  test('op het web keert de aanbieder terug naar de tussenpagina aangemeld onder het basispad (WEEK-230, WEEK-231)', () => {
    assert.equal(terugkeerAdres('web', 'https://proqltc-prog.github.io', '/expo-app'), 'https://proqltc-prog.github.io/expo-app/aangemeld');
    assert.equal(terugkeerAdres('web', 'https://proqltc-prog.github.io', '/expo-app/'), 'https://proqltc-prog.github.io/expo-app/aangemeld');
    assert.equal(terugkeerAdres('web', 'https://proqltc-prog.github.io', 'expo-app'), 'https://proqltc-prog.github.io/expo-app/aangemeld');
  });

  test('regressie: zonder basispad (lokaal testen) onder de wortel van de site, nooit de pagina /welkom', () => {
    assert.equal(terugkeerAdres('web', 'http://localhost:8081'), 'http://localhost:8081/aangemeld');
    assert.equal(terugkeerAdres('web', 'http://localhost:8081', ''), 'http://localhost:8081/aangemeld');
    assert.ok(!terugkeerAdres('web', 'https://proqltc-prog.github.io', '/expo-app').includes('welkom'));
  });

  test('in de app keert de aanbieder terug naar de tussenpagina via het app-schema famenu (valt onder famenu://** in Supabase)', () => {
    assert.equal(terugkeerAdres('native'), 'famenu://aangemeld');
  });

  test('een foutmelding in het terugkeeradres wordt herkend', () => {
    assert.equal(terugkeerMetFout('https://x/expo-app/aangemeld#error=access_denied&error_description=x'), true);
    assert.equal(terugkeerMetFout('https://x/expo-app/aangemeld?error_code=identity_already_exists'), true);
    assert.equal(terugkeerMetFout('https://x/expo-app/aangemeld#access_token=a&refresh_token=r'), false);
    assert.equal(terugkeerMetFout('famenu://aangemeld'), false);
  });

  test('access- en refreshtoken uit het fragment', () => {
    assert.deepEqual(leesTokensUitUrl('famenu://#access_token=a&refresh_token=r'), { accessToken: 'a', refreshToken: 'r' });
  });

  test('zonder fragment, of zonder beide tokens, geen tokens', () => {
    assert.equal(leesTokensUitUrl('famenu://'), null);
    assert.equal(leesTokensUitUrl('famenu://#access_token=a'), null);
  });
});

describe('WEEK-323: Google-account al gekoppeld aan een andere gebruiker', () => {
  test('herkent de fout in het fragment of in de query', () => {
    assert.equal(isAlGekoppeld('famenu://aangemeld#error=server_error&error_code=identity_already_exists&error_description=x'), true);
    assert.equal(isAlGekoppeld('https://proqltc-prog.github.io/expo-app/aangemeld?error=x&error_code=identity_already_exists'), true);
  });
  test('regressie: een gewone terugkeer of een andere fout is geen al-gekoppeld', () => {
    assert.equal(isAlGekoppeld('famenu://aangemeld#access_token=a&refresh_token=b'), false);
    assert.equal(isAlGekoppeld('famenu://aangemeld#error=access_denied&error_code=otp_expired'), false);
    assert.equal(isAlGekoppeld('famenu://aangemeld'), false);
  });
});

describe('geen aanmelden met e-mail, Apple of Facebook meer (WEEK-362)', () => {
  const root = join(__dirname, '..', '..');
  const welkom = readFileSync(join(root, 'app', 'welkom.tsx'), 'utf8');
  const opslag = readFileSync(join(root, 'src', 'opslag', 'aanmelden.ts'), 'utf8');

  test('het aanmeldscherm heeft geen e-mailstap en geen knoppen voor Apple of Facebook', () => {
    assert.doesNotMatch(welkom, /logo-apple|logo-facebook|stuurAanmeldMail|'mail'|TextInput/);
  });

  test('de app verstuurt geen aanmeldmail meer', () => {
    assert.doesNotMatch(opslag, /signInWithOtp|stuurAanmeldMail/);
  });

  test('de teksten voor e-mail, Apple en Facebook zijn weg in alle talen', () => {
    for (const [taal, tekst] of Object.entries(VERTALINGEN)) {
      for (const k of ['aanmelden.metApple', 'aanmelden.metFacebook', 'aanmelden.metMail', 'aanmelden.mailTitel', 'aanmelden.mailVeld']) {
        assert.equal((tekst as Record<string, string>)[k], undefined, `${taal}: ${k}`);
      }
    }
  });

  test('regressie: aanmelden met Google en verder zonder account blijven op het scherm', () => {
    assert.match(welkom, /AANBIEDERS\.map/);
    assert.match(welkom, /metAanbieder\(aanbieder\)/);
    assert.match(welkom, /onPress=\{verderZonder\}/);
    for (const tekst of Object.values(VERTALINGEN)) {
      assert.ok((tekst as Record<string, string>)['aanmelden.metGoogle']);
      assert.ok((tekst as Record<string, string>)['welkom.alternatief']);
    }
  });
});
