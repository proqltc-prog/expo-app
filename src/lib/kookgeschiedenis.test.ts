import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { BEWAAR_DAGEN, datumVan, gekooktId, normaliseerGeschiedenis, recenteGerechten, werkBij, type Gekookt } from '@/lib/kookgeschiedenis';
import { planUitDatabase, vervangDbDag } from '@/lib/planner/dbplan';
import { testPool } from '@/lib/planner/testrecepten';
import type { PlanDag, PlanVerzoek, Weekplan } from '@/lib/planner/types';
import { Profiel, standaardProfiel } from '@/lib/profiel';

const NU = new Date('2026-11-29T12:00:00');
const dag = (id: string, datum: string, gedaan = false, d: PlanDag['dag'] = 'maandag'): PlanDag => ({
  dag: d,
  datum,
  recept: { id, naam: `Gerecht ${id}`, soort: 'vegetarisch', minuten: 20, stijlen: [], ingredienten: [] },
  ...(gedaan ? { gedaan: true } : {}),
});
const plan = (...dagen: PlanDag[]): Weekplan => ({ dagen, kooktijden: [], stijlen: [], taal: 'nl', porties: 1, bron: 'db', gemaaktOp: NU.toISOString() });
const g = (receptId: string, datum: string): Gekookt => ({ id: gekooktId(receptId, datum), receptId, naam: receptId, datum });

describe('kookgeschiedenis bijwerken (WEEK-354)', () => {
  test('een gerecht op Gekookt komt erin', () => {
    const voor = plan(dag('db-1', '2026-11-28'));
    const na = plan(dag('db-1', '2026-11-28', true));
    assert.deepEqual(werkBij([], voor, na, NU), [{ id: 'db-1|2026-11-28', receptId: 'db-1', naam: 'Gerecht db-1', datum: '2026-11-28' }]);
  });

  test('terug op niet gekookt haalt het weer weg', () => {
    const voor = plan(dag('db-1', '2026-11-28', true));
    const na = plan(dag('db-1', '2026-11-28'));
    assert.deepEqual(werkBij([g('db-1', '2026-11-28')], voor, na, NU), []);
  });

  test('een nieuw weekmenu wist niets van wat gekookt is', () => {
    const voor = plan(dag('db-1', '2026-11-28', true));
    const na = plan(dag('db-9', '2026-12-01'));
    assert.deepEqual(werkBij([g('db-1', '2026-11-28')], voor, na, NU).map((x) => x.id), ['db-1|2026-11-28']);
  });

  test('twee keer hetzelfde gerecht op dezelfde dag geeft één item; een andere dag twee', () => {
    const na = plan(dag('db-1', '2026-11-28', true));
    const een = werkBij([], null, na, NU);
    assert.equal(werkBij(een, null, na, NU).length, 1);
    assert.equal(werkBij(een, null, plan(dag('db-1', '2026-11-20', true)), NU).length, 2);
  });

  test('zonder verandering: dezelfde inhoud', () => {
    const lijst = [g('db-1', '2026-11-28')];
    assert.deepEqual(werkBij(lijst, plan(), plan(), NU), lijst);
  });

  test('heel oude items vallen weg', () => {
    const oud = datumVan(new Date(NU.getTime() - (BEWAAR_DAGEN + 2) * 86_400_000));
    assert.deepEqual(werkBij([g('db-1', oud), g('db-2', '2026-11-28')], null, null, NU).map((x) => x.receptId), ['db-2']);
  });

  test('een dag zonder datum telt als vandaag', () => {
    const na = plan({ ...dag('db-1', ''), datum: undefined, gedaan: true });
    assert.equal(werkBij([], null, na, NU)[0].datum, datumVan(NU));
  });

  test('negatief: onbruikbare rijen vallen weg bij het inlezen', () => {
    assert.deepEqual(normaliseerGeschiedenis([null, { receptId: '' }, { receptId: 'x', datum: 'gisteren' }, 'tekst']), []);
    assert.deepEqual(normaliseerGeschiedenis({}), []);
    assert.deepEqual(normaliseerGeschiedenis([{ receptId: 'db-1', datum: '2026-11-28', naam: 'Soep' }]), [{ id: 'db-1|2026-11-28', receptId: 'db-1', naam: 'Soep', datum: '2026-11-28' }]);
  });
});

