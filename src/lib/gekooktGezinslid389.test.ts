// WEEK-389: elk gezinslid (ook wie het weekmenu niet beheert) kan een gerecht op Gekookt zetten, in het weekmenu
// en na de bereiding. De knop werd in WEEK-387 vrijgegeven, maar de opslag weigerde het nog voor wie niet beheerde.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const bron = (pad: string) => readFileSync(join(__dirname, '..', '..', pad), 'utf8').replace(/\r\n/g, '\n');
const functie = (code: string, naam: string) => {
  const start = code.indexOf(`export function ${naam}(`);
  const eind = code.indexOf('\n}\n', start);
  return code.slice(start, eind);
};

describe('WEEK-389: Gekookt door een gezinslid', () => {
  const plan = bron('src/opslag/plan.ts');
  it('de opslag van Gekookt (plan en In huis samen) controleert niet meer op de beheerder', () => {
    assert.doesNotMatch(functie(plan, 'wijzigPlanEnFrigo'), /magPlanWijzigen/);
  });
  it('regressie WEEK-30: andere wijzigingen aan het weekmenu blijven voor de beheerder', () => {
    assert.match(functie(plan, 'wijzigPlan'), /if \(!magPlanWijzigen\(plan, await ikId\(\)\)\) return plan;/);
  });
  it('wijzigPlanEnFrigo wordt enkel gebruikt voor Gekookt (weekmenu en bereiding)', () => {
    const index = bron('app/index.tsx');
    const bereiding = bron('app/bereiding.tsx');
    assert.equal((index.match(/wijzigPlanEnFrigo\(/g) ?? []).length, 1);
    assert.match(index, /wijzigPlanEnFrigo\(\(huidig, frigo\) => wisselGedaan\(/);
    assert.equal((bereiding.match(/wijzigPlanEnFrigo\(/g) ?? []).length, 1);
    assert.match(bereiding, /return wisselGedaan\(huidig, f, i,/);
    for (const scherm of ['app/frigo.tsx', 'app/kies.tsx', 'app/lijst.tsx', 'app/scan.tsx'])
      assert.doesNotMatch(bron(scherm), /wijzigPlanEnFrigo/, scherm);
  });
  it('de knop in het weekmenu en de bereiding vragen niet naar de beheerder', () => {
    assert.match(bron('app/index.tsx'), /onPress=\{\(\) => wisselGedaanKnop\(index\)\}/);
    assert.doesNotMatch(bron('app/bereiding.tsx'), /magPlanWijzigen/);
  });
});
