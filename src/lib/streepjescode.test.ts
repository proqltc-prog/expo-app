import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  controleerCode,
  HERHAAL_VENSTER_MS,
  NA_ELKAAR_START,
  naElkaarMogelijk,
  naFout,
  naNietGevonden,
  naToevoegen,
  schoneCode,
  teltAlsNieuw,
  upcENaarUpcA,
} from '@/lib/streepjescode';
import { scanActies } from '@/lib/scanActies';

describe('streepjescode intypen (WEEK-352)', () => {
  test('geldige EAN-13, EAN-8, UPC-A en GTIN-14 worden aanvaard', () => {
    assert.deepEqual(controleerCode('4006381333931'), { ok: true, code: '4006381333931' });
    assert.deepEqual(controleerCode('96385074'), { ok: true, code: '96385074' });
    assert.deepEqual(controleerCode('036000291452'), { ok: true, code: '036000291452' });
    assert.deepEqual(controleerCode('10012345678902'), { ok: true, code: '10012345678902' });
  });

  test('spaties, streepjes en punten tussen de cijfers tellen niet', () => {
    assert.equal(schoneCode(' 4 006381-333931. '), '4006381333931');
    assert.deepEqual(controleerCode('4 006381 333931'), { ok: true, code: '4006381333931' });
  });

  test('een UPC-E wordt uitgeschreven tot UPC-A', () => {
    assert.equal(upcENaarUpcA('01234565'), '012345000065');
    assert.equal(upcENaarUpcA('04252614'), '042100005264');
    assert.deepEqual(controleerCode('00000019'), { ok: true, code: '000100000009' });
    assert.equal(upcENaarUpcA('21234565'), null, 'UPC-E begint met 0 of 1');
  });

  test('negatief: leeg, letters, verkeerde lengte, fout controlecijfer', () => {
    assert.deepEqual(controleerCode(''), { ok: false, reden: 'leeg', lengte: 0 });
    assert.deepEqual(controleerCode('   '), { ok: false, reden: 'leeg', lengte: 0 });
    assert.deepEqual(controleerCode('40063813339A1'), { ok: false, reden: 'cijfers', lengte: 13 });
    assert.deepEqual(controleerCode('12345'), { ok: false, reden: 'lengte', lengte: 5 });
    assert.deepEqual(controleerCode('40063813339311'.slice(0, 11)), { ok: false, reden: 'lengte', lengte: 11 });
    assert.deepEqual(controleerCode('4006381333932'), { ok: false, reden: 'controle', lengte: 13 });
    assert.deepEqual(controleerCode('96385075'), { ok: false, reden: 'controle', lengte: 8 });
  });
});

describe('Scannen na elkaar (WEEK-352)', () => {
  test('dezelfde code kort na elkaar telt maar één keer', () => {
    assert.equal(teltAlsNieuw(null, '4006381333931', 1000), true);
    const vorige = { code: '4006381333931', op: 1000 };
    assert.equal(teltAlsNieuw(vorige, '4006381333931', 1000 + HERHAAL_VENSTER_MS - 1), false);
    assert.equal(teltAlsNieuw(vorige, '4006381333931', 1000 + HERHAAL_VENSTER_MS), true, 'na een paar tellen: tweede potje');
  });

  test('een andere code telt meteen', () => {
    assert.equal(teltAlsNieuw({ code: '4006381333931', op: 1000 }, '96385074', 1001), true);
  });

  test('teller en melding', () => {
    let s = naToevoegen(NA_ELKAAR_START, '1', 'Melk');
    s = naToevoegen(s, '2', 'Yoghurt');
    assert.equal(s.toegevoegd.length, 2);
    assert.deepEqual(s.melding, { soort: 'toegevoegd', naam: 'Yoghurt' });
    s = naNietGevonden(s, '3');
    assert.equal(s.toegevoegd.length, 2, 'niet gevonden: niets toegevoegd');
    assert.deepEqual(s.melding, { soort: 'niet-gevonden', code: '3' });
    s = naFout(s);
    assert.equal(s.toegevoegd.length, 2);
    assert.deepEqual(s.melding, { soort: 'fout' });
    assert.deepEqual(NA_ELKAAR_START, { toegevoegd: [], melding: null }, 'de startstand blijft ongewijzigd');
  });

  test('enkel waar een product naar In huis mag', () => {
    assert.equal(naElkaarMogelijk(undefined, undefined), true, 'pagina Scan');
    assert.equal(naElkaarMogelijk('frigo', undefined), true, 'vanaf In huis');
    assert.equal(naElkaarMogelijk('lijst', undefined), false, 'vanaf de boodschappenlijst');
    assert.equal(naElkaarMogelijk('frigo', 'abc'), false, 'details van één product');
  });

  test('regressie: de knoppen onder één scanresultaat blijven dezelfde (WEEK-298)', () => {
    assert.equal(scanActies('lijst', undefined), 'lijst');
    assert.deepEqual(scanActies('frigo', undefined), ['sluiten', 'toevoegen']);
    assert.deepEqual(scanActies(undefined, 'abc'), ['sluiten', 'toevoegen']);
    assert.deepEqual(scanActies(undefined, undefined), ['sluiten']);
  });
});
