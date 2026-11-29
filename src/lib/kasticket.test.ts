import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { alsTicketFout, hoeveelheidVan, leesKasticket, MAX_PRODUCTEN, ticketNaarInHuis, wisselKeuze } from '@/lib/kasticket';
import { receptFrigo } from '@/lib/frigo';

const NU = new Date('2026-11-29T10:00:00.000Z');
const p = (product: string, extra: Record<string, unknown> = {}) => ({ tekst: product.toUpperCase(), product, aantal: 1, hoeveelheid: null, eenheid: null, voeding: true, ...extra });

describe('kasticket lezen (WEEK-356)', () => {
  test('gekende ingrediënten krijgen hun naam, code en afdeling; de rest blijft een gewoon product', () => {
    const r = leesKasticket({ gevonden: true, producten: [p('bananen'), p('melk'), p('chips')] }, 'nl')!;
    assert.deepEqual(r.map((x) => [x.naam, x.code ?? '', x.afdeling]), [
      ['banaan', 'banaan', 'groenten-fruit'],
      ['melk', 'melk', 'zuivel-eieren'],
      ['chips', '', 'overig'],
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
    assert.deepEqual(r.map((x) => x.aantal), [1, 50, 1, 1]);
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

  test('hoeveelheid: gewicht, anders stuks bij een ingrediënt per stuk, anders het aantal vanaf 2', () => {
    const r = leesKasticket({ producten: [p('kippenfilet', { hoeveelheid: 0.4, eenheid: 'kg' }), p('appel'), p('chips', { aantal: 3 }), p('chips')] }, 'nl')!;
    assert.deepEqual(r.map(hoeveelheidVan), [{ hoeveelheid: 400, eenheid: 'g' }, { hoeveelheid: 1, eenheid: 'stuk' }, { hoeveelheid: 3, eenheid: 'stuk' }, {}]);
  });
});
