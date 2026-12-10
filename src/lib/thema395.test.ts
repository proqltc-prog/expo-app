import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PALET, SOORT_KLEUR } from './thema';
import { sheetThema } from './frigoSheets';
import { afdelingStijl, KLEUREN } from './voorraadBeeld';
import { UITLEG_SCHERMEN } from './welkom';

// WEEK-395: drie hoofdkleuren (petrol, oranje, wit-groen). Vervangt de tests van WEEK-393 (amber) en WEEK-394 (kleur per tab).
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

test('WEEK-395: de drie hoofdkleuren zijn die van voorstel B', () => {
  assert.equal(PALET.petrol, '#16736F');
  assert.equal(PALET.oranje, '#DB6A35');
  assert.equal(PALET.papier, '#F5F9F8');
});

test('WEEK-395: kleine tekst is overal leesbaar (minstens 4,5:1)', () => {
  const paren: [keyof typeof PALET, (keyof typeof PALET)[]][] = [
    ['petrol', ['wit', 'papier', 'petrolZacht']],
    ['petrolDonker', ['wit', 'petrolZacht']],
    ['oranjeTekst', ['wit', 'papier', 'oranjeZacht']],
    ['inkt', ['wit', 'papier', 'mist', 'petrolZacht', 'oranjeZacht']],
    ['grijs', ['wit', 'papier', 'mist', 'petrolZacht']],
    ['fout', ['wit', 'papier']],
    ['foutDonker', ['foutZacht']],
    ['sterTekst', ['wit', 'sterZacht']],
  ];
  for (const [tekst, vlakken] of paren) for (const vlak of vlakken) assert.ok(contrast(PALET[tekst], PALET[vlak]) >= 4.5, `${tekst} op ${vlak}`);
});

test('WEEK-395: iconen, vakjes en vette witte tekst op oranje minstens 3:1', () => {
  assert.ok(contrast(PALET.oranje, PALET.wit) >= 3);
  assert.ok(contrast(PALET.grijsLicht, PALET.wit) >= 3);
});

test('WEEK-395: elk tabblad heeft dezelfde stijl, in petrol', () => {
  const layout = bron('app/_layout.tsx');
  assert.doesNotMatch(layout, /tabKleur|TAB_KLEUREN/);
  assert.match(layout, /\.\.\.TAB_STIJL/);
  assert.match(layout, /const KLEUR = PALET\.petrol;/);
});

test('WEEK-395: petrol is in huis, oranje is nog kopen of bijna vervallen, rood is vervallen', () => {
  assert.equal(KLEUREN.inHuis, PALET.petrol);
  assert.equal(KLEUREN.kopen, PALET.oranje);
  assert.equal(KLEUREN.bijna, PALET.oranje);
  assert.equal(KLEUREN.vervallen, PALET.fout);
  assert.equal(sheetThema('planner').accent, PALET.petrol);
});

test('WEEK-395: winkelafdelingen en uitlegschermen gebruiken enkel het palet', () => {
  const palet = new Set<string>(Object.values(PALET));
  for (const a of ['groenten-fruit', 'zuivel-eieren', 'diepvries', 'dranken', 'overig']) assert.ok(palet.has(afdelingStijl(a).kleur), a);
  for (const s of UITLEG_SCHERMEN) assert.ok([PALET.petrol, PALET.oranje].includes(s.kleur as never), s.titel);
});

test('WEEK-395: regressie: de signaalkleuren van de soorten en de sterren blijven', () => {
  assert.deepEqual(SOORT_KLEUR, { vegetarisch: '#4CAF50', vis: '#1E88E5', vlees: '#E53935' });
  assert.equal(PALET.ster, '#F5A623');
});

function bestanden(map: string): string[] {
  return readdirSync(join(root, map)).flatMap((n) => {
    const p = join(map, n);
    if (statSync(join(root, p)).isDirectory()) return bestanden(p);
    return /\.tsx?$/.test(n) && !/\.test\.ts$/.test(n) ? [p.replace(/\\/g, '/')] : [];
  });
}

test('WEEK-395: geen losse kleurcodes buiten het palet (regressie)', () => {
  // Vlaggen en getekende gerechten: afbeeldingen, geen thema.
  const tekeningen = ['src/lib/thema.ts', 'src/data/landen.ts', 'src/lib/gerechtFoto.ts', 'src/lib/planner/stijlbeeld.ts', 'src/ui/stijlbeeld.tsx'];
  // Signaalkleuren van de voedingsscore, het Google-logo en de vlag van Italië.
  const score = ['#038141', '#85BB2F', '#1C2B08', '#FECB02', '#3A2F00', '#EE8100', '#E63E11', '#2E7D4F', '#A8C23D', '#E8A33D', '#3A2400', '#B3402A', '#DCEFE3', '#1D5A38', '#FBEBCF', '#7A4A06', '#F8DCD3', '#8A2C14'];
  const mag: Record<string, string[]> = {
    'src/ui/scanBlokken.tsx': score,
    'src/ui/scanExtra.tsx': score,
    'app/welkom.tsx': ['#4285F4'],
    'src/ui/gerechtFoto.tsx': ['#5B7F2A', '#6B4A2B'],
  };
  const fout: string[] = [];
  for (const p of [...bestanden('app'), ...bestanden('src')]) {
    if (tekeningen.includes(p)) continue;
    const code = bron(p).split('\n').filter((r) => !/^\s*(\/\/|\*|\/\*)/.test(r)).map((r) => r.replace(/\/\/.*$/, '')).join('\n');
    for (const [, kleur] of code.matchAll(/["'](#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3}))["']/g)) {
      const k = kleur.toUpperCase();
      if (['#FFF', '#000'].includes(k) || mag[p]?.includes(k)) continue;
      fout.push(`${p}: ${kleur}`);
    }
  }
  assert.deepEqual(fout, []);
});
