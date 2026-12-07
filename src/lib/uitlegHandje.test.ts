import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { handjeStap, leesGezien, metGezien, UITLEG_PAGINAS, type HandjeGebeurtenis, type HandjeToestand } from './uitlegHandje';

/** Speelt een reeks gebeurtenissen af; geeft de eindtoestand en hoe vaak "gezien" bewaard werd. */
function speel(gebeurtenissen: HandjeGebeurtenis[], start: HandjeToestand = 'laden') {
  let toestand = start;
  let bewaard = 0;
  const toonde: boolean[] = [];
  for (const g of gebeurtenissen) {
    const stap = handjeStap(toestand, g);
    toestand = stap.toestand;
    if (stap.bewaar) bewaard++;
    toonde.push(toestand === 'toont');
  }
  return { toestand, bewaard, ooitGetoond: toonde.some(Boolean) };
}

describe('WEEK-384: handje naar de uitleg (i), eenmalig per pagina', () => {
  it('eerste bezoek: het handje staat er meteen zodra gelezen is dat het nog niet gezien is', () => {
    assert.equal(handjeStap('laden', { soort: 'geladen', gezien: false, zichtbaar: true }).toestand, 'toont');
  });
  it('tik op (i): het handje verdwijnt en "gezien" wordt bewaard', () => {
    const r = speel([{ soort: 'geladen', gezien: false, zichtbaar: true }, { soort: 'tik' }]);
    assert.deepEqual([r.toestand, r.bewaard], ['klaar', 1]);
  });
  it('pagina verlaten (keuze A): het handje verdwijnt en "gezien" wordt bewaard', () => {
    const r = speel([{ soort: 'geladen', gezien: false, zichtbaar: true }, { soort: 'zichtbaar', zichtbaar: false }]);
    assert.deepEqual([r.toestand, r.bewaard], ['klaar', 1]);
  });
  it('terugkomen na het verlaten: geen handje meer', () => {
    const r = speel([
      { soort: 'geladen', gezien: false, zichtbaar: true },
      { soort: 'zichtbaar', zichtbaar: false },
      { soort: 'zichtbaar', zichtbaar: true },
    ]);
    assert.equal(r.toestand, 'klaar');
  });
  it('al gezien (ook na een update of herstart): nooit een handje, niets bewaard', () => {
    const r = speel([{ soort: 'geladen', gezien: true, zichtbaar: true }, { soort: 'zichtbaar', zichtbaar: true }, { soort: 'tik' }]);
    assert.deepEqual([r.toestand, r.bewaard, r.ooitGetoond], ['klaar', 0, false]);
  });
  it('blijft staan zolang je niet tikt en op de pagina blijft (zacht herhalen)', () => {
    const r = speel([{ soort: 'geladen', gezien: false, zichtbaar: true }, { soort: 'zichtbaar', zichtbaar: true }]);
    assert.deepEqual([r.toestand, r.bewaard], ['toont', 0]);
  });
  it('pagina niet zichtbaar bij het laden (bv. verborgen tabblad): wachten, tonen zodra je ze opent', () => {
    const r = speel([{ soort: 'geladen', gezien: false, zichtbaar: false }]);
    assert.equal(r.toestand, 'wacht');
    assert.equal(handjeStap('wacht', { soort: 'zichtbaar', zichtbaar: true }).toestand, 'toont');
  });
  it('nooit getoond en de pagina verdwijnt: niet bewaren, de volgende keer komt het handje nog', () => {
    assert.deepEqual(handjeStap('wacht', { soort: 'weg' }), { toestand: 'wacht', bewaar: false });
    assert.deepEqual(handjeStap('laden', { soort: 'weg' }), { toestand: 'laden', bewaar: false });
  });
  it('pagina verdwijnt terwijl het handje staat: bewaren', () => {
    assert.deepEqual(handjeStap('toont', { soort: 'weg' }), { toestand: 'klaar', bewaar: true });
  });
  it('onderbroken: app gesloten terwijl het handje stond (geen gebeurtenis meer) → de volgende opening opnieuw', () => {
    const eerste = speel([{ soort: 'geladen', gezien: false, zichtbaar: true }]);
    assert.equal(eerste.bewaard, 0);
    const tweede = speel([{ soort: 'geladen', gezien: false, zichtbaar: true }]);
    assert.equal(tweede.toestand, 'toont');
  });
  it('zelf op (i) tikken vóór het handje er was (nog aan het laden): ook gezien', () => {
    const r = speel([{ soort: 'tik' }, { soort: 'geladen', gezien: false, zichtbaar: true }]);
    assert.deepEqual([r.toestand, r.bewaard, r.ooitGetoond], ['klaar', 1, false]);
  });
  it('tik op (i) terwijl het handje wacht: gezien', () => {
    assert.deepEqual(handjeStap('wacht', { soort: 'tik' }), { toestand: 'klaar', bewaar: true });
  });
  it('herhaalde tikken bewaren maar één keer', () => {
    const r = speel([{ soort: 'geladen', gezien: false, zichtbaar: true }, { soort: 'tik' }, { soort: 'tik' }, { soort: 'zichtbaar', zichtbaar: false }, { soort: 'weg' }]);
    assert.equal(r.bewaard, 1);
  });
  it('een tweede "geladen" (laat antwoord van de opslag) verandert niets meer', () => {
    assert.deepEqual(handjeStap('klaar', { soort: 'geladen', gezien: false, zichtbaar: true }), { toestand: 'klaar', bewaar: false });
    assert.deepEqual(handjeStap('toont', { soort: 'geladen', gezien: true, zichtbaar: true }), { toestand: 'toont', bewaar: false });
  });
  it('alle toestanden x gebeurtenissen: nooit terug naar "toont" vanuit "klaar"', () => {
    const toestanden: HandjeToestand[] = ['laden', 'wacht', 'toont', 'klaar'];
    const gebeurtenissen: HandjeGebeurtenis[] = [
      { soort: 'geladen', gezien: false, zichtbaar: true },
      { soort: 'geladen', gezien: true, zichtbaar: false },
      { soort: 'zichtbaar', zichtbaar: true },
      { soort: 'zichtbaar', zichtbaar: false },
      { soort: 'tik' },
      { soort: 'weg' },
    ];
    for (const t of toestanden)
      for (const g of gebeurtenissen) {
        const stap = handjeStap(t, g);
        if (t === 'klaar') assert.deepEqual(stap, { toestand: 'klaar', bewaar: false });
        if (stap.bewaar) assert.equal(stap.toestand, 'klaar');
      }
  });
});

