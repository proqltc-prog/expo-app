// WEEK-360: gewone woorden worden herkend als ingrediënt, de databank kent dezelfde winkelnamen voor de prijsstatistiek,
// en enkel de Supabase-functie kasticket kan een poging van de daglimiet teruggeven.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INGREDIENT_CODES, OUDE_NAMEN, WINKELNAMEN } from '@/data/ingredienten';
import { herkenIngredient, teltVoorRecepten, type FrigoItem } from '@/lib/frigo';
import { stamSleutel } from '@/lib/stam';

const root = join(__dirname, '..', '..');
const migraties = readdirSync(join(root, 'supabase', 'migrations'))
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => readFileSync(join(root, 'supabase', 'migrations', f), 'utf8'));
const alleMigraties = migraties.join('\n');
const functie = readFileSync(join(root, 'supabase', 'functions', 'kasticket', 'index.ts'), 'utf8');

const los = (naam: string): FrigoItem => ({ id: naam, naam, afdeling: 'overig', toegevoegdOp: '2026-11-29T10:00:00.000Z', bron: 'los' });

describe('gewone woorden als ingrediënt (WEEK-360)', () => {
  const VERWACHT: [string, string][] = [
    ['kaas', 'kaas_geraspt'],
    ['Kaas', 'kaas_geraspt'],
    ['geraspte kaas', 'kaas_geraspt'],
    ['boon', 'sperziebonen'],
    ['bonen', 'sperziebonen'],
    ['erwten', 'doperwten'],
    ['druif', 'druiven'],
    ['friet', 'frieten_diepvries'],
    ['frieten', 'frieten_diepvries'],
    ['frietjes', 'frieten_diepvries'],
    ['broodje', 'sandwiches'],
    ['broodjes', 'sandwiches'],
    ['kip', 'kipfilet'],
    ['kippen', 'kipfilet'],
  ];
  for (const [naam, code] of VERWACHT) {
    test(`"${naam}" → ${code}`, () => assert.equal(herkenIngredient(naam), code));
  }

  test('een los product met zo een naam telt mee voor de gerechten', () => {
    for (const [naam] of VERWACHT) assert.equal(teltVoorRecepten(los(naam)), true, naam);
  });

  test('elke winkelnaam en oude naam wijst naar een bestaand ingrediënt', () => {
    for (const [naam, code] of [...OUDE_NAMEN, ...WINKELNAMEN]) assert.ok(INGREDIENT_CODES.includes(code), `${naam} → ${code}`);
  });

  test('regressie: specifiekere namen houden hun eigen ingrediënt', () => {
    const blijft: [string, string][] = [
      ['witte bonen', 'witte_bonen'],
      ['bruine bonen', 'bruine_bonen'],
      ['kidneybonen', 'kidneybonen'],
      ['groene boontjes', 'sperziebonen'],
      ['kikkererwten', 'kikkererwten'],
      ['erwtjes', 'doperwten'],
      ['pindakaas', 'pindakaas'],
      ['geitenkaas', 'geitenkaas'],
      ['oude kaas', 'oude_kaas'],
      ['kippenfilet', 'kipfilet'],
      ['kippenbouillon', 'kippenbouillon'],
      ['blauwe druiven', 'blauwe_druiven'],
      ['ovenfriet', 'ovenfriet'],
      ['hamburgerbroodje', 'hamburgerbroodje'],
      ['tomaten', 'tomaat'],
      ['ajuinen', 'ui'],
      ['bananen', 'banaan'],
    ];
    for (const [naam, code] of blijft) assert.equal(herkenIngredient(naam), code, naam);
  });

  test('regressie: wat geen ingrediënt is, blijft onbekend', () => {
    for (const naam of ['wc-papier', 'afwasmiddel', 'shampoo', 'kaasblokjes']) assert.equal(herkenIngredient(naam), undefined, naam);
  });
});

describe('prijsstatistiek herkent zoals de app (WEEK-360)', () => {
  test('elke winkelnaam en oude naam van de app staat ook in marktdata.winkelnaam', () => {
    for (const [naam, code] of [...OUDE_NAMEN, ...WINKELNAMEN]) {
      assert.ok(alleMigraties.includes(`('${naam}', '${code}')`), `marktdata.winkelnaam mist ('${naam}', '${code}'): voeg een migratie toe`);
    }
  });

  test('de databank gebruikt dezelfde stamregel als de app', () => {
    // src/lib/stam.ts: uitgangen weg vanaf 5 letters, dubbele klinkers tellen als één.
    assert.match(alleMigraties, /length\(p_woord\) >= 5 then regexp_replace\(p_woord, '\(eren\|en\|es\|s\|n\|e\|x\)\$', ''\)/);
    assert.match(alleMigraties, /'\(\[aeiou\]\)\\1', '\\1', 'g'/);
    assert.equal(stamSleutel('Courgettes'), stamSleutel('courgette'));
    // De terugval voor een meervoud op -en van een woord op -n ("bananen" ↔ "banaan") staat ook in de databank.
    assert.match(alleMigraties, /marktdata\.stam_sleutel\(regexp_replace\(v_schoon, 'en\$', ''\)\)/);
  });

  test('de stam wordt opgezocht via een index (snel genoeg voor een lang ticket)', () => {
    assert.match(alleMigraties, /on public\.ingredient_vertalingen \(marktdata\.stam_sleutel\(naam\)\)/);
  });
});

describe('daglimiet van de kastickets (WEEK-360)', () => {
  test('enkel de service role mag een poging teruggeven, niet de gebruiker zelf', () => {
    const laatste = migraties.filter((m) => m.includes('famenu_kasticket_terug')).at(-1) ?? '';
    assert.match(laatste, /revoke all on function public\.famenu_kasticket_terug\(uuid\) from public, anon, authenticated;/);
    assert.match(laatste, /grant execute on function public\.famenu_kasticket_terug\(uuid\) to service_role;/);
    assert.match(laatste, /drop function if exists public\.famenu_kasticket_terug\(\);/);
  });

  test('de functie geeft terug met de service-sleutel, voor de gebruiker uit het token', () => {
    const geefTerug = functie.slice(functie.indexOf('async function geefTerug'), functie.indexOf('type Product'));
    assert.match(geefTerug, /SUPABASE_SERVICE_ROLE_KEY/);
    assert.match(geefTerug, /p_gebruiker: gebruiker/);
    assert.doesNotMatch(geefTerug, /Authorization: authorization/, 'niet met de sessie van de gebruiker');
  });

  test('regressie: tellen gebeurt nog altijd met de sessie van de gebruiker', () => {
    const binnen = functie.slice(functie.indexOf('async function binnenLimiet'), functie.indexOf('function gebruikerVan'));
    assert.match(binnen, /famenu_kasticket_tel/);
    assert.match(binnen, /Authorization: authorization/);
  });
});
