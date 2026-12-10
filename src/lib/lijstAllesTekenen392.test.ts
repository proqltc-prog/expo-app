import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LIJST_ALLES_TEKENEN } from './lijst';

test('WEEK-392: de boodschappenlijst tekent meteen alle regels (gerecht met 10+ ingrediënten)', () => {
  assert.ok(LIJST_ALLES_TEKENEN >= 500);
  const lijst = readFileSync(join(__dirname, '..', '..', 'app', 'lijst.tsx'), 'utf8');
  assert.match(lijst, /<SectionList\s[\s\S]*?initialNumToRender=\{LIJST_ALLES_TEKENEN\}/);
});

test('WEEK-392: In huis tekent meteen alle groepen (ook Dranken)', () => {
  const frigo = readFileSync(join(__dirname, '..', '..', 'app', 'frigo.tsx'), 'utf8');
  assert.match(frigo, /<SectionList\s[\s\S]*?initialNumToRender=\{LIJST_ALLES_TEKENEN\}/);
});

test('WEEK-392: na Gekookt werkt het weekmenu "Al in huis" meteen bij (regressie WEEK-366)', () => {
  const index = readFileSync(join(__dirname, '..', '..', 'app', 'index.tsx'), 'utf8');
  const knop = index.slice(index.indexOf('const wisselGedaanKnop'), index.indexOf('const verwijderDagKnop'));
  assert.match(knop, /wijzigPlanEnFrigo\(/);
  assert.match(knop, /setPlan\(nieuw\);\s*\/\/[^\n]*\n\s*laadFrigo\(\)\.then\(setInHuis\)/);
});

test('WEEK-392: Zelf kiezen en Onze gerechten tekenen alle gerechten (niet enkel de eerste 10)', () => {
  for (const p of ['app/kies.tsx', 'app/mijn-recepten.tsx']) {
    const code = readFileSync(join(__dirname, '..', '..', p), 'utf8');
    assert.match(code, /<FlatList\s[\s\S]*?initialNumToRender=\{LIJST_ALLES_TEKENEN\}/, p);
  }
});
