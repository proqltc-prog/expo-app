import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACCENT, ACCENT_KNOP, ACCENT_TEKST, ACCENT_ZACHT } from '../ui/kleuren';

const root = join(__dirname, '..', '..');
const bron = (p: string) => readFileSync(join(root, p), 'utf8');

// Relatieve helderheid en contrast volgens WCAG 2.
function helderheid(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [helderheid(a), helderheid(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('WEEK-393: de accentkleur is amber, geen terracotta meer', () => {
  assert.equal(ACCENT, '#C98A2E');
  assert.equal(ACCENT_ZACHT, '#FAEDD7');
});

test('WEEK-393: knoppen met witte tekst en kleine tekst blijven leesbaar', () => {
  assert.ok(contrast(ACCENT_KNOP, '#FFFFFF') >= 3, 'witte vette tekst op een knop: minstens 3:1');
  assert.ok(contrast(ACCENT_TEKST, '#FFFFFF') >= 4.5, 'kleine tekst op wit: minstens 4,5:1');
  assert.ok(contrast(ACCENT_TEKST, ACCENT_ZACHT) >= 4.5, 'kleine tekst op zachte amber: minstens 4,5:1');
});

test('WEEK-393: geen terracotta meer in de accentplaatsen (regressie WEEK-198)', () => {
  for (const p of ['src/ui/kleuren.ts', 'src/ui/scanBlokken.tsx', 'src/ui/gezinsruimte.tsx', 'app/kies.tsx', 'app/mijn-recepten.tsx', 'src/ui/gerechtFoto.tsx', 'src/lib/uitlegIconen.ts']) {
    const code = bron(p).split('\n').filter((r) => !r.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(code, /#A9472A|#B4472B/i, p);
  }
  // Popups van Zelf kiezen en Onze gerechten: knop in de diepere amber (witte tekst).
  assert.match(bron('app/kies.tsx'), /kleur: ACCENT_KNOP/);
  assert.match(bron('app/mijn-recepten.tsx'), /kleur: ACCENT_KNOP/);
  assert.match(bron('src/ui/gezinsruimte.tsx'), /knop: \{ backgroundColor: ACCENT_KNOP/);
});
