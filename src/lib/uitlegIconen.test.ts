import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { iconenIn, isUitlegIcoon, UITLEG_ICONEN, uitlegDelen, zonderIconen } from './uitlegIconen';
import { alineas, vetteDelen } from './opmaak';
import { HOWTO_ONDERDELEN } from './howto';
import { TALEN, VERTALINGEN } from '@/i18n';

const root = join(__dirname, '..', '..');
const glyphs = (naam: string) =>
  JSON.parse(readFileSync(join(root, 'node_modules', '@expo', 'vector-icons', 'build', 'vendor', 'react-native-vector-icons', 'glyphmaps', `${naam}.json`), 'utf8')) as Record<string, number>;

/** Alle uitlegteksten achter een (i): de pagina's en "Hoe werkt het?" op de gezinspagina. */
const UITLEG_SLEUTELS = [
  'pagina.lijstInfo',
  'pagina.kiesInfo',
  'pagina.frigoInfo',
  'pagina.bereidingInfo',
  'pagina.eigenReceptInfo',
  'pagina.scanInfo',
  'pagina.gerechtenInfo',
  'howto.kop',
  ...HOWTO_ONDERDELEN.map((k) => `howto.${k}`),
] as const;
const tekst = (taal: (typeof TALEN)[number], sleutel: string) => (VERTALINGEN[taal] as Record<string, string>)[sleutel];

describe('WEEK-384: iconen in de uitleg', () => {
  it('splitst tekst, vet en iconen', () => {
    assert.deepEqual(uitlegDelen('Tik op [[zoek]] en typ'), [
      { tekst: 'Tik op ', vet: false },
      { icoon: 'zoek', vet: false },
      { tekst: ' en typ', vet: false },
    ]);
    assert.deepEqual(uitlegDelen('**[[ster]] Sterren**'), [
      { icoon: 'ster', vet: true },
      { tekst: ' Sterren', vet: true },
    ]);
  });
  it('twee iconen na elkaar, en een icoon helemaal vooraan of achteraan', () => {
    assert.deepEqual(uitlegDelen('[[vorige]] [[volgende]]'), [{ icoon: 'vorige', vet: false }, { tekst: ' ', vet: false }, { icoon: 'volgende', vet: false }]);
    assert.deepEqual(uitlegDelen('[[klaar]]'), [{ icoon: 'klaar', vet: false }]);
  });
  it('een onbekend teken valt weg (nooit haakjes op het scherm)', () => {
    assert.deepEqual(uitlegDelen('a [[bestaatNiet]]b'), [{ tekst: 'a ', vet: false }, { tekst: 'b', vet: false }]);
  });
  it('een losse [[ of ]] zonder naam blijft gewone tekst', () => {
    assert.deepEqual(uitlegDelen('a [[ b ]] c'), [{ tekst: 'a [[ b ]] c', vet: false }]);
  });
  it('regressie WEEK-209: tekst zonder iconen geeft precies wat vetteDelen gaf', () => {
    for (const t of ['**Kop**\nTekst met **vet** erin.', 'Gewoon.', '** los', '']) assert.deepEqual(uitlegDelen(t), vetteDelen(t).filter((d) => d.tekst.length > 0));
  });
  it('zonderIconen haalt de tekens weg zonder dubbele spaties', () => {
    assert.equal(zonderIconen('Tik op het vergrootglas [[zoek]] en typ.'), 'Tik op het vergrootglas en typ.');
    assert.equal(zonderIconen('het vinkje [[klaar]].'), 'het vinkje.');
  });
  it('isUitlegIcoon kent geen namen uit het prototype', () => {
    assert.equal(isUitlegIcoon('toString'), false);
    assert.equal(isUitlegIcoon('__proto__'), false);
  });
  it('elk icoon bestaat echt in Ionicons; het handje bestaat in MaterialCommunityIcons', () => {
    const ion = glyphs('Ionicons');
    for (const [naam, ic] of Object.entries(UITLEG_ICONEN)) assert.ok(ion[ic.naam] !== undefined, `${naam}: ${ic.naam}`);
    assert.ok(glyphs('MaterialCommunityIcons')['hand-pointing-right'] !== undefined);
    assert.ok(ion['information-circle-outline'] !== undefined);
  });
  it('regressie: de iconen zijn dezelfde als op het scherm', () => {
    const bron = (pad: string) => readFileSync(join(root, pad), 'utf8');
    const lijst = bron('app/lijst.tsx');
    const frigo = bron('app/frigo.tsx');
    assert.match(lijst, /naam=\{'camera-outline' as IoniconNaam\}/);
    assert.match(frigo, /naam="scan-outline"/);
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
    assert.equal(UITLEG_ICONEN.camera.naam, 'camera-outline');
    assert.equal(UITLEG_ICONEN.scan.naam, 'scan-outline');
  });
});

