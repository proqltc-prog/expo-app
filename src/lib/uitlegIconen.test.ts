import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isUitlegIcoon, UITLEG_ICONEN } from './uitlegIconen';
import { INFO_VENSTERS, INFO_VENSTER_NAMEN, infoBeeld, infoSleutels, weekmenuInfoBeeld } from './infoVensters';
import { WEEKMENU_ICONEN } from './planner/weekmenuIconen';
import { UITLEG_PAGINAS } from './uitlegHandje';
import { TALEN, VERTALINGEN } from '@/i18n';

const root = join(__dirname, '..', '..');
const glyphs = (naam: string) =>
  JSON.parse(readFileSync(join(root, 'node_modules', '@expo', 'vector-icons', 'build', 'vendor', 'react-native-vector-icons', 'glyphmaps', `${naam}.json`), 'utf8')) as Record<string, number>;
const tekst = (taal: (typeof TALEN)[number], k: string) => (VERTALINGEN[taal] as Record<string, string>)[k];
const vertaal = (taal: (typeof TALEN)[number]) => (k: string) => tekst(taal, k) ?? `!${k}`;

describe('WEEK-384: iconen van de uitleg', () => {
  it('elk icoon bestaat echt in Ionicons; het handje bestaat in MaterialCommunityIcons', () => {
    const ion = glyphs('Ionicons');
    for (const [naam, ic] of Object.entries(UITLEG_ICONEN)) assert.ok(ion[ic.naam] !== undefined, `${naam}: ${ic.naam}`);
    for (const i of WEEKMENU_ICONEN) assert.ok(ion[i.icoon] !== undefined, i.icoon);
    assert.ok(glyphs('MaterialCommunityIcons')['hand-pointing-right'] !== undefined);
  });
  it('elk icoon in de lijst wordt in een uitlegvenster gebruikt (geen dode iconen)', () => {
    const gebruikt = new Set<string>(Object.values(INFO_VENSTERS).flatMap((v) => v.groepen.flatMap((g) => g.regels.map((r) => ('icoon' in r ? r.icoon : '')))));
    for (const naam of Object.keys(UITLEG_ICONEN)) assert.ok(gebruikt.has(naam), naam);
  });
  it('isUitlegIcoon kent geen namen uit het prototype', () => {
    assert.equal(isUitlegIcoon('toString'), false);
    assert.equal(isUitlegIcoon('__proto__'), false);
    assert.equal(isUitlegIcoon('zoek'), true);
  });
  it('regressie: de iconen zijn dezelfde als op het scherm', () => {
    const bron = (pad: string) => readFileSync(join(root, pad), 'utf8');
    const lijst = bron('app/lijst.tsx');
    const frigo = bron('app/frigo.tsx');
    assert.match(lijst, /naam=\{'camera-outline' as IoniconNaam\}/);
    assert.equal(UITLEG_ICONEN.camera.naam, 'camera-outline');
    assert.match(frigo, /naam="scan-outline"/);
    assert.equal(UITLEG_ICONEN.scan.naam, 'scan-outline');
    assert.match(frigo, /naam="receipt-outline"/);
    assert.match(frigo, /name="create-outline"/);
    assert.match(frigo, /icoon="calendar-outline"/);
    assert.match(frigo, /icoon="time-outline"/);
    assert.match(bron('app/kies.tsx'), /name="home" size=\{15\} color=\{HUIS\}/);
    assert.match(bron('app/mijn-recepten.tsx'), /name="book-outline"/);
    assert.match(bron('app/bereiding.tsx'), /name="timer-outline"/);
    assert.match(bron('app/scan.tsx'), /name="keypad-outline"/);
    assert.match(bron('app/scan.tsx'), /name="git-compare-outline"/);
    assert.match(bron('app/eigen-recept.tsx'), /name="link"/);
    assert.match(bron('app/eigen-recept.tsx'), /naam="scale-outline"/);
    assert.match(bron('app/eigen-recept.tsx'), /naam="cloud-download-outline"/);
  });
});

