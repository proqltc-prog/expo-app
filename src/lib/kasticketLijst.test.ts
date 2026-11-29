// WEEK-373: het kasticket telt niets dubbel. Eén test per afgesproken scenario (29/11/2026).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { herkenIngredient, type FrigoItem } from '@/lib/frigo';
import type { TicketRegel } from '@/lib/kasticket';
import { deelTicketIn, kiesGroep, lokaleDag, ticketDag, zetTicketInHuis, type IngedeeldeRegel } from '@/lib/kasticketLijst';

const ZATERDAG = new Date(2026, 10, 29, 18, 32);
const ZONDAG = new Date(2026, 10, 30, 10, 0);
const WOENSDAG = new Date(2026, 10, 26, 17, 0);
const DAG = '2026-11-29';

const vanLijst = (id: string, code: string, hoeveelheid: number, eenheid: string, op: Date): FrigoItem => ({
  id, naam: code, code, hoeveelheid, eenheid, bron: 'planner', lijstId: `lijst-${id}`, afdeling: 'overig', toegevoegdOp: op.toISOString(),
});
const oud = (id: string, code: string, hoeveelheid: number, eenheid: string): FrigoItem => ({
  id, naam: code, code, hoeveelheid, eenheid, bron: 'planner', afdeling: 'overig', toegevoegdOp: new Date(2026, 10, 20).toISOString(),
});
const regel = (id: string, naam: string, code: string | undefined, hoeveelheid?: number, eenheid?: string, voeding = true): TicketRegel => ({
  id, tekst: naam, naam, ...(code ? { code } : {}), ...(hoeveelheid !== undefined ? { hoeveelheid, eenheid } : {}), afdeling: 'overig', voeding, gekozen: voeding,
});
const som = (f: FrigoItem[], code: string) => f.filter((x) => x.code === code).reduce((s, x) => s + (x.hoeveelheid ?? 0), 0);