describe('WEEK-384: uitlegteksten in elke taal', () => {
  it('elke uitlegtekst bestaat in elke taal', () => {
    for (const taal of TALEN) for (const k of UITLEG_SLEUTELS) assert.equal(typeof tekst(taal, k), 'string', `${taal} ${k}`);
  });
  it('alle tekens zijn bekende iconen', () => {
    for (const taal of TALEN)
      for (const k of UITLEG_SLEUTELS) for (const n of iconenIn(tekst(taal, k))) assert.ok(isUitlegIcoon(n), `${taal} ${k}: [[${n}]]`);
  });
  it('elke taal toont dezelfde iconen als het Nederlands, in dezelfde volgorde', () => {
    for (const taal of TALEN) for (const k of UITLEG_SLEUTELS) assert.deepEqual(iconenIn(tekst(taal, k)), iconenIn(tekst('nl', k)), `${taal} ${k}`);
  });
  it('de belangrijkste knoppen staan met hun icoon in de uitleg', () => {
    const moet: Record<string, string[]> = {
      'pagina.lijstInfo': ['zoek', 'afvinken', 'perGerecht', 'perCategorie', 'winkels', 'camera'],
      'pagina.frigoInfo': ['zoek', 'scan', 'kasticket', 'potlood', 'kalender', 'inHuis', 'nodig', 'bijna'],
      'pagina.kiesInfo': ['huisje', 'ster'],
      'pagina.bereidingInfo': ['vorige', 'volgende', 'klaar', 'wekker', 'inHuisVink'],
      'pagina.eigenReceptInfo': ['link', 'foto'],
      'pagina.gerechtenInfo': ['boekje', 'huisje', 'link', 'foto'],
      'pagina.scanInfo': ['intypen', 'vergelijken'],
    };
    for (const [k, iconen] of Object.entries(moet)) for (const i of iconen) assert.ok(iconenIn(tekst('nl', k)).includes(i), `${k} mist [[${i}]]`);
  });
  it('elke alinea levert iets zichtbaars op (geen lege alinea door een icoon)', () => {
    for (const taal of TALEN) for (const k of UITLEG_SLEUTELS) for (const a of alineas(tekst(taal, k))) assert.ok(uitlegDelen(a).length > 0);
  });
  it('regressie WEEK-383: In huis zegt eerst wat bijna vervalt, daarna het oudste (niet meer "het oudste eerst")', () => {
    assert.match(tekst('nl', 'pagina.frigoInfo'), /eerst wat bijna vervalt, daarna het oudste/);
    assert.doesNotMatch(tekst('nl', 'pagina.frigoInfo'), /het oudste eerst/);
    assert.doesNotMatch(tekst('en', 'pagina.frigoInfo'), /oldest first/);
  });
  it('regressie: In huis spreekt over het scan-icoon, niet meer over een camera-icoon', () => {
    assert.doesNotMatch(tekst('nl', 'pagina.frigoInfo'), /camera-icoon/);
    assert.doesNotMatch(tekst('de', 'pagina.frigoInfo'), /Kamerasymbol/);
  });
});
