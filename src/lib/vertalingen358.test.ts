import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { afdelingVan, dbCodeVanNaam, eenheidVan, gewichtPerStuk, ingredientNaam, INGREDIENT_CODES } from '@/data/ingredienten';
import { TALEN } from '@/i18n';
import { frigoNaamInTaal, herkenIngredient, type FrigoItem } from '@/lib/frigo';
import { inHuisVoorstellen } from '@/lib/inHuisZoeken';

// WEEK-358: courante producten, Vlaamse namen, en vertalingen die werken in elke taal van de app.
const NIEUW = ['halfvolle_melk', 'chocomelk', 'halfoude_kaas', 'boulets', 'americain', 'wit_brood', 'sandwiches', 'koffie', 'bolognesesaus',
  'diepvriespizza', 'frieten_diepvries', 'spuitwater', 'schuimwijn', 'kropsla', 'tamme_kastanjes'];

describe('vertalingen van alle ingrediënten (WEEK-358)', () => {
  test('elk ingrediënt heeft een naam in elke taal', () => {
    for (const code of INGREDIENT_CODES) {
      for (const taal of TALEN) assert.ok(ingredientNaam(code, taal).trim(), `${code} mist ${taal}`);
    }
  });

  test('binnen één taal draagt geen enkele naam twee ingrediënten', () => {
    for (const taal of TALEN) {
      const gezien = new Map<string, string>();
      for (const code of INGREDIENT_CODES) {
        const naam = ingredientNaam(code, taal).toLocaleLowerCase();
        assert.ok(!gezien.has(naam), `${taal}: "${naam}" is zowel ${gezien.get(naam)} als ${code}`);
        gezien.set(naam, code);
      }
    }
  });

  test('elke naam in elke taal leidt terug naar hetzelfde ingrediënt (zoeken, In huis, kasticket)', () => {
    // Bewust: "paprika" is in het Engels het kruid en in het Nederlands de groente; bij recepten beslist de taal (WEEK-206).
    const BEWUST = new Set(['en:paprikapoeder']);
    const fout: string[] = [];
    for (const code of INGREDIENT_CODES) {
      for (const taal of TALEN) {
        const terug = herkenIngredient(ingredientNaam(code, taal));
        if (terug !== code && !BEWUST.has(`${taal}:${code}`)) fout.push(`${taal} "${ingredientNaam(code, taal)}" → ${terug} i.p.v. ${code}`);
      }
    }
    assert.deepEqual(fout, []);
  });

  test('verbeterde vertalingen', () => {
    assert.equal(ingredientNaam('pruimen', 'en'), 'plums');
    assert.equal(ingredientNaam('gedroogde_pruimen', 'en'), 'dried plums');
    assert.equal(ingredientNaam('rijstpapier', 'fr'), 'feuilles de riz');
    assert.notEqual(ingredientNaam('scampi', 'de'), ingredientNaam('garnalen', 'de'));
  });
});

describe('courante producten (WEEK-358)', () => {
  test('ze bestaan, met Vlaamse namen', () => {
    for (const code of NIEUW) assert.ok(INGREDIENT_CODES.includes(code), code);
    assert.equal(ingredientNaam('halfoude_kaas', 'nl'), 'halfoude kaas');
    assert.equal(ingredientNaam('spuitwater', 'nl'), 'spuitwater');
    assert.equal(ingredientNaam('bolognesesaus', 'nl'), 'bolognesesaus (bokaal)');
    assert.equal(ingredientNaam('chocomelk', 'nl'), 'chocomelk');
  });

  test('in de juiste winkelafdeling', () => {
    assert.equal(afdelingVan('wit_brood'), 'brood');
    assert.equal(afdelingVan('croissant'), 'brood');
    assert.equal(afdelingVan('diepvriespizza'), 'diepvries');
    assert.equal(afdelingVan('frieten_diepvries'), 'diepvries');
    assert.equal(afdelingVan('spuitwater'), 'dranken');
    assert.equal(afdelingVan('schuimwijn'), 'dranken');
    assert.equal(afdelingVan('halfvolle_melk'), 'zuivel-eieren');
    assert.equal(afdelingVan('tomatensoep'), 'conserven-sauzen');
    assert.equal(afdelingVan('kropsla'), 'groenten-fruit');
    assert.equal(afdelingVan('varkenslapjes'), 'vlees-vis');
  });

  test('wat per stuk telt, heeft een gewicht per stuk', () => {
    for (const code of INGREDIENT_CODES.filter((c) => NIEUW.includes(c) && eenheidVan(c) === 'stuk')) {
      assert.ok(gewichtPerStuk(code), code);
    }
  });

  test('Vlaamse winkelnamen, ook in het meervoud', () => {
    assert.equal(herkenIngredient('ajuin'), 'ui');
    assert.equal(herkenIngredient('ajuinen'), 'ui');
    assert.equal(herkenIngredient('patatten'), 'aardappel');
    assert.equal(herkenIngredient('appelsienen'), 'sinaasappel');
    assert.equal(herkenIngredient('Blauwe bessen'), 'bosbessen');
    assert.equal(herkenIngredient('kippenwit'), 'kipfilet');
    assert.equal(herkenIngredient('piccalilly'), 'pickles');
    assert.equal(dbCodeVanNaam('rundsgebraad'), 'rosbief');
  });

  test('negatief: een onbekende naam blijft onbekend', () => {
    assert.equal(herkenIngredient('zakdoekjes'), undefined);
    assert.equal(herkenIngredient('wc-papier'), undefined);
  });
});

describe('de taal van de app wijzigen (WEEK-358)', () => {
  const item = (naam: string, code: string): FrigoItem => ({ id: code, naam, code, afdeling: afdelingVan(code), toegevoegdOp: '2026-11-29T10:00:00.000Z', bron: 'planner' });

  test('een product in huis verschijnt in de taal van het toestel', () => {
    const f = item('halfvolle melk', 'halfvolle_melk');
    assert.equal(frigoNaamInTaal(f, 'nl'), 'halfvolle melk');
    assert.equal(frigoNaamInTaal(f, 'fr'), 'lait demi-écrémé');
    assert.equal(frigoNaamInTaal(f, 'de'), 'fettarme Milch');
    assert.equal(frigoNaamInTaal(f, 'en'), 'semi-skimmed milk');
  });

  test('zoeken in elke taal vindt hetzelfde product', () => {
    const vind = (zoek: string, taal: (typeof TALEN)[number]) =>
      inHuisVoorstellen(zoek, taal, []).flatMap((v) => (v.soort === 'ingredient' ? [v.item.code] : []));
    assert.ok(vind('spuitwater', 'nl').includes('spuitwater'));
    assert.ok(vind('eau pétillante', 'fr').includes('spuitwater'));
    assert.ok(vind('Sprudelwasser', 'de').includes('spuitwater'));
    assert.ok(vind('sparkling water', 'en').includes('spuitwater'));
  });

  test('een product ingegeven in het Frans wordt herkend door een Nederlandstalig gezinslid', () => {
    assert.equal(herkenIngredient('pain de mie'), 'toastbrood');
    assert.equal(herkenIngredient('Toastbrot'), 'toastbrood');
  });
});
