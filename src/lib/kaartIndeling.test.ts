import { test } from 'node:test';
import assert from 'node:assert/strict';
import { naamNaastIcoontjes, NAAM_NAAST_ICOONTJES_VANAF } from './kaartIndeling';

test('WEEK-391: brede kaart (pc, tablet) zet de naam naast de icoontjes', () => {
  assert.equal(naamNaastIcoontjes(430), true);
  assert.equal(naamNaastIcoontjes(NAAM_NAAST_ICOONTJES_VANAF), true);
});

test('WEEK-391: smalle kaart (telefoon) zet de naam eronder in de volle breedte', () => {
  assert.equal(naamNaastIcoontjes(190), false);
  assert.equal(naamNaastIcoontjes(NAAM_NAAST_ICOONTJES_VANAF - 1), false);
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('WEEK-391: de kaart gebruikt de indeling; icoontjes blijven rechtsboven in de koprij', () => {
  const index = readFileSync(join(__dirname, '..', '..', 'app', 'index.tsx'), 'utf8');
  assert.match(index, /onLayout=\{\(e\) => \{ const breed = naamNaastIcoontjes\(e\.nativeEvent\.layout\.width\)/);
  const kopRij = index.slice(index.indexOf('<View style={[s.kaartKopRij'), index.indexOf('{!inhoudBreed && <Text style={s.naam}'));
  assert.match(kopRij, /<View style=\{s\.kaartKopTekst\}>/);
  assert.match(kopRij, /\{inhoudBreed && <Text style=\{s\.naam\}/);
  assert.match(kopRij, /<View style=\{s\.kopIcoontjes\}>/);
  assert.match(kopRij, /naam="book-outline"/);
});