describe('kasticket telt niets dubbel (WEEK-373)', () => {
  test('1. Afgevinkt in de winkel, ticket dezelfde dag: "al in huis", uit; aangevinkt wordt het 500 g, niet 730 g', () => {
    const frigo = [vanLijst('s', 'pasta_spaghetti', 230, 'g', ZATERDAG)];
    const regels = deelTicketIn([regel('r1', 'spaghetti', 'pasta_spaghetti', 500, 'g')], frigo, DAG);
    assert.equal(regels[0].groep, 'lijst');
    assert.equal(regels[0].gekozen, false);
    assert.deepEqual(zetTicketInHuis(frigo, regels, DAG, ZATERDAG), frigo, 'niet aangevinkt: blijft 230 g');
    const na = zetTicketInHuis(frigo, kiesGroep(regels, 'lijst', true), DAG, ZATERDAG);
    assert.equal(na.length, 1, 'geen tweede spaghetti');
    assert.equal(som(na, 'pasta_spaghetti'), 500);
    assert.equal(na[0].lijstId, 'lijst-s', 'blijft gekoppeld aan de lijst (het vinkje op de lijst blijft staan)');
  });

  test('2. Niet op de lijst: "extra gekocht", aangevinkt, komt in huis', () => {
    const regels = deelTicketIn([regel('r1', 'druiven', 'druiven', 1, 'stuk')], [], DAG);
    assert.equal(regels[0].groep, 'extra');
    assert.equal(regels[0].gekozen, true);
    assert.equal(zetTicketInHuis([], regels, DAG, ZATERDAG).length, 1);
  });

  test('3. Al in huis van vroeger en opnieuw gekocht: komt erbij (2 + 6 = 8 eieren)', () => {
    const frigo = [oud('e', 'eieren', 2, 'stuk')];
    const regels = deelTicketIn([regel('r1', 'eieren', 'eieren', 6, 'stuk')], frigo, DAG);
    assert.equal(regels[0].groep, 'extra');
    assert.equal(som(zetTicketInHuis(frigo, regels, DAG, ZATERDAG), 'eieren'), 8);
  });

  test('4. Ticket van zaterdag pas zondag ingelezen: de datum van het ticket telt', () => {
    const frigo = [vanLijst('t', 'tomaat', 2, 'stuk', ZATERDAG)];
    const dag = ticketDag({ datum: '2026-11-29' }, ZONDAG);
    assert.equal(dag, DAG);
    assert.equal(deelTicketIn([regel('r1', 'tomaat', 'tomaat', 2, 'stuk')], frigo, dag)[0].groep, 'lijst');
  });

  test('5. Afgevinkt op een andere dag: nieuwe aankoop, "extra gekocht", komt erbij', () => {
    const frigo = [vanLijst('c', 'champignons', 250, 'g', WOENSDAG)];
    const regels = deelTicketIn([regel('r1', 'champignons', 'champignons', 250, 'g')], frigo, DAG);
    assert.equal(regels[0].groep, 'extra');
    assert.equal(som(zetTicketInHuis(frigo, regels, DAG, ZATERDAG), 'champignons'), 500);
  });

  test('6. Eén product voor twee gerechten (100 g + 130 g), één ticketregel 500 g: in totaal 500 g', () => {
    const frigo = [vanLijst('a', 'pasta_spaghetti', 100, 'g', ZATERDAG), vanLijst('b', 'pasta_spaghetti', 130, 'g', ZATERDAG)];
    const regels = kiesGroep(deelTicketIn([regel('r1', 'spaghetti', 'pasta_spaghetti', 500, 'g')], frigo, DAG), 'lijst', true);
    const na = zetTicketInHuis(frigo, regels, DAG, ZATERDAG);
    assert.equal(som(na, 'pasta_spaghetti'), 500);
    assert.equal(na.length, 2, 'beide lijstproducten blijven (elk vinkje op de lijst blijft staan)');
  });

  test('6b. Minder gekocht dan de lijst vroeg: het product in huis gaat omlaag, nooit onder nul', () => {
    const frigo = [vanLijst('a', 'pasta_spaghetti', 300, 'g', ZATERDAG), vanLijst('b', 'pasta_spaghetti', 300, 'g', ZATERDAG)];
    const regels = kiesGroep(deelTicketIn([regel('r1', 'spaghetti', 'pasta_spaghetti', 500, 'g')], frigo, DAG), 'lijst', true);
    const na = zetTicketInHuis(frigo, regels, DAG, ZATERDAG);
    assert.equal(som(na, 'pasta_spaghetti'), 500);
    assert.ok(na.every((f) => (f.hoeveelheid ?? 0) > 0));
  });

  test('7. Twee keer hetzelfde op het ticket (extra): één product met 2 stuks', () => {
    const regels = deelTicketIn([regel('r1', 'manchego', 'manchego', 1, 'stuk'), regel('r2', 'manchego', 'manchego', 1, 'stuk')], [], DAG);
    const na = zetTicketInHuis([], regels, DAG, ZATERDAG);
    assert.equal(na.length, 1);
    assert.equal(na[0].hoeveelheid, 2);
  });

  test('7b. Twee ticketregels voor een product dat al in huis ligt via de lijst: samen geteld, niet dubbel', () => {
    const frigo = [vanLijst('k', 'kaas_gruyere', 150, 'g', ZATERDAG)];
    const regels = kiesGroep(deelTicketIn([regel('r1', 'gruyère', 'kaas_gruyere', 150, 'g'), regel('r2', 'gruyère', 'kaas_gruyere', 150, 'g')], frigo, DAG), 'lijst', true);
    assert.equal(som(zetTicketInHuis(frigo, regels, DAG, ZATERDAG), 'kaas_gruyere'), 300);
  });

  test('8. Geen leesbare datum (of een dag in de toekomst): vandaag', () => {
    assert.equal(ticketDag({ datum: null }, ZATERDAG), DAG);
    assert.equal(ticketDag({ datum: 'gisteren' }, ZATERDAG), DAG);
    assert.equal(ticketDag({ datum: '2026-12-25' }, ZATERDAG), DAG);
    assert.equal(ticketDag({ datum: '2026-02-30' }, ZATERDAG), DAG);
    assert.equal(ticketDag(undefined, ZATERDAG), DAG);
  });

  test('9. Geen voeding (tandpasta): "extra gekocht", maar niet aangevinkt', () => {
    const r = deelTicketIn([regel('r1', 'tandpasta', undefined, 75, 'ml', false)], [], DAG)[0];
    assert.equal(r.groep, 'extra');
    assert.equal(r.gekozen, false);
  });

  test('10. Alles selecteren per groep raakt de andere groep niet', () => {
    const frigo = [vanLijst('s', 'pasta_spaghetti', 230, 'g', ZATERDAG)];
    const regels = deelTicketIn([regel('r1', 'spaghetti', 'pasta_spaghetti', 500, 'g'), regel('r2', 'druiven', 'druiven', 1, 'stuk')], frigo, DAG);
    const alles = kiesGroep(regels, 'lijst', true);
    assert.deepEqual(alles.map((r) => r.gekozen), [true, true]);
    const geenExtra = kiesGroep(alles, 'extra', false);
    assert.deepEqual(geenExtra.map((r: IngedeeldeRegel) => r.gekozen), [true, false]);
  });

  test('regressie: zonder te herleiden hoeveelheid blijft het product in huis zoals het was (niet dubbel)', () => {
    const frigo = [vanLijst('g', 'grana_padano', 200, 'g', ZATERDAG)];
    const regels = kiesGroep(deelTicketIn([regel('r1', 'grana padano', 'grana_padano', 1, 'stuk')], frigo, DAG), 'lijst', true);
    assert.deepEqual(zetTicketInHuis(frigo, regels, DAG, ZATERDAG), frigo);
  });

  test('regressie: de dag van een tijdstip volgt het toestel', () => {
    assert.equal(lokaleDag(new Date(2026, 10, 29, 23, 30)), '2026-11-29');
  });

  test('regressie (testronde): "champignon" in het enkelvoud wordt champignons', () => {
    assert.equal(herkenIngredient('champignon'), 'champignons');
    assert.equal(herkenIngredient('Champignon'), 'champignons');
    assert.equal(herkenIngredient('wc-papier'), undefined);
  });
});
