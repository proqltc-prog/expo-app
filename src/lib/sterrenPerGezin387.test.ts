// WEEK-387: één sterrenscore per gezin (gedeeld in de gezinsruimte), altijd zichtbaar op de kaart,
// en elk gezinslid mag een gerecht op Gekookt zetten.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  leesBeoordeling,
  markeerVerstuurd,
  metDoor,
  moetVragen,
  nogTeBeoordelen,
  normaliseerBeoordelingen,
  sterrenNaKoken,
  sterrenOpKaart,
  teVersturen,
  zetSterren,
  type Beoordeling,
} from './beoordeling';
import { filterOpSterren } from './sterrenFilter';
import { lokaleWijzigingen, pasExternToe, type SyncRij } from './sync';
import { TALEN, VERTALINGEN } from '@/i18n';

const root = join(__dirname, '..', '..');
const bron = (pad: string) => readFileSync(join(root, pad), 'utf8');
const T1 = '2026-12-07T18:00:00.000Z';
const T2 = '2026-12-07T19:00:00.000Z';
const rij = (b: Beoordeling, op = b.op): SyncRij => ({ id: b.id, data: b, verwijderd: false, bijgewerkt_op: op });

describe('WEEK-387: een beoordeling is een item van het gezin', () => {
  it('heeft als id het gerecht, en onthoudt wie ze gaf', () => {
    assert.deepEqual(zetSterren([], 589, 4, T1, 'pauline'), [{ id: 'db-589', receptId: 589, sterren: 4, op: T1, door: 'pauline' }]);
  });
  it('leest een rij uit de gezinsruimte; onbruikbare rijen niet', () => {
    assert.deepEqual(leesBeoordeling({ receptId: 7, sterren: 5, op: T1, door: 'p' }), { id: 'db-7', receptId: 7, sterren: 5, op: T1, door: 'p' });
    assert.equal(leesBeoordeling({ receptId: 7, sterren: 0 }), null);
    assert.equal(leesBeoordeling(null), null);
    assert.equal(leesBeoordeling({ receptId: 'x', sterren: 3 }), null);
  });
  it('oude beoordelingen (met "verstuurd") blijven leesbaar; per gerecht de nieuwste', () => {
    const l = normaliseerBeoordelingen([
      { receptId: 1, sterren: 2, op: T2, verstuurd: true },
      { receptId: 1, sterren: 5, op: T1, verstuurd: false },
    ]);
    assert.deepEqual(l, [{ id: 'db-1', receptId: 1, sterren: 2, op: T2 }]);
  });
});

describe('WEEK-387: het scenario van Pauline', () => {
  const vanPauline = zetSterren([], 589, 4, T1, 'pauline');
  // Op de telefoon van de eigenaar: nog niets, dan komt de rij van Pauline binnen.
  const { items: bijMij } = pasExternToe<Beoordeling>([], {}, [rij(vanPauline[0])], leesBeoordeling);
  it('haar sterren komen bij de andere gezinsleden', () => {
    assert.deepEqual(bijMij, vanPauline);
  });
  it('niemand krijgt de vraag nog na Gekookt of via de knop Beoordeel', () => {
    assert.equal(moetVragen(bijMij, 589), false);
    assert.equal(sterrenNaKoken({ gedaan: true, recept: { id: 'db-589' } }, bijMij), undefined);
    assert.equal(nogTeBeoordelen({ gedaan: true, recept: { id: 'db-589' } }, bijMij), undefined);
  });
  it('de kaart toont haar 4 sterren, ook bij een nieuw gepland gerecht', () => {
    assert.equal(sterrenOpKaart('db-589', bijMij), 4);
    assert.equal(sterrenOpKaart('db-1', bijMij), undefined);
    assert.equal(sterrenOpKaart('eigen-3', bijMij), undefined);
  });
  it('de sterrenfilter in Zelf kiezen gebruikt de sterren van het gezin', () => {
    assert.deepEqual(filterOpSterren([{ id: 'db-589' }, { id: 'db-2' }], 4, bijMij).map((x) => x.id), ['db-589']);
  });
  it('haar score telt niet dubbel: enkel wie de sterren gaf, stuurt ze naar recept_beoordelingen', () => {
    assert.equal(teVersturen(bijMij, [], 'eigenaar').length, 0);
    assert.equal(teVersturen(vanPauline, [], 'pauline').length, 1);
  });
});

describe('WEEK-387: de laatste wijziging geldt voor iedereen', () => {
  const mijn = zetSterren([], 589, 2, T1, 'eigenaar');
  it('een nieuwere score van een ander gezinslid vervangt de mijne', () => {
    const haar = zetSterren([], 589, 5, T2, 'pauline')[0];
    const { items } = pasExternToe<Beoordeling>(mijn, { 'db-589': T1 }, [rij(haar)], leesBeoordeling);
    assert.equal(items.length, 1);
    assert.equal(items[0].sterren, 5);
  });
  it('een oudere score van een ander gezinslid niet', () => {
    const oud = zetSterren([], 589, 1, '2026-12-07T17:00:00.000Z', 'pauline')[0];
    const { items, gewijzigd } = pasExternToe<Beoordeling>(mijn, { 'db-589': T1 }, [rij(oud)], leesBeoordeling);
    assert.equal(gewijzigd, false);
    assert.equal(items[0].sterren, 2);
  });
  it('wie de sterren wijzigt, stuurt één rij naar het gezin', () => {
    const { rijen } = lokaleWijzigingen(mijn, zetSterren(mijn, 589, 3, T2, 'eigenaar'), {}, T2);
    assert.equal(rijen.length, 1);
    assert.equal((rijen[0].data as Beoordeling).sterren, 3);
  });
});

