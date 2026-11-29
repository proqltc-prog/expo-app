// WEEK-363: wat je bij In huis toevoegt, gaat meteen van de boodschappenlijst (gezinsruimte Pauline: groene boontjes
// toegevoegd na het bevestigen van het weekmenu, en ze bleven op de lijst staan).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { voegZelfToe, type FrigoItem } from '@/lib/frigo';
import { voegPlannerToe } from '@/lib/frigoSheets';
import { voegPlanToe, type LijstItem } from '@/lib/lijst';
import { lijstNaFrigo, raaktLijst } from '@/lib/lijstNaFrigo';
import { testPool } from '@/lib/planner/testrecepten';
import type { PlanDag } from '@/lib/planner/types';

const pool = testPool('nl', { volwassenen: 2, kinderen: 0 });
const curry = pool[0].recept; // linzen, kokosmelk, currypasta, rijst, spinazie
const pasta = pool[1].recept; // spaghetti, parmezaan, boter
const dagen: PlanDag[] = [
  { dag: 'vrijdag', recept: curry, bevestigd: true },
  { dag: 'zaterdag', recept: pasta, bevestigd: true },
];
const SLEUTEL = 'test';
const NU = new Date('2026-11-29T16:47:00.000Z');
const start = () => voegPlanToe([], dagen, 'nl', undefined, SLEUTEL);
const open = (lijst: readonly LijstItem[], code: string) => lijst.filter((i) => i.recept && !i.afgevinkt && i.code === code);
const boter = { code: 'boter', naam: 'boter', afdeling: 'zuivel-eieren' } as const;

describe('WEEK-363: toevoegen bij In huis werkt de boodschappenlijst bij', () => {
  test('genoeg toegevoegd: het ingrediënt gaat van de lijst, zonder melding', () => {
    const lijst = start();
    assert.ok(open(lijst, 'boter').length, 'boter staat eerst op de lijst');
    const voor: FrigoItem[] = [];
    const na = voegPlannerToe(voor, boter, NU, 1000);
    assert.equal(raaktLijst(voor, na), true);
    const r = lijstNaFrigo(lijst, dagen, 'nl', na, SLEUTEL);
    assert.equal(open(r.lijst, 'boter').length, 0);
    assert.deepEqual(r.terug, []);
  });

  test('te weinig toegevoegd: enkel het tekort blijft op de lijst', () => {
    const lijst = start();
    const nodig = open(lijst, 'boter')[0].hoeveelheid!;
    const na = voegPlannerToe([], boter, NU, nodig - 10);
    const r = lijstNaFrigo(lijst, dagen, 'nl', na, SLEUTEL);
    assert.equal(open(r.lijst, 'boter')[0].hoeveelheid, 10);
  });

  test('een herkende naam die je zelf intikt ("Beurre") telt ook', () => {
    const voor: FrigoItem[] = [];
    const na = voegZelfToe(voor, 'Beurre', NU, { hoeveelheid: 1000, eenheid: 'g' });
    assert.equal(raaktLijst(voor, na), true);
    const r = lijstNaFrigo(start(), dagen, 'nl', na, SLEUTEL);
    assert.equal(open(r.lijst, 'boter').length, 0);
  });

  test('een hogere hoeveelheid van een product in huis raakt de lijst', () => {
    const voor = voegPlannerToe([], boter, NU, 5);
    const na = voor.map((f) => ({ ...f, hoeveelheid: 500 }));
    assert.equal(raaktLijst(voor, na), true);
  });

  test('regressie: een los product of een nieuwe houdbaarheid raakt de lijst niet', () => {
    const voor: FrigoItem[] = [];
    const los = voegZelfToe(voor, 'Fil dentaire', NU);
    assert.equal(raaktLijst(voor, los), false);
    const metBoter = voegPlannerToe([], boter, NU, 250);
    assert.equal(raaktLijst(metBoter, metBoter.map((f) => ({ ...f, houdbaarTot: '2026-12-10' }))), false);
  });

  test('regressie: verwijderen raakt de lijst nog altijd (WEEK-322)', () => {
    const voor = voegPlannerToe([], boter, NU, 250);
    assert.equal(raaktLijst(voor, []), true);
  });

  test('regressie: losse producten op de lijst blijven staan', () => {
    const lijst: LijstItem[] = [...start(), { id: 'extra-1', naam: 'tandpasta', afgevinkt: false, categorie: 'overig' } as unknown as LijstItem];
    const r = lijstNaFrigo(lijst, dagen, 'nl', voegPlannerToe([], boter, NU, 1000), SLEUTEL);
    assert.ok(r.lijst.some((i) => i.id === 'extra-1'));
  });
});
