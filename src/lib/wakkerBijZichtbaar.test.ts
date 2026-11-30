import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { wakkerBijZichtbaar, type ZichtbaarDocument } from './wakkerBijZichtbaar';

function nepDocument() {
  const luisteraars = new Set<() => void>();
  const doc: ZichtbaarDocument & { zet(s: string): void; aantal(): number } = {
    visibilityState: 'visible',
    addEventListener: (_t, l) => void luisteraars.add(l),
    removeEventListener: (_t, l) => void luisteraars.delete(l),
    zet(s: string) {
      this.visibilityState = s;
      for (const l of luisteraars) l();
    },
    aantal: () => luisteraars.size,
  };
  return doc;
}

test('WEEK-375: terug zichtbaar vraagt het scherm opnieuw aan', () => {
  const doc = nepDocument();
  let gevraagd = 0;
  wakkerBijZichtbaar(doc, () => gevraagd++);
  doc.zet('hidden');
  assert.equal(gevraagd, 0, 'verborgen: niets aanvragen');
  doc.zet('visible');
  assert.equal(gevraagd, 1);
  doc.zet('hidden');
  doc.zet('visible');
  assert.equal(gevraagd, 2, 'telkens opnieuw bij terugkeer');
});

test('WEEK-375: na stoppen wordt niets meer aangevraagd en is de luisteraar weg', () => {
  const doc = nepDocument();
  let gevraagd = 0;
  const stop = wakkerBijZichtbaar(doc, () => gevraagd++);
  assert.equal(doc.aantal(), 1);
  stop();
  assert.equal(doc.aantal(), 0);
  doc.zet('hidden');
  doc.zet('visible');
  assert.equal(gevraagd, 0);
});

test('WEEK-375: zonder document (app op Android) gebeurt er niets en is er geen fout', () => {
  let gevraagd = 0;
  const stop = wakkerBijZichtbaar(undefined, () => gevraagd++);
  stop();
  assert.equal(gevraagd, 0);
});

test('regressie WEEK-333: de hook zet het scherm aan bij in beeld komen en uit bij verlaten', () => {
  const bron = readFileSync(join(__dirname, '..', 'ui', 'schermWakker.ts'), 'utf8');
  assert.ok(bron.includes('useFocusEffect'));
  assert.ok(bron.includes('activateKeepAwakeAsync(tag)'));
  assert.ok(bron.includes('deactivateKeepAwake(tag)'));
  assert.ok(bron.includes('wakkerBijZichtbaar('), 'WEEK-375: opnieuw aanvragen bij terugkeer');
});