describe('WEEK-387: sterren van vóór het delen', () => {
  const oud = normaliseerBeoordelingen([{ receptId: 12, sterren: 3, op: T1, verstuurd: true }]);
  it('krijgen de naam van wie het toestel gebruikt, en gaan zo één keer naar het gezin', () => {
    const nieuw = metDoor(oud, 'eigenaar');
    assert.equal(nieuw[0].door, 'eigenaar');
    assert.equal(lokaleWijzigingen(oud, nieuw, {}, T2).rijen.length, 1);
    assert.equal(lokaleWijzigingen(nieuw, metDoor(nieuw, 'eigenaar'), {}, T2).rijen.length, 0);
  });
  it('zonder aanmelding blijven ze zoals ze zijn', () => {
    assert.deepEqual(metDoor(oud, undefined), oud);
  });
  it('wat al verstuurd is, gaat niet opnieuw; de lijst blijft klein', () => {
    const l = zetSterren([], 5, 4, T1, 'ik');
    assert.equal(teVersturen(l, markeerVerstuurd([], l), 'ik').length, 0);
    const veel = Array.from({ length: 600 }, (_, i) => zetSterren([], i + 1, 3, T1, 'ik')[0]);
    assert.equal(markeerVerstuurd([], veel).length, 500);
  });
});

describe('WEEK-387: delen in de gezinsruimte en de databank', () => {
  it('de soort "beoordeling" wordt gesynchroniseerd en is toegelaten in gezin_items', () => {
    assert.match(bron('src/lib/sync.ts'), /export type ItemSoort = [^;]*'beoordeling'/);
    assert.match(bron('src/opslag/sync.ts'), /beoordeling: \{\s*sleutel: SLEUTEL\.beoordelingen,\s*lees: leesBeoordeling,/);
    const sql = bron('supabase/migrations/20261207190000_week387_beoordeling_per_gezin.sql');
    assert.match(sql, /'gekookt'::text, 'beoordeling'::text\]/);
    for (const soort of ['lijst', 'frigo', 'favoriet', 'eigenRecept', 'gekookt']) assert.match(sql, new RegExp(`'${soort}'::text`), soort);
  });
  it('het bewaren deelt de sterren met het gezin, en het weekmenu luistert naar wijzigingen', () => {
    assert.match(bron('src/opslag/beoordelingen.ts'), /await registreerItems\('beoordeling', nieuw\);/);
    const index = bron('app/index.tsx');
    assert.match(index, /bijWijziging\('beoordeling', \(\) => laadBeoordelingen\(\)\.then\(setBeoordelingen\)\)/);
    assert.match(index, /deelBestaandeBeoordelingen\(\)/);
  });
});

describe('WEEK-387: de kaart en Gekookt', () => {
  const index = bron('app/index.tsx');
  it('de sterren staan op de kaart met een label in elke taal', () => {
    assert.match(index, /sterrenOpKaart\(recept\.id, beoordelingen\)/);
    for (const taal of TALEN) assert.match((VERTALINGEN[taal] as Record<string, string>)['planning.sterrenLabel'], /\{recept\}.*\{sterren\}/, taal);
  });
  it('elk gezinslid mag een gerecht op Gekookt zetten', () => {
    assert.match(index, /onPress=\{\(\) => wisselGedaanKnop\(index\)\}/);
    assert.doesNotMatch(index, /mag \? wisselGedaanKnop\(index\) : toonBeheer\(index\)/);
    assert.match(index, /if \(!plan \|\| bezigGedaan !== null\) return;/);
  });
  it('regressie WEEK-30: bevestigen, ander gerecht, zelf kiezen en verwijderen blijven voor de beheerder', () => {
    assert.match(index, /mag \? bevestigDagKnop\(index\) : toonBeheer\(index\)/);
    assert.match(index, /mag \? herdoeDag\(index\) : toonBeheer\(index\)/);
    assert.match(index, /mag \? kiesZelf\(index\) : toonBeheer\(index\)/);
    assert.match(index, /mag \? setVerwijderVraag\(index\) : toonBeheer\(index\)/);
  });
  it('regressie WEEK-376: gekookt zonder sterren houdt de knop Beoordeel', () => {
    assert.match(index, /nogTeBeoordelen\(kaarten\.dagen\[index\], beoordelingen\)/);
    assert.equal(nogTeBeoordelen({ gedaan: true, recept: { id: 'db-9' } }, []), 9);
  });
});

describe('WEEK-387: sterren aanpassen vanaf de kaart', () => {
  const vraag = bron('src/ui/sterrenVraag.tsx');
  it('het venster sluit pas vanzelf na een nieuwe tik, niet meteen bij het openen met bestaande sterren', () => {
    assert.match(vraag, /if \(!open \|\| !sterren \|\| !getikt\) return;/);
    assert.match(vraag, /setGetikt\(true\);\s*onSterren\(n\);/);
  });
  it('met bestaande sterren staat er Sluiten, zonder sterren Later (regressie WEEK-316)', () => {
    assert.match(vraag, /t\(sterren > 0 \? 'pagina\.sluiten' : 'sterren\.later'\)/);
  });
});
