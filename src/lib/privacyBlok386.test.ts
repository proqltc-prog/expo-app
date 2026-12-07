// WEEK-386: de toestemming voor anonieme prijsgegevens staat als blok Privacy onderaan het gezinsprofiel,
// met een korte, algemene uitleg (geen verkoop, geen lange lijsten).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TALEN, VERTALINGEN } from '@/i18n';

const root = join(__dirname, '..', '..');
const bron = (pad: string) => readFileSync(join(root, pad), 'utf8');
const tekst = (taal: (typeof TALEN)[number], k: string) => (VERTALINGEN[taal] as Record<string, string>)[k];

describe('WEEK-386: blok Privacy in het gezinsprofiel', () => {
  const profiel = bron('app/profiel.tsx');
  it('staat onderaan, na Account, en heet Privacy', () => {
    const account = profiel.indexOf("titel={t('profiel.account')}");
    const privacy = profiel.indexOf("titel={t('statistiek.profielTitel')}");
    assert.ok(account > 0 && privacy > account, 'Privacy na Account');
    for (const k of ['profiel.taal', 'profiel.gezin', 'profiel.adres']) assert.ok(profiel.indexOf(`titel={t('${k}')}`) < privacy, k);
    assert.equal(tekst('nl', 'statistiek.profielTitel'), 'Privacy');
    assert.equal(tekst('en', 'statistiek.profielTitel'), 'Privacy');
    assert.equal(tekst('fr', 'statistiek.profielTitel'), 'Confidentialité');
    assert.equal(tekst('de', 'statistiek.profielTitel'), 'Datenschutz');
  });
  it('regressie WEEK-359: de schakelaar om toestemming in te trekken blijft, met de uitleg en de opmerking over verwijderen', () => {
    assert.match(profiel, /<Switch[\s\S]*?value=\{statistiek === 'ja'\}/);
    assert.match(profiel, /<StatistiekUitleg metVerwijderen \/>/);
    assert.match(bron('src/ui/toestemmingVraag.tsx'), /<StatistiekUitleg \/>/);
  });
});

describe('WEEK-386: korte, algemene uitleg', () => {
  it('elke tekst bestaat in elke taal', () => {
    for (const taal of TALEN)
      for (const k of ['statistiek.titel', 'statistiek.kort', 'statistiek.doel', 'statistiek.verwijderd', 'statistiek.privacy', 'statistiek.profielSchakelaar'])
        assert.ok(tekst(taal, k)?.trim(), `${taal}: ${k}`);
  });
  it('algemene doeleinden: marktonderzoek, prijzen vergelijken, producten terugvinden', () => {
    assert.equal(tekst('nl', 'statistiek.doel'), 'We gebruiken ze voor algemene doeleinden, zoals marktonderzoek, prijzen vergelijken en producten makkelijker terugvinden.');
    assert.match(tekst('en', 'statistiek.doel'), /market research/);
    assert.match(tekst('fr', 'statistiek.doel'), /études de marché/);
    assert.match(tekst('de', 'statistiek.doel'), /Marktforschung/);
  });
  it('niet over verkopen, en niet meer specifiek over prijzen in België', () => {
    for (const taal of TALEN)
      for (const [k, v] of Object.entries(VERTALINGEN[taal] as Record<string, string>))
        if (k.startsWith('statistiek.')) assert.doesNotMatch(v, /verkocht|verkoop|sold|vendu|verkauft|Belgi/i, `${taal}: ${k}`);
  });
  it('kort: geen lange lijsten meer (Meer weten weg)', () => {
    for (const taal of TALEN)
      for (const k of ['statistiek.meer', 'statistiek.bewaardKop', 'statistiek.nooitKop', 'statistiek.waarom', 'statistiek.nooit.jij', 'statistiek.bewaard.winkel'])
        assert.equal(tekst(taal, k), undefined, `${taal}: ${k}`);
    for (const taal of TALEN) assert.ok(tekst(taal, 'statistiek.kort').length + tekst(taal, 'statistiek.doel').length <= 320, taal);
  });
  it('wie zijn gegevens laat verwijderen, weet dat de anonieme kasticketgegevens blijven', () => {
    assert.match(tekst('nl', 'statistiek.verwijderd'), /blijven deze anonieme kasticketgegevens bewaard/);
    assert.match(tekst('en', 'statistiek.verwijderd'), /is kept/);
  });
});
