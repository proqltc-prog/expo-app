import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { alsTicketFout, hoeveelheidVan, leesKasticket, MAX_PRODUCTEN, ticketMistHoeveelheid, ticketNaarInHuis, wisselKeuze } from '@/lib/kasticket';
import { mistHoeveelheid, receptFrigo, type FrigoItem } from '@/lib/frigo';

const NU = new Date('2026-11-29T10:00:00.000Z');
const p = (product: string, extra: Record<string, unknown> = {}) => ({ tekst: product.toUpperCase(), product, aantal: null, hoeveelheid: null, eenheid: null, voeding: true, afdeling: 'overig', ...extra });

describe('kasticket lezen (WEEK-356)', () => {
  test('gekende ingrediënten krijgen hun naam, code en afdeling; de rest blijft een gewoon product', () => {
    const r = leesKasticket({ gevonden: true, producten: [p('bananen'), p('melk'), p('zakdoekjes')] }, 'nl')!;
    assert.deepEqual(r.map((x) => [x.naam, x.code ?? '', x.afdeling]), [
      ['banaan', 'banaan', 'groenten-fruit'],
      ['melk', 'melk', 'zuivel-eieren'],
      ['zakdoekjes', '', 'overig'],
    ]);
  });

  test('gewicht en volume worden gram en milliliter', () => {
    const r = leesKasticket({ producten: [p('kippenfilet', { hoeveelheid: 0.532, eenheid: 'kg' }), p('melk', { hoeveelheid: 1.5, eenheid: 'l' }), p('room', { hoeveelheid: 20, eenheid: 'cl' })] }, 'nl')!;
    assert.deepEqual(r.map((x) => [x.hoeveelheid, x.eenheid]), [[532, 'g'], [1500, 'ml'], [200, 'ml']]);
  });

  test('gewicht of volume per stuk keer het aantal ("MELK 1L 2x" = 2 liter)', () => {
    const r = leesKasticket({ producten: [p('melk', { aantal: 2, hoeveelheid: 1, eenheid: 'l' })] }, 'nl')!;
    assert.deepEqual([r[0].hoeveelheid, r[0].eenheid], [2000, 'ml']);
  });

  test('niet-voeding staat standaard niet aangevinkt', () => {
    const r = leesKasticket({ producten: [p('wc-papier', { voeding: false }), p('appel')] }, 'nl')!;
    assert.deepEqual(r.map((x) => x.gekozen), [false, true]);
  });

  test('in het Frans: de naam van het ingrediënt in het Frans', () => {
    const r = leesKasticket({ producten: [p('beurre')] }, 'fr')!;
    assert.equal(r[0].code, 'boter');
    assert.equal(r[0].naam, 'beurre');
  });

  test('negatief: geen ticket, onleesbaar of rommel', () => {
    assert.equal(leesKasticket({ gevonden: false, producten: [p('melk')] }, 'nl'), undefined);
    assert.equal(leesKasticket({ producten: [] }, 'nl'), undefined);
    assert.equal(leesKasticket(null, 'nl'), undefined);
    assert.equal(leesKasticket('tekst', 'nl'), undefined);
    assert.equal(leesKasticket({ producten: [null, 5, { product: '   ' }] }, 'nl'), undefined);
  });

  test('begrensd: aantal tussen 1 en 50, onzinnige gewichten weg, hoogstens MAX_PRODUCTEN regels', () => {
    const r = leesKasticket({ producten: [p('appel', { aantal: 0 }), p('peer', { aantal: 999 }), p('melk', { hoeveelheid: -1, eenheid: 'l' }), p('rijst', { hoeveelheid: 2, eenheid: 'zak' })] }, 'nl')!;
    assert.deepEqual(r.map((x) => x.aantal), [1, 50, undefined, undefined]);
    assert.equal(r[2].hoeveelheid, undefined);
    assert.equal(r[3].hoeveelheid, undefined);
    const veel = leesKasticket({ producten: Array.from({ length: 200 }, (_, i) => p(`product ${i}`)) }, 'nl')!;
    assert.equal(veel.length, MAX_PRODUCTEN);
  });

  test('onbekende foutcode wordt "niet bereikbaar"', () => {
    assert.equal(alsTicketFout('limiet'), 'limiet');
    assert.equal(alsTicketFout('iets'), 'niet_bereikbaar');
    assert.equal(alsTicketFout(undefined), 'niet_bereikbaar');
  });
});