describe('recente gerechten (WEEK-354)', () => {
  test('de laatste 4 weken uit de geschiedenis en de gekookte dagen van het huidige menu', () => {
    const r = recenteGerechten([g('db-1', '2026-11-10'), g('db-2', '2026-10-20')], plan(dag('db-3', '2026-11-27', true), dag('db-4', '2026-11-30')), NU);
    assert.deepEqual([...r].sort(), ['db-1', 'db-3']);
  });
  test('precies 28 dagen geleden telt nog, 29 niet meer', () => {
    assert.ok(recenteGerechten([g('db-1', '2026-11-01')], null, NU).has('db-1'));
    assert.ok(!recenteGerechten([g('db-1', '2026-10-31')], null, NU).has('db-1'));
  });
});

describe('weekmenu met kookgeschiedenis (WEEK-354)', () => {
  const gezin: Profiel = { ...standaardProfiel(), volwassenen: 2, kinderen: 0 };
  const pool = testPool('nl', gezin);
  const verzoek = (extra: Partial<PlanVerzoek> = {}): PlanVerzoek => ({ kooktijden: [], stijlen: [], profiel: gezin, taal: 'nl', seed: 3, aantalDagen: 3, ...extra });
  const avond = pool.filter((k) => k.moment === 'avond').map((k) => k.recept.id);

  test('een recent gekookt gerecht komt niet terug zolang er andere zijn', () => {
    const zonder = planUitDatabase(verzoek(), pool)!.dagen.map((d) => d.recept.id);
    const met = planUitDatabase(verzoek({ recent: zonder }), pool)!.dagen.map((d) => d.recept.id);
    assert.ok(avond.length >= zonder.length * 2, 'genoeg testrecepten');
    assert.ok(met.every((id) => !zonder.includes(id)), `${met} bevat iets van ${zonder}`);
  });

  test('past er niets anders, dan toch een recent gerecht (geen leeg menu)', () => {
    const plan = planUitDatabase(verzoek({ recent: avond }), pool)!;
    assert.equal(plan.dagen.length, 3);
    assert.equal(new Set(plan.dagen.map((d) => d.recept.id)).size, 3, 'liever een recent gerecht dan een herhaling binnen de week');
  });

  test('een recent gerecht gaat voor een herhaling binnen de week', () => {
    const p = pool.filter((k) => k.moment === 'avond').slice(0, 3);
    const recent = [p[2].recept.id];
    const plan = planUitDatabase(verzoek({ recent }), p)!;
    assert.deepEqual(new Set(plan.dagen.map((d) => d.recept.id)).size, 3);
  });

  test('Ander gerecht vermijdt ook de recent gekookte gerechten', () => {
    const start = planUitDatabase(verzoek(), pool)!;
    const andere = avond.filter((id) => !start.dagen.some((d) => d.recept.id === id));
    const recent = new Set(andere.slice(0, andere.length - 1));
    const nieuw = vervangDbDag(start, 0, pool, 5, [], recent);
    assert.equal(nieuw.dagen[0].recept.id, andere[andere.length - 1]);
  });

  test('regressie: zonder geschiedenis kiest het weekmenu zoals voorheen', () => {
    const a = planUitDatabase(verzoek(), pool)!.dagen.map((d) => d.recept.id);
    const b = planUitDatabase(verzoek({ recent: [] }), pool)!.dagen.map((d) => d.recept.id);
    assert.deepEqual(a, b);
  });
});