describe('WEEK-384: uitlegvensters (korte regels per knop)', () => {
  it('elke vertaalsleutel bestaat in elke taal en is niet leeg', () => {
    for (const v of INFO_VENSTER_NAMEN)
      for (const k of [...infoSleutels(v), 'info.begrepen'])
        for (const taal of TALEN) assert.ok(tekst(taal, k)?.trim(), `${taal}: ${k}`);
  });
  it('geen vergeten sleutels: elke info.-tekst wordt gebruikt', () => {
    const gebruikt = new Set(['info.begrepen', ...INFO_VENSTER_NAMEN.flatMap(infoSleutels)]);
    for (const taal of TALEN) for (const k of Object.keys(VERTALINGEN[taal])) if (k.startsWith('info.')) assert.ok(gebruikt.has(k), `${taal}: ${k} wordt niet gebruikt`);
  });
  it('kort, zoals op een telefoon: titel, zin, aantal regels en knoptekst blijven klein', () => {
    for (const taal of TALEN)
      for (const v of INFO_VENSTER_NAMEN) {
        const b = infoBeeld(v, vertaal(taal));
        assert.ok(b.titel.length <= 26, `${taal} ${v}: titel`);
        if (b.intro) assert.ok(b.intro.length <= 125, `${taal} ${v}: intro ${b.intro.length}`);
        const regels = b.groepen.flatMap((g) => g.regels);
        assert.ok(regels.length <= 10, `${taal} ${v}: ${regels.length} regels`);
        for (const g of b.groepen) assert.ok(g.regels.length <= 7, `${taal} ${v}: groep te lang`);
        for (const r of regels) {
          assert.ok(r.titel.length <= 32, `${taal} ${v}.${r.id}: titel ${r.titel}`);
          assert.ok(r.tekst.length <= 120, `${taal} ${v}.${r.id}: tekst ${r.tekst.length}`);
          assert.ok(!r.tekst.includes('\n') && !r.titel.includes('\n'), `${taal} ${v}.${r.id}: één regel`);
          if (r.pil) assert.ok(r.pil.length <= 8, `${taal} ${v}.${r.id}: knoptekst past niet: ${r.pil}`);
        }
        if (b.voet) assert.ok(b.voet.length <= 125, `${taal} ${v}: voet`);
      }
  });
  it('elke regel heeft een icoon of een knoptekst (nooit een lege plek links)', () => {
    for (const v of INFO_VENSTER_NAMEN)
      for (const r of infoBeeld(v, vertaal('nl')).groepen.flatMap((g) => g.regels)) assert.ok(r.icoon || r.pil || r.vorm === 'vink', `${v}.${r.id}`);
  });
  it('infoBeeld zet de sleutels om met de vertaalfunctie, in de volgorde van de definitie', () => {
    const b = infoBeeld('scan', (k) => `[${k}]`);
    assert.equal(b.titel, '[info.scan.titel]');
    assert.equal(b.voet, '[info.scan.voet]');
    assert.deepEqual(b.groepen[0].regels.map((r) => r.id), ['intypen', 'historiek', 'vergelijken', 'delen']);
    assert.equal(b.groepen[0].regels[0].icoon, 'keypad-outline');
    assert.equal(b.groepen[0].regels[0].kleur, '#16736F'); // WEEK-394: hoofdkleur
  });
  it('een venster zonder voet heeft er ook geen veld voor', () => {
    const b = infoBeeld('bereiding', (k) => k);
    assert.equal('voet' in b, false);
    assert.ok(b.intro);
  });
  it('de namen van de vensters zijn dezelfde als die van het handje (behalve het weekmenu)', () => {
    assert.deepEqual([...INFO_VENSTER_NAMEN].sort(), UITLEG_PAGINAS.filter((p) => p !== 'weekmenu').sort());
  });
  it('weekmenu: dezelfde iconen en volgorde als op de kaart; Gekookt is een pilvorm', () => {
    const b = weekmenuInfoBeeld(vertaal('nl'));
    const regels = b.groepen[0].regels;
    assert.deepEqual(regels.map((r) => r.icoon), WEEKMENU_ICONEN.map((i) => i.icoon));
    const gekookt = regels.find((r) => r.id === 'gekookt');
    assert.equal(gekookt?.vorm, 'pil');
    assert.equal(gekookt?.pil, undefined);
    assert.equal(gekookt?.titel, 'Gekookt');
    assert.equal(b.titel, 'Weekmenu');
    assert.equal(b.intro, 'Wat je met elke dag van je menu kan doen.');
  });
  it('Hoe werkt het? volgt de tabbladen van de app, met hun icoon', () => {
    const regels = INFO_VENSTERS.gezin.groepen[0].regels;
    assert.deepEqual(regels.slice(0, 4).map((r) => r.id), ['menu', 'lijst', 'frigo', 'gerechten']);
    const layout = readFileSync(join(root, 'app', '_layout.tsx'), 'utf8');
    assert.match(layout, /name="restaurant-outline"/);
    assert.equal(UITLEG_ICONEN.menu.naam, 'restaurant-outline');
    assert.match(layout, /name="cart-outline"/);
    assert.equal(UITLEG_ICONEN.boodschappen.naam, 'cart-outline');
    assert.match(layout, /name="book-outline"/);
  });
});

describe('WEEK-384: inhoud blijft kloppen met de app (regressies)', () => {
  it('WEEK-383: bij Gekookt gaat eerst weg wat bijna vervalt, daarna het oudste', () => {
    assert.equal(tekst('nl', 'info.frigo.voet'), 'Bij Gekookt gaat eerst weg wat bijna vervalt, daarna het oudste.');
  });
  it('In huis spreekt over scannen met het scan-icoon, niet over een camera', () => {
    assert.equal(INFO_VENSTERS.frigo.groepen[1].regels.find((r) => r.id === 'scannen')?.icoon, 'scan');
    for (const taal of TALEN) assert.doesNotMatch(tekst(taal, 'info.frigo.scannen.tekst'), /camera|Kamera|appareil/i, taal);
  });
  it('de oude lange teksten bestaan niet meer', () => {
    for (const taal of TALEN)
      for (const k of ['pagina.lijstInfo', 'pagina.frigoInfo', 'pagina.kiesInfo', 'pagina.bereidingInfo', 'pagina.eigenReceptInfo', 'pagina.scanInfo', 'pagina.gerechtenInfo', 'howto.kop', 'howto.menu'])
        assert.equal(tekst(taal, k), undefined, `${taal}: ${k}`);
  });
  it('geen gewone apostrof in de nieuwe teksten (ze staan tussen enkele aanhalingstekens)', () => {
    for (const taal of TALEN) for (const v of INFO_VENSTER_NAMEN) for (const k of infoSleutels(v)) assert.ok(!tekst(taal, k).includes("'"), `${taal}: ${k}`);
  });
});
