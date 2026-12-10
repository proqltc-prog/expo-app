import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BOODSCHAPPEN, BOODSCHAPPEN_ZACHT, HOOFD, HOOFD_ZACHT, IN_HUIS, IN_HUIS_ZACHT, PAPIER, TAB_KLEUREN } from './thema';
import { sheetThema } from './frigoSheets';

// WEEK-394: kleurthema "Trend 2027".
const root = join(__dirname, '..', '..');
const bron = (p: string) => readFileSync(join(root, p), 'utf8');

function helderheid(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [helderheid(a), helderheid(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('WEEK-394: hoofdkleur en In huis zijn leesbaar als kleine tekst op wit en op hun zachte tint', () => {
  assert.ok(contrast(HOOFD, '#FFFFFF') >= 4.5);
  assert.ok(contrast(IN_HUIS, '#FFFFFF') >= 4.5);
  assert.ok(contrast(HOOFD, HOOFD_ZACHT) >= 4.5);
  assert.ok(contrast(IN_HUIS, IN_HUIS_ZACHT) >= 4.5);
});

test('WEEK-394: het oranje van Boodschappen is minstens zo leesbaar als het oude oranje', () => {
  assert.ok(contrast(BOODSCHAPPEN, '#FFFFFF') >= contrast('#E8680F', '#FFFFFF'));
  assert.ok(contrast(BOODSCHAPPEN, BOODSCHAPPEN_ZACHT) >= contrast('#E8680F', '#FDE8D6'));
});

test('WEEK-394: elk tabblad heeft een eigen kleur, en de titeltekst blijft leesbaar op de kopbalk', () => {
  const kleuren = Object.values(TAB_KLEUREN).map((t) => t.kleur);
  assert.equal(new Set(kleuren).size, kleuren.length);
  for (const { kleur, zacht } of Object.values(TAB_KLEUREN)) {
    assert.ok(contrast('#17201A', zacht) >= 7, `titel op ${zacht}`);
    assert.ok(contrast(kleur, '#FFFFFF') >= 3, `${kleur} als icoon of label`);
  }
});

test('WEEK-394: In huis gebruikt het blauw, niet meer de kleur van het Weekmenu', () => {
  assert.equal(sheetThema('planner').accent, IN_HUIS);
  assert.notEqual(IN_HUIS, HOOFD);
  assert.match(bron('app/frigo.tsx'), /const KLEUR = IN_HUIS;/);
});

test('WEEK-394: de vier tabbladen krijgen hun kleur in de kopbalk en de tabbalk', () => {
  const layout = bron('app/_layout.tsx');
  for (const naam of ['index', 'lijst', 'frigo', 'mijn-recepten']) {
    assert.ok(layout.includes(`name="${naam}" options={{ ...tabKleur('${naam}')`), naam);
  }
});

function bestanden(map: string): string[] {
  return readdirSync(join(root, map)).flatMap((n) => {
    const p = join(map, n);
    if (statSync(join(root, p)).isDirectory()) return bestanden(p);
    return /\.tsx?$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
  });
}

test('WEEK-394: geen oude themakleuren meer in de app (regressie)', () => {
  const oud = /#0F6B66|#E8680F|#D5EDEA|#FDE8D6|#F8F8F4/i;
  const fout = [...bestanden('app'), ...bestanden('src')]
    .filter((p) => !p.replace(/\\/g, '/').endsWith('src/data/landen.ts'))
    .filter((p) => oud.test(bron(p)));
  assert.deepEqual(fout, []);
  assert.equal(PAPIER, '#F5F9F8');
});

test('WEEK-394: "in huis" in de kleurtaal is het blauw van In huis, en Boodschappen heeft de gewone achtergrond', async () => {
  const { KLEUREN } = await import('./voorraadBeeld');
  assert.equal(KLEUREN.inHuis, IN_HUIS);
  assert.equal(KLEUREN.inHuisZacht, IN_HUIS_ZACHT);
  assert.equal(KLEUREN.kopen, BOODSCHAPPEN);
  assert.match(bron('app/lijst.tsx'), /scherm: \{ flex: 1, paddingHorizontal: 16, backgroundColor: PAPIER \}/);
});