describe('kasticket naar In huis (WEEK-356)', () => {
  test('enkel de aangevinkte regels; gekende ingrediënten tellen mee voor de gerechten', () => {
    let r = leesKasticket({ producten: [p('bananen', { aantal: 6 }), p('chips'), p('wc-papier', { voeding: false })] }, 'nl')!;
    r = wisselKeuze(r, r[1].id); // chips uit
    const frigo = ticketNaarInHuis([], r, NU);
    assert.deepEqual(frigo.map((f) => [f.naam, f.hoeveelheid, f.eenheid, f.bron, f.code]), [['banaan', 6, 'stuk', 'planner', 'banaan']]);
    assert.equal(receptFrigo(frigo).length, 1);
  });

  test('hetzelfde product twee keer op het ticket wordt één product met de som', () => {
    const r = leesKasticket({ producten: [p('melk', { hoeveelheid: 1, eenheid: 'l' }), p('melk', { hoeveelheid: 1, eenheid: 'l' })] }, 'nl')!;
    const frigo = ticketNaarInHuis([], r, NU);
    assert.equal(frigo.length, 1);
    assert.equal(frigo[0].hoeveelheid, 2000);
  });

  test('wat al in huis is, blijft staan', () => {
    const bestaand = ticketNaarInHuis([], leesKasticket({ producten: [p('appel')] }, 'nl')!, NU);
    const na = ticketNaarInHuis(bestaand, leesKasticket({ producten: [p('chips')] }, 'nl')!, NU);
    assert.equal(na.length, 2);
    assert.equal(na[0].id, bestaand[0].id);
  });

  test('niets aangevinkt: niets verandert', () => {
    const r = leesKasticket({ producten: [p('wc-papier', { voeding: false })] }, 'nl')!;
    assert.deepEqual(ticketNaarInHuis([], r, NU), []);
  });

  test('hoeveelheid: gewicht of volume, anders het aantal op het ticket, anders leeg (WEEK-357)', () => {
    const r = leesKasticket({ producten: [p('kippenfilet', { hoeveelheid: 0.4, eenheid: 'kg' }), p('appel'), p('chips', { aantal: 3 }), p('chips')] }, 'nl')!;
    assert.deepEqual(r.map(hoeveelheidVan), [{ hoeveelheid: 400, eenheid: 'g' }, {}, { hoeveelheid: 3, eenheid: 'stuk' }, {}]);
  });
});

describe('afdeling en ontbrekende hoeveelheid (WEEK-357)', () => {
  test('een onbekend product krijgt de afdeling die Gemini koos; een gekend ingrediënt houdt die van de app', () => {
    const r = leesKasticket({ producten: [p('cola', { afdeling: 'dranken' }), p('diepvriespizza', { afdeling: 'diepvries' }), p('melk', { afdeling: 'dranken' })] }, 'nl')!;
    assert.deepEqual(r.map((x) => x.afdeling), ['dranken', 'diepvries', 'zuivel-eieren']);
  });

  test('negatief: een onbekende of ontbrekende afdeling wordt overig', () => {
    const r = leesKasticket({ producten: [p('iets', { afdeling: 'kelder' }), p('nog iets', { afdeling: undefined })] }, 'nl')!;
    assert.deepEqual(r.map((x) => x.afdeling), ['overig', 'overig']);
  });

  test('geen verzonnen "1 stuk": bananen zonder aantal op het ticket hebben geen hoeveelheid en vragen er een', () => {
    const r = leesKasticket({ producten: [p('bananen'), p('bananen', { aantal: 6 }), p('wc-papier', { voeding: false })] }, 'nl')!;
    assert.deepEqual(r.map(ticketMistHoeveelheid), [true, false, false]);
    const [f] = ticketNaarInHuis([], [r[0]], NU);
    assert.equal(f.hoeveelheid, undefined);
    assert.equal(f.eenheid, 'stuk', 'de vaste eenheid van het ingrediënt staat al klaar');
    assert.equal(mistHoeveelheid(f), true);
  });

  test('In huis: enkel wat meetelt voor de gerechten vraagt een hoeveelheid', () => {
    const item = (naam: string, extra: Partial<FrigoItem> = {}): FrigoItem => ({ id: naam, naam, afdeling: 'overig', toegevoegdOp: NU.toISOString(), bron: 'los', ...extra });
    assert.equal(mistHoeveelheid(item('tomaat')), true);
    assert.equal(mistHoeveelheid(item('tomaat', { hoeveelheid: 3, eenheid: 'stuk' })), false);
    assert.equal(mistHoeveelheid(item('wc-papier')), false);
    assert.equal(mistHoeveelheid(item('Ferrero – Nutella')), false);
  });
});