describe('WEEK-384: onthouden welke pagina het handje al toonde', () => {
  it('leeg, kapot of vreemd bewaard: telt als leeg (het handje komt dan nog)', () => {
    for (const ruw of [null, undefined, '', 'nee', '{"a":1}', '42', '[1,2]', '{'] as const) assert.deepEqual(leesGezien(ruw), []);
  });
  it('onbekende namen vallen weg, dubbels ook', () => {
    assert.deepEqual(leesGezien('["lijst","bestaatNiet","lijst","frigo"]'), ['lijst', 'frigo']);
  });
  it('metGezien voegt toe zonder dubbels en in vaste volgorde', () => {
    assert.deepEqual(metGezien(['frigo'], 'lijst'), ['lijst', 'frigo']);
    assert.deepEqual(metGezien(['lijst'], 'lijst'), ['lijst']);
    assert.deepEqual(leesGezien(JSON.stringify(metGezien([], 'gezin'))), ['gezin']);
  });
  it('regressie: de bewaarde namen veranderen nooit (anders komt het handje terug na een update)', () => {
    assert.deepEqual([...UITLEG_PAGINAS], ['weekmenu', 'lijst', 'frigo', 'kies', 'gerechten', 'eigenRecept', 'bereiding', 'scan', 'gezin']);
  });
  it('elke pagina met een uitleg-icoon heeft een eigen naam (geen twee pagina’s delen een handje)', () => {
    const root = join(__dirname, '..', '..');
    const bestanden = ['bereiding', 'eigen-recept', 'frigo', 'kies', 'lijst', 'mijn-recepten', 'profiel', 'scan'];
    const namen = bestanden.map((b) => {
      const bron = readFileSync(join(root, 'app', `${b}.tsx`), 'utf8');
      const m = bron.match(/usePaginaInfo\(\{\s*pagina: '([A-Za-z]+)'/);
      assert.ok(m, `${b}.tsx geeft geen pagina mee aan usePaginaInfo`);
      return m[1];
    });
    const iconen = readFileSync(join(root, 'src', 'ui', 'iconenUitleg.tsx'), 'utf8').match(/useUitlegHandje\('([A-Za-z]+)'\)/);
    assert.ok(iconen);
    namen.push(iconen[1]);
    assert.equal(new Set(namen).size, namen.length);
    for (const n of namen) assert.ok((UITLEG_PAGINAS as readonly string[]).includes(n), n);
    assert.equal(namen.length, UITLEG_PAGINAS.length);
  });
});
