// WEEK-370: In huis — kasticket bovenaan naast de scanner (scan-icoon), een geopend zoekresultaat sluit je met een
// kruisje, en de toevoegknop heeft tekst. Controle op de schermcode, zodat de knoppen niet ongemerkt verdwijnen.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TALEN, vertaal } from '@/i18n';

const lees = (p: string) => readFileSync(join(__dirname, '..', '..', p), 'utf8');
const scherm = lees('app/frigo.tsx');
const invoer = lees('src/ui/inHuisInvoer.tsx');

describe('In huis: knoppen (WEEK-370)', () => {
  test('scanner met scan-icoon en kasticket staan samen bovenaan, altijd', () => {
    const scan = scherm.indexOf('naam="scan-outline"');
    const ticket = scherm.indexOf('naam="receipt-outline" label={t(\'kasticket.knop\')}');
    assert.ok(scan > 0 && ticket > scan, 'kasticket direct na de scanner');
    assert.ok(!scherm.includes('naam="camera-outline"'), 'geen camera-icoon meer');
    assert.ok(!invoer.includes('scanKnop'), 'het kasticket staat niet meer enkel naast het open zoekveld');
  });

  test('een geopend zoekresultaat heeft een sluitkruisje', () => {
    assert.match(invoer, /onPress=\{\(\) => setOpen\(null\)\}[^>]*accessibilityLabel=\{t\('pagina\.sluiten'\)\}/);
  });

  test('de toevoegknop heeft tekst, in elke taal', () => {
    assert.match(invoer, /t\('frigo\.toevoegKnop'\)/);
    for (const taal of TALEN) assert.ok(vertaal(taal, 'frigo.toevoegKnop').length > 1, taal);
  });

  test('regressie: de teller staat op een eigen regel en blijft de zoekresultaten tellen (WEEK-365)', () => {
    assert.match(scherm, /tn\('frigo\.zoekGevonden'/);
  });
});
