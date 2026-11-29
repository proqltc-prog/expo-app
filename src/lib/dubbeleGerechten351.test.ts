// WEEK-351: gerechten met dezelfde naam. De migratie haalt de echte dubbel weg en geeft verschillende recepten een
// naam die het verschil toont, in 4 talen, en verhoogt de receptenversie zodat de app de nieuwe namen ophaalt.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migratie = readFileSync(join(__dirname, '..', '..', 'supabase', 'migrations', '20261129170000_week351_dubbele_gerechten.sql'), 'utf8');
const titels = [...migratie.matchAll(/\((\d+), '(nl|en|fr|de)', '([^']+)'\)/g)].map((m) => ({ id: Number(m[1]), taal: m[2], titel: m[3] }));

describe('gerechten met dezelfde naam (WEEK-351)', () => {
  test('enkel de echte dubbel (383, zelfde Allerhande-recept als 275) wordt verwijderd', () => {
    assert.match(migratie, /delete from public\.recepten where id = 383;/);
    assert.equal((migratie.match(/delete from/g) ?? []).length, 1);
  });

  test('elke hernoemde receptnaam bestaat in 4 talen', () => {
    for (const id of [312, 638, 688, 334]) {
      assert.deepEqual(titels.filter((t) => t.id === id).map((t) => t.taal).sort(), ['de', 'en', 'fr', 'nl'], `recept ${id}`);
    }
  });

  test('de nieuwe namen zijn per taal allemaal verschillend', () => {
    for (const taal of ['nl', 'en', 'fr', 'de']) {
      const namen = titels.filter((t) => t.taal === taal).map((t) => t.titel.toLowerCase());
      assert.equal(new Set(namen).size, namen.length, taal);
    }
  });

  test('regressie: de receptenversie gaat omhoog zodat de app de nieuwe namen ophaalt', () => {
    assert.match(migratie, /update public\.data_versie set versie = versie \+ 1 where naam = 'recepten';/);
  });
});
