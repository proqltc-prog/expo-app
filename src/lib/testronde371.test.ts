// WEEK-371: uitgebreide testronde — In huis, boodschappenlijst en weekmenu samen. Elk scenario is één zin; samen
// vormen ze de lijst van gedane testen. Zelf toegevoegde producten (manueel, scanner, kasticket) moeten meetellen
// voor gerechten uit de databank én voor eigen gerechten van het gezin.
import { describe, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { pasFrigoAan, receptFrigo, trekFrigoAf, verwijderUitFrigo, voegZelfToe, wijzigReceptHoeveelheid, type FrigoItem } from '@/lib/frigo';
import { voegLosToe, voegPlannerToe } from '@/lib/frigoSheets';
import { ticketNaarInHuis, type TicketRegel } from '@/lib/kasticket';
import { vinkAf, voegPlanToe, type LijstItem } from '@/lib/lijst';
import { lijstNaFrigo, raaktLijst, verlaagReceptHoeveelheid } from '@/lib/lijstNaFrigo';
import { eigenNaarPlanRecept, zonderReceptVanLijst } from '@/lib/planner/kies';
import { zetGedaan } from '@/lib/planner/gedaan';
import { alInHuisNamen, IN_HUIS_DREMPEL, inHuisScore } from '@/lib/planner/frigovoorrang';
import { testPool } from '@/lib/planner/testrecepten';
import { markeerOntbrekend, werkOntbrekendBij } from '@/lib/planner/status';
import { kantEnKlaarInHuis } from '@/lib/kantEnKlaar';
import type { EigenRecept } from '@/lib/eigenrecepten';
import type { PlanDag, PlanRecept, Weekplan } from '@/lib/planner/types';

const NU = new Date('2026-11-29T18:00:00.000Z');
const SLEUTEL = 'testronde';
const pool = testPool('nl', { volwassenen: 2, kinderen: 0 });
const curry = pool[0].recept; // linzen, kokosmelk, currypasta, rijst, spinazie
const pasta = pool[1].recept; // spaghetti, parmezaan, boter
const gezin = { volwassenen: 2, kinderen: 0 };

const eigen: EigenRecept = {
  id: 'eigen-1', naam: 'Oma\'s stoofpot', soort: 'vlees', minuten: 60, stijlen: [], bijgewerkt: NU.toISOString(), stappen: ['Stoven.'],
  ingredienten: [
    { code: 'aardappel', naam: 'aardappel', hoeveelheid: 250, eenheid: 'g' },
    { code: 'wortel', naam: 'wortel', hoeveelheid: 100, eenheid: 'g' },
    { naam: 'Oma\'s kruidenmix', hoeveelheid: 5, eenheid: 'g' },
  ],
};
const eigenPlan = eigenNaarPlanRecept(eigen, gezin);

const dag = (d: PlanDag['dag'], recept: PlanRecept, extra: Partial<PlanDag> = {}): PlanDag => ({ dag: d, recept, bevestigd: true, ...extra });
const plan = (dagen: PlanDag[]): Weekplan => ({ dagen, kooktijden: [], stijlen: [], taal: 'nl', porties: 2, bron: 'db', gemaaktOp: NU.toISOString() });
const lijstVoor = (dagen: PlanDag[], frigo: FrigoItem[] = []) => voegPlanToe([], dagen, 'nl', (items) => trekFrigoAf(items, frigo), SLEUTEL);
const open = (lijst: readonly LijstItem[], code: string) => lijst.filter((i) => i.recept && !i.afgevinkt && i.code === code);
const nodig = (lijst: readonly LijstItem[], code: string) => open(lijst, code).reduce((s, i) => s + (i.hoeveelheid ?? 0), 0);
const cat = (code: string, naam: string, afdeling: FrigoItem['afdeling']) => ({ code, naam, afdeling }) as never;

describe('1. Zelf toegevoegde producten en de boodschappenlijst', () => {
  test('1.1 Een ingrediënt dat je via het zoeken toevoegt, gaat van de lijst van een databankgerecht', () => {
    const frigo = voegPlannerToe([], cat('boter', 'boter', 'zuivel-eieren'), NU, 500);
    assert.equal(nodig(lijstVoor([dag('zaterdag', pasta)], frigo), 'boter'), 0);
  });

  test('1.2 Een herkende naam die je zelf intikt ("Beurre"), gaat ook van de lijst', () => {
    const frigo = voegLosToe([], 'Beurre', NU, { hoeveelheid: 500, eenheid: 'g' });
    assert.equal(nodig(lijstVoor([dag('zaterdag', pasta)], frigo), 'boter'), 0);
  });

  test('1.3 Een gescand product met een gewone naam ("Spaghetti") telt mee voor de lijst', () => {
    const frigo = voegZelfToe([], 'Spaghetti', NU, { hoeveelheid: 1, eenheid: 'kg' });
    assert.equal(nodig(lijstVoor([dag('zaterdag', pasta)], frigo), 'pasta_spaghetti'), 0);
  });

  test('1.4 Een gescand merkproduct ("Barilla – Spaghetti n.5") telt niet mee: het blijft op de lijst', () => {
    const frigo = voegZelfToe([], 'Barilla – Spaghetti n.5', NU, { hoeveelheid: 500, eenheid: 'g' });
    assert.ok(nodig(lijstVoor([dag('zaterdag', pasta)], frigo), 'pasta_spaghetti') > 0);
  });

  test('1.5 Een kasticketregel met ingrediëntcode gaat van de lijst', () => {
    const regel: TicketRegel = { id: 'r1', tekst: 'PARMIGIANO 200G', naam: 'parmezaan', code: 'kaas_parmezaan', hoeveelheid: 200, eenheid: 'g', afdeling: 'zuivel-eieren', voeding: true, gekozen: true } as TicketRegel;
    const frigo = ticketNaarInHuis([], [regel], NU);
    assert.equal(nodig(lijstVoor([dag('zaterdag', pasta)], frigo), 'kaas_parmezaan'), 0);
  });

  test('1.6 Een kasticketregel zonder code maar met herkenbare naam ("Courgettes") telt mee', () => {
    const regel = { id: 'r2', tekst: 'COURGETTES', naam: 'Courgettes', hoeveelheid: 1000, eenheid: 'g', afdeling: 'groenten-fruit', voeding: true, gekozen: true } as TicketRegel;
    const frigo = ticketNaarInHuis([], [regel], NU);
    assert.equal(receptFrigo(frigo).length, 1);
  });

  test('1.7 Te weinig in huis: enkel het tekort blijft op de lijst', () => {
    const volledig = nodig(lijstVoor([dag('zaterdag', pasta)]), 'kaas_parmezaan');
    const frigo = voegPlannerToe([], cat('kaas_parmezaan', 'parmezaan', 'zuivel-eieren'), NU, 30);
    assert.equal(nodig(lijstVoor([dag('zaterdag', pasta)], frigo), 'kaas_parmezaan'), volledig - 30);
  });

  test('1.8 Andere eenheid in huis (1 kg rijst, recept in g) wordt omgerekend', () => {
    const frigo = voegZelfToe([], 'rijst', NU, { hoeveelheid: 1, eenheid: 'kg', code: 'rijst', bron: 'planner' });
    assert.equal(nodig(lijstVoor([dag('vrijdag', curry)], frigo), 'rijst'), 0);
  });

  test('1.9 Een los product zonder ingrediënt (tandpasta) verandert niets aan de lijst', () => {
    const frigo = voegLosToe([], 'Tandpasta', NU);
    assert.deepEqual(lijstVoor([dag('zaterdag', pasta)], frigo), lijstVoor([dag('zaterdag', pasta)]));
    assert.equal(raaktLijst([], frigo), false);
  });

  test('1.10 Kant-en-klare gerechten in huis halen niets van de lijst en worden gemeld', () => {
    const frigo = voegLosToe([], 'Mini pizzas tomates mozzarella', NU, { hoeveelheid: 12, eenheid: 'stuk' });
    assert.equal(receptFrigo(frigo).length, 0);
    assert.deepEqual(kantEnKlaarInHuis(frigo, 'nl'), ['Mini pizzas tomates mozzarella']);
  });
});

describe('2. Boodschappenlijst ↔ In huis', () => {
  const start = () => lijstVoor([dag('vrijdag', curry), dag('zaterdag', pasta)]);

  test('2.1 Afvinken op de lijst zet het product in In huis, gekoppeld aan de lijst', () => {
    const lijst = start();
    const rijst = open(lijst, 'rijst')[0];
    const frigo = pasFrigoAan([], [rijst], true, NU);
    assert.equal(frigo.length, 1);
    assert.equal(frigo[0].lijstId, rijst.id);
  });

  test('2.2 Afvinken ongedaan maken haalt het product weer uit In huis', () => {
    const rijst = open(start(), 'rijst')[0];
    const frigo = pasFrigoAan(pasFrigoAan([], [rijst], true, NU), [{ ...rijst, afgevinkt: true }], false, NU);
    assert.equal(frigo.length, 0);
  });

  test('2.3 Een gekocht product weghalen in In huis zet het weer open op de lijst, met melding', () => {
    const lijst = start();
    const rijst = open(lijst, 'rijst')[0];
    const frigo = pasFrigoAan([], [rijst], true, NU);
    const afgevinkt = vinkAf(lijst, [rijst.id], true);
    const r = lijstNaFrigo(afgevinkt, [dag('vrijdag', curry), dag('zaterdag', pasta)], 'nl', verwijderUitFrigo(frigo, [frigo[0].id]), SLEUTEL);
    assert.equal(open(r.lijst, 'rijst').length, 1);
    assert.equal(r.terug.length, 1);
  });

  test('2.4 Een gekocht product verlagen in In huis zet enkel het tekort op de lijst', () => {
    const lijst = start();
    const rijst = open(lijst, 'rijst')[0];
    const frigo = pasFrigoAan([], [rijst], true, NU);
    const r = lijstNaFrigo(vinkAf(lijst, [rijst.id], true), [dag('vrijdag', curry), dag('zaterdag', pasta)], 'nl', verlaagReceptHoeveelheid(frigo, [frigo[0].id], 20), SLEUTEL);
    assert.equal(nodig(r.lijst, 'rijst'), (rijst.hoeveelheid ?? 0) - 20);
  });

  test('2.5 Een product in huis verhogen haalt het van de lijst (WEEK-363)', () => {
    const voor = voegPlannerToe([], cat('boter', 'boter', 'zuivel-eieren'), NU, 1);
    const na = wijzigReceptHoeveelheid(voor, [voor[0].id], 500);
    assert.equal(raaktLijst(voor, na), true);
    assert.equal(nodig(lijstNaFrigo(start(), [dag('zaterdag', pasta)], 'nl', na, SLEUTEL).lijst, 'boter'), 0);
  });

  test('2.6 Losse producten op de lijst blijven staan als In huis wijzigt', () => {
    const lijst = [...start(), { id: 'extra-1', naam: 'tandpasta', categorie: 'extra', afgevinkt: false } as LijstItem];
    const r = lijstNaFrigo(lijst, [dag('zaterdag', pasta)], 'nl', voegPlannerToe([], cat('boter', 'boter', 'zuivel-eieren'), NU, 500), SLEUTEL);
    assert.ok(r.lijst.some((i) => i.id === 'extra-1'));
  });

  test('2.8 Het ontbrekende ingrediënt weer toevoegen haalt de melding "ontbreekt" weg (gevonden in de gebruikerstest)', () => {
    const frigo = voegPlannerToe([], cat('boter', 'boter', 'zuivel-eieren'), NU, 500);
    const metOntbrekend = markeerOntbrekend(plan([dag('zaterdag', pasta)]), frigo, []);
    assert.ok(metOntbrekend.dagen[0].ontbreekt?.length);
    assert.equal(werkOntbrekendBij(metOntbrekend, voegPlannerToe([], cat('boter', 'boter', 'zuivel-eieren'), NU, 200)).dagen[0].ontbreekt, undefined);
  });

  test('2.9 Toevoegen bij In huis werkt ook het weekmenu bij, niet enkel de lijst', () => {
    const code = readFileSync(join(__dirname, '..', 'opslag', 'lijstBijPlan.ts'), 'utf8');
    assert.match(code, /werkOntbrekendBij\(p, frigo\)/);
  });

  test('2.7 Een ingrediënt van een bevestigd gerecht weghalen uit In huis markeert het als ontbrekend', () => {
    const frigo = voegPlannerToe([], cat('boter', 'boter', 'zuivel-eieren'), NU, 500);
    const p = markeerOntbrekend(plan([dag('zaterdag', pasta)]), frigo, []);
    assert.ok((p.dagen[0].ontbreekt ?? []).length > 0);
  });
});

describe('3. Weekmenu met databankgerechten', () => {
  test('3.1 Een bevestigd databankgerecht zet al zijn ingrediënten op de lijst (behalve basisvoorraad)', () => {
    const lijst = lijstVoor([dag('vrijdag', curry)]);
    assert.ok(lijst.length >= 4);
    assert.ok(!lijst.some((i) => ['water', 'zout', 'zwarte_peper'].includes(i.code ?? '')));
  });

  test('3.2 Twee gerechten met hetzelfde ingrediënt: de lijst telt het samen per gerecht', () => {
    const lijst = lijstVoor([dag('vrijdag', pasta), dag('zaterdag', pasta)]);
    assert.equal(open(lijst, 'boter').length, 2);
  });

  test('3.3 Een ander gerecht kiezen haalt de ingrediënten van het oude gerecht van de lijst', () => {
    const lijst = lijstVoor([dag('vrijdag', curry), dag('zaterdag', pasta)]);
    const { over, verwijderd } = zonderReceptVanLijst(lijst, 'vrijdag', curry.naam);
    assert.ok(verwijderd > 0);
    assert.equal(open(over, 'linzen').length, 0);
    assert.ok(open(over, 'boter').length > 0);
  });

  test('3.4 Gekookt haalt de gebruikte hoeveelheid uit In huis, ook van zelf toegevoegde producten', () => {
    const frigo = voegLosToe([], 'Beurre', NU, { hoeveelheid: 500, eenheid: 'g' });
    const r = zetGedaan(plan([dag('zaterdag', pasta)]), 0, true, frigo);
    const boter = r.frigo.find((f) => f.naam === 'Beurre');
    assert.ok(boter && (boter.hoeveelheid ?? 0) < 500);
  });

  test('3.5 Gekookt ongedaan maken zet de producten terug in In huis', () => {
    const frigo = voegLosToe([], 'Beurre', NU, { hoeveelheid: 500, eenheid: 'g' });
    const gekookt = zetGedaan(plan([dag('zaterdag', pasta)]), 0, true, frigo);
    const terug = zetGedaan(gekookt.plan, 0, false, gekookt.frigo);
    assert.equal(terug.frigo.find((f) => f.naam === 'Beurre')?.hoeveelheid, 500);
  });

  test('3.6 Een los product (tandpasta) blijft na Gekookt in huis', () => {
    const frigo = voegLosToe([], 'Tandpasta', NU);
    assert.equal(zetGedaan(plan([dag('zaterdag', pasta)]), 0, true, frigo).frigo.length, 1);
  });

  test('3.7 De weekplanner geeft voorrang aan een gerecht met wat je zelf toevoegde', () => {
    const frigo = voegLosToe([], 'linzen', NU, { hoeveelheid: 500, eenheid: 'g' });
    assert.ok(inHuisScore(curry.ingredienten, frigo, NU) > inHuisScore(pasta.ingredienten, frigo, NU));
  });

  test('3.8 Het label "Al in huis" toont het zelf toegevoegde ingrediënt bij het gerecht', () => {
    const frigo = voegLosToe([], 'Lentilles', NU, { hoeveelheid: 500, eenheid: 'g' });
    assert.deepEqual(alInHuisNamen(curry.ingredienten, frigo, 'nl'), ['linzen']);
  });

  test('3.9 Lijst in het Frans en In huis in het Nederlands: het ingrediënt wordt toch afgetrokken', () => {
    const frigo = voegLosToe([], 'boter', NU, { hoeveelheid: 500, eenheid: 'g' });
    const lijst = voegPlanToe([], [dag('zaterdag', pasta)], 'fr', (items) => trekFrigoAf(items, frigo), SLEUTEL);
    assert.equal(nodig(lijst, 'boter'), 0);
  });

  test('3.10 Gekookt met te weinig in huis: enkel wat er is gaat eruit, niets wordt negatief', () => {
    const frigo = voegLosToe([], 'parmezaan', NU, { hoeveelheid: 10, eenheid: 'g', code: 'kaas_parmezaan', bron: 'planner' } as never);
    const r = zetGedaan(plan([dag('zaterdag', pasta)]), 0, true, frigo);
    assert.equal(r.frigo.filter((f) => (f.hoeveelheid ?? 0) < 0).length, 0);
    assert.equal(r.frigo.some((f) => f.naam === 'parmezaan'), false);
  });

  test('3.11 Een dag uit het weekmenu halen haalt zijn ingrediënten van de lijst, de rest blijft', () => {
    const lijst = lijstVoor([dag('vrijdag', curry), dag('zaterdag', pasta)]);
    const { over } = zonderReceptVanLijst(lijst, 'zaterdag', pasta.naam);
    assert.equal(open(over, 'boter').length, 0);
    assert.ok(open(over, 'linzen').length > 0);
  });

  test('3.12 Boter of melk in huis stuurt het weekmenu niet (basisvoorraad, gevonden in de gebruikerstest)', () => {
    const frigo = voegLosToe(voegLosToe([], 'boter', NU, { hoeveelheid: 500, eenheid: 'g' }), 'melk', NU, { hoeveelheid: 2000, eenheid: 'ml' });
    assert.ok(inHuisScore(pasta.ingredienten, frigo, NU) < IN_HUIS_DREMPEL);
    assert.deepEqual(alInHuisNamen(pasta.ingredienten, frigo, 'nl'), []);
  });
});

describe('4. Weekmenu met eigen gerechten van het gezin', () => {
  test('4.1 Een eigen gerecht zet zijn ingrediënten op de lijst, geschaald voor het gezin', () => {
    const lijst = lijstVoor([dag('zondag', eigenPlan)]);
    assert.equal(nodig(lijst, 'aardappel'), 500);
  });

  test('4.2 Een zelf toegevoegd ingrediënt gaat van de lijst van een eigen gerecht', () => {
    const frigo = voegLosToe([], 'pommes de terre', NU, { hoeveelheid: 1, eenheid: 'kg' });
    assert.equal(nodig(lijstVoor([dag('zondag', eigenPlan)], frigo), 'aardappel'), 0);
  });

  test('4.3 Een eigen ingrediënt zonder code ("Oma\'s kruidenmix") gaat van de lijst als je het zelf in huis zet', () => {
    const lijst = lijstVoor([dag('zondag', eigenPlan)], voegLosToe([], 'Oma\'s kruidenmix', NU, { hoeveelheid: 50, eenheid: 'g' }));
    assert.equal(lijst.filter((i) => i.naam === 'Oma\'s kruidenmix' && !i.afgevinkt).length, 0);
  });

  test('4.4 Gekookt van een eigen gerecht verbruikt ook het eigen ingrediënt zonder code', () => {
    const frigo = voegLosToe([], 'Oma\'s kruidenmix', NU, { hoeveelheid: 50, eenheid: 'g' });
    const r = zetGedaan(plan([dag('zondag', eigenPlan)]), 0, true, frigo);
    assert.equal(r.frigo[0].hoeveelheid, 40);
  });

  test('4.5 Gekookt van een eigen gerecht verbruikt de zelf toegevoegde aardappelen', () => {
    const frigo = voegLosToe([], 'aardappelen', NU, { hoeveelheid: 1000, eenheid: 'g' });
    assert.equal(zetGedaan(plan([dag('zondag', eigenPlan)]), 0, true, frigo).frigo[0].hoeveelheid, 500);
  });

  test('4.6 Het label "Al in huis" werkt ook bij een eigen gerecht', () => {
    const frigo = voegLosToe([], 'wortelen', NU, { hoeveelheid: 500, eenheid: 'g' });
    assert.deepEqual(alInHuisNamen(eigenPlan.ingredienten, frigo, 'nl'), ['wortel']);
  });

  test('4.8 Het label "Al in huis" en de voorrang tellen ook een eigen product met dezelfde naam als een eigen ingrediënt', () => {
    const frigo = voegLosToe([], "Oma's kruidenmix", NU, { hoeveelheid: 50, eenheid: 'g' });
    assert.deepEqual(alInHuisNamen(eigenPlan.ingredienten, frigo, 'nl'), ["Oma's kruidenmix"]);
    assert.ok(inHuisScore(eigenPlan.ingredienten, frigo, NU) > 0);
  });

  test('4.7 Databank- en eigen gerecht samen: een gedeeld product in huis dekt eerst het eerste gerecht', () => {
    const met = { ...pasta, ingredienten: [...pasta.ingredienten, { naam: 'aardappel', code: 'aardappel', hoeveelheid: 300, eenheid: 'g' }] };
    const frigo = voegLosToe([], 'aardappel', NU, { hoeveelheid: 600, eenheid: 'g' });
    const lijst = lijstVoor([dag('zaterdag', met), dag('zondag', eigenPlan)], frigo);
    assert.equal(nodig(lijst, 'aardappel'), 300 + 500 - 600);
  });
});

describe('5. Gevonden in de gebruikerstest (webversie)', () => {
  test('5.1 Een gescand pak spaghetti ("Barilla – Spaghetti Nº5") wordt herkend als spaghetti en telt mee', async () => {
    const { ingredientVoorGescand } = await import('@/lib/scanIngredient');
    assert.equal(ingredientVoorGescand({ naam: 'Spaghetti Nº5', categorieen: ['en:pastas', 'en:spaghetti'] }), 'pasta_spaghetti');
    const frigo = voegZelfToe([], 'Barilla – Spaghetti Nº5', NU, { code: 'pasta_spaghetti' });
    assert.equal(nodig(lijstVoor([dag('zaterdag', pasta)], frigo), 'pasta_spaghetti'), 0);
  });

  test('5.2 Gescande melk en kokosmelk worden herkend, een merkproduct zonder ingrediënt (tandpasta) niet', async () => {
    const { ingredientVoorGescand } = await import('@/lib/scanIngredient');
    assert.equal(ingredientVoorGescand({ naam: 'Lait demi-écrémé', categorieen: [] }), 'halfvolle_melk');
    assert.equal(ingredientVoorGescand({ naam: 'Lait de coco', categorieen: [] }), 'kokosmelk');
    assert.equal(ingredientVoorGescand({ naam: 'Tandpasta Total', categorieen: [] }), undefined);
  });

  test('5.3 Zelf kiezen toont de eigen gerechten ook als ze niet bij de kooktijd of keuken passen, met uitleg', async () => {
    const { eigenKeuzes } = await import('@/lib/planner/kies');
    const filter = { moment: 'avond', kooktijden: ['snel'], stijlen: ['italiaans'], vermijd: [], soorten: [], zoek: '', taal: 'nl' } as never;
    const r = eigenKeuzes([eigen], filter);
    assert.equal(r.recepten.length, 1);
    assert.equal(r.buitenFilter, true);
    assert.deepEqual(eigenKeuzes([], filter), { recepten: [], buitenFilter: false });
  });

  test('5.4 Enter in het zoekveld van In huis gebruikt de volledige tekst, ook als je snel typt', () => {
    const code = readFileSync(join(__dirname, '..', 'ui', 'inHuisInvoer.tsx'), 'utf8');
    assert.match(code, /onSubmitEditing=\{\(\) => kies\(voorstelBijEnter\(inHuisVoorstellen\(zoek, taal, eerder\), zoek, taal\)\)\}/);
  });
});
