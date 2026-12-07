import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { moetVragen, nogTeBeoordelen, sterrenNaBereiding, sterrenNaKoken, zetSterren, type Beoordeling } from './beoordeling';
import { eindeBereiding } from './bereiding';
import type { Weekplan } from './planner/types';

const score = (receptId: number, sterren = 4): Beoordeling => ({ id: `db-${receptId}`, receptId, sterren, op: '2026-11-30T18:00:00Z' });

function plan(dagen: { id: string; bevestigd?: boolean; gedaan?: boolean }[]): Weekplan {
  return { dagen: dagen.map((d) => ({ bevestigd: d.bevestigd ?? true, gedaan: d.gedaan, recept: { id: d.id, naam: 'Spaghetti pesto' } })) } as unknown as Weekplan;
}

describe('WEEK-376: gekookt gerecht later nog beoordelen', () => {
  test('weekmenu: gekookt zonder score → knop Beoordeel', () => {
    assert.equal(nogTeBeoordelen({ gedaan: true, recept: { id: 'db-249' } }, []), 249);
  });

  test('weekmenu: na een score verdwijnt de knop', () => {
    const na = zetSterren([], 249, 5, '2026-12-01T10:00:00Z');
    assert.equal(nogTeBeoordelen({ gedaan: true, recept: { id: 'db-249' } }, na), undefined);
  });

  test('weekmenu: niet gekookt of eigen gerecht → geen knop', () => {
    assert.equal(nogTeBeoordelen({ gedaan: false, recept: { id: 'db-249' } }, []), undefined);
    assert.equal(nogTeBeoordelen({ gedaan: true, recept: { id: 'eigen-12' } }, []), undefined);
    assert.equal(nogTeBeoordelen(undefined, []), undefined);
  });

  test('bereiding: scenario van het testgezin (gekookt, "Later", opnieuw de stappen) → sterrenvraag', () => {
    const p = plan([{ id: 'db-249', gedaan: true }]);
    const einde = eindeBereiding(p, 'db-249');
    assert.equal(einde, 'alGekookt');
    assert.equal(sterrenNaBereiding(einde, 'db-249', []), 249);
  });

  test('bereiding: al beoordeeld → gewoon einde "al gekookt", geen vraag', () => {
    const p = plan([{ id: 'db-249', gedaan: true }]);
    assert.equal(sterrenNaBereiding(eindeBereiding(p, 'db-249'), 'db-249', [score(249)]), undefined);
  });

  test('bereiding: nog te koken of niet bevestigd → geen sterren na de laatste stap (Gekookt-vraag blijft)', () => {
    assert.equal(sterrenNaBereiding(eindeBereiding(plan([{ id: 'db-249' }]), 'db-249'), 'db-249', []), undefined);
    assert.equal(sterrenNaBereiding(eindeBereiding(plan([{ id: 'db-249', bevestigd: false }]), 'db-249'), 'db-249', []), undefined);
  });

  test('bereiding: eigen gerecht van het gezin → nooit sterren', () => {
    assert.equal(sterrenNaBereiding('alGekookt', 'eigen-12', []), undefined);
    assert.equal(sterrenNaBereiding('alGekookt', undefined, []), undefined);
  });
});

describe('regressie WEEK-316/333: sterren na Gekookt', () => {
  test('net gekookt zonder score → vraag; met score → niet', () => {
    assert.equal(sterrenNaKoken({ gedaan: true, recept: { id: 'db-7' } }, []), 7);
    assert.equal(sterrenNaKoken({ gedaan: true, recept: { id: 'db-7' } }, [score(7)]), undefined);
  });
  test('terugzetten (niet gekookt) → geen vraag', () => {
    assert.equal(sterrenNaKoken({ gedaan: false, recept: { id: 'db-7' } }, []), undefined);
  });
  test('na "Later" blijft de vraag open', () => {
    assert.equal(moetVragen([], 7), true);
  });
});

describe('WEEK-376: schermen gebruiken de regels', () => {
  const lees = (...p: string[]) => readFileSync(join(__dirname, '..', '..', ...p), 'utf8');
  test('weekmenu toont de knop Beoordeel enkel via nogTeBeoordelen', () => {
    const code = lees('app', 'index.tsx');
    assert.ok(code.includes('nogTeBeoordelen(kaarten.dagen[index], beoordelingen)'));
    assert.ok(code.includes("t('planning.beoordeel')"));
  });
  test('bereiding laadt de scores en opent de sterren na de laatste stap', () => {
    const code = lees('app', 'bereiding.tsx');
    assert.ok(code.includes('laadBeoordelingen()]'));
    assert.ok(code.includes('sterrenNaBereiding(einde, id, beoordelingen)'));
    assert.ok(code.includes('if (teBeoordelen !== undefined) setSterrenVoor('));
  });
  test('vertalingen bestaan in alle talen', () => {
    for (const taal of ['nl', 'en', 'fr', 'de']) {
      const code = lees('src', 'i18n', 'vertalingen', `${taal}.ts`);
      assert.ok(code.includes("'planning.beoordeel':"), taal);
      assert.ok(code.includes("'planning.beoordeelLabel':"), taal);
    }
  });
});
