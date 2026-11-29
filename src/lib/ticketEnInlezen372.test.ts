// WEEK-372: gevonden met een echt kasticket (Freshville) en het recept "Thaise rode curry met kip" (dagelijksekost.vrt.be).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { herkenIngredient, trekFrigoAf, type FrigoItem } from '@/lib/frigo';
import { leesKasticket, stuksInTekst } from '@/lib/kasticket';
import { stijlUitNaam } from '@/lib/eigenrecepten';
import type { LijstItem } from '@/lib/lijst';

const migratie = readFileSync(join(__dirname, '..', '..', 'supabase', 'migrations', '20261129190000_week372_kippenei_risotto.sql'), 'utf8');

describe('kasticket (WEEK-372)', () => {
  test('"marei het kippenei 6 st" wordt eieren, 6 stuks, en telt mee', () => {
    const regels = leesKasticket({ producten: [{ tekst: 'marei het kippenei 6 st', product: 'kippeneieren', aantal: 1, afdeling: 'zuivel-eieren' }] }, 'nl')!;
    assert.equal(regels[0].code, 'eieren');
    assert.equal(regels[0].hoeveelheid, 6);
    assert.equal(regels[0].eenheid, 'stuk');
  });

  test('"bosto risotto 1kg" wordt risottorijst', () => {
    assert.equal(herkenIngredient('risotto'), 'risottorijst');
    assert.equal(herkenIngredient('kippenei'), 'eieren');
  });

  test('aantal stuks in de tekst: enkel een echt aantal (2 tot 60), geen gewicht of jaartal', () => {
    assert.deepEqual(stuksInTekst('marei het kippenei 6 st'), { hoeveelheid: 6, eenheid: 'stuk' });
    assert.deepEqual(stuksInTekst('wraps 8 stuks'), { hoeveelheid: 8, eenheid: 'stuk' });
    assert.equal(stuksInTekst('elmex junior 6/12jr 7.5cl'), undefined);
    assert.equal(stuksInTekst('boni spaghetti 500g'), undefined);
    assert.equal(stuksInTekst('1 st'), undefined);
  });

  test('regressie: gewicht op het ticket gaat voor ("2 boni bio hummus 200g" = 400 g)', () => {
    const regels = leesKasticket({ producten: [{ tekst: '2 boni bio hummus 200g', product: 'hummus', aantal: 2, hoeveelheid: 200, eenheid: 'g' }] }, 'nl')!;
    assert.equal(regels[0].hoeveelheid, 400);
    assert.equal(regels[0].eenheid, 'g');
  });

  test('de databank kent dezelfde winkelnamen (prijsstatistiek)', () => {
    for (const r of ["('kippenei', 'eieren')", "('kippeneieren', 'eieren')", "('risotto', 'risottorijst')"]) assert.ok(migratie.includes(r), r);
  });
});

describe('boodschappenlijst: rest in stuks naar boven afgerond (WEEK-372)', () => {
  const item = (code: string, hoeveelheid: number, eenheid: string): LijstItem => ({ id: code, naam: code, code, hoeveelheid, eenheid, categorie: 'avondeten', afgevinkt: false, recept: { dag: 'zondag', naam: 'curry' } });
  const inHuis = (code: string, hoeveelheid: number, eenheid: string): FrigoItem => ({ id: `f-${code}`, naam: code, code, bron: 'planner', hoeveelheid, eenheid, afdeling: 'overig', toegevoegdOp: '2026-11-29T18:00:00.000Z' });

  test('2 tomaten nodig, 200 g in huis: 1 tomaat op de lijst, niet 0,33', () => {
    const lijst = trekFrigoAf([item('tomaat', 2, 'stuk')], [inHuis('tomaat', 200, 'g')]);
    assert.equal(lijst[0].hoeveelheid, 1);
  });

  test('regressie: grammen blijven exact (100 g nodig, 30 g in huis = 70 g)', () => {
    const lijst = trekFrigoAf([item('rijst', 100, 'g')], [inHuis('rijst', 30, 'g')]);
    assert.equal(lijst[0].hoeveelheid, 70);
  });
});

describe('keuken uit de naam van een ingelezen recept (WEEK-372)', () => {
  test('"Thaise rode curry met kip" → Thais', () => {
    assert.equal(stijlUitNaam('Thaise rode curry met kip'), 'thais');
  });

  test('ook in het Frans en Engels', () => {
    assert.equal(stijlUitNaam('Curry vert thaï au poulet'), 'thais');
    assert.equal(stijlUitNaam('Italian meatballs'), 'italiaans');
    assert.equal(stijlUitNaam('Spaghetti à la française'), 'frans');
  });

  test('zegt de naam niets over de keuken, dan geen keuze', () => {
    assert.equal(stijlUitNaam('Stoofpot van oma'), undefined);
    assert.equal(stijlUitNaam('Kip met frietjes'), undefined);
  });
});
