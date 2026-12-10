import { PALET } from '@/lib/thema';
import { ComponentProps, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { aantalProducten, codeVan, FrigoItem, FrigoRegel, frigoSecties, herkenIngredient, LosWijziging, mistHoeveelheid, regelsInTaal, teltVoorRecepten, verwijderUitFrigo, wijzigLos, wijzigReceptHoeveelheid, zetHoudbaarheid } from '@/lib/frigo';
import { TwijfelMelding } from '@/ui/twijfelMelding';
import { twijfelHoeveelheid } from '@/lib/hoeveelheidControle';
import { filterInHuis, inHuisVoorCode, inHuisVoorNaam } from '@/lib/inHuisZoeken';
import { vandaag } from '@/lib/houdbaarheid';
import { DatumKiezer } from '@/ui/datumKiezer';
import { markeerOntbrekend } from '@/lib/planner/status';
import { wijzigPlan } from '@/opslag/plan';
import { koppelingGedaan, laadFrigo, wijzigFrigo, zetKoppelingGedaan } from '@/opslag/frigo';
import { wisselGroep, zichtbareRegels } from '@/lib/groepen';
import { CatalogusItem, koppelBronnen, legeTabUitleg, sheetThema, voegLosToe, voegPlannerToe } from '@/lib/frigoSheets';
import { bijWijziging } from '@/opslag/sync';
import { datumKort, dagSleutel, hoeveelheidTekst, LOCALE, Sleutel } from '@/i18n';
import { Bolletje, GroepIcoon, GroepKop, OverzichtVak, StatusLabel } from '@/ui/voorraadBeeld';
import { afdelingStijl, geldigOverzichtFilter, inHuisOverzicht, inHuisStatus, KLEUREN, pastBijOverzicht, wisselOverzichtFilter, type OverzichtFilter, korteDag, nodigLabel, type AfdelingStijl, type InHuisStatus } from '@/lib/voorraadBeeld';
import { GEEN_GERECHT } from '@/lib/frigoPerGerecht';
import { useTaal } from '@/ui/taal';
import { usePaginaInfo } from '@/ui/paginaInfo';
import { LosPopup, PopupOpties } from '@/ui/losPopup';
import { InHuisInvoer } from '@/ui/inHuisInvoer';
import { KasticketVenster } from '@/ui/kasticketVenster';
import { AFDELINGEN, afdelingVan } from '@/data/ingredienten';
import { zetTicketInHuis as zetTicketInHuisNietDubbel, type IngedeeldeRegel } from '@/lib/kasticketLijst';
import { IcoonKnop } from '@/ui/icoonKnop';
import { LosVoorstel, staatErAl, uitFrigo, uitLijst, voegSamen } from '@/lib/losVoorstellen';
import { laadLosVoorstellen, onthoudLosVoorstel } from '@/opslag/losVoorstellen';
import { laadLijst } from '@/opslag/lijst';
import type { LijstItem } from '@/lib/lijst';
import { LIJST_ALLES_TEKENEN } from '@/lib/lijst';
import { andereWeergave, ZOEKEN_STANDAARD_OPEN } from '@/lib/lijstKop';
import type { Weergave } from '@/lib/lijst';
import { frigoPerGerecht } from '@/lib/frigoPerGerecht';
import { openBevestigdeDagen } from '@/lib/planner/dagBevestigen';
import { inTaal } from '@/lib/planner/vertaal';
import type { Weekplan } from '@/lib/planner/types';
import { laadPlan } from '@/opslag/plan';
import { totaleHoeveelheid, verlaagReceptHoeveelheid, type TerugOpLijst } from '@/lib/lijstNaFrigo';
import { wijzigInHuis, zetLijstNaFrigo } from '@/opslag/lijstBijPlan';


// Het goedgekeurde thema van het weekmenu: petrol voor acties, oranje voor aandacht, papier als achtergrond.
const KLEUR = PALET.petrol; // WEEK-395: petrol = in huis en aanklikbaar
const PAPIER = PALET.papier;
const ORANJE = PALET.oranje;
const ORANJE_ZACHT = PALET.oranjeZacht;
const INKT = PALET.inkt;
const MUTED = PALET.grijs;
type IoniconNaam = ComponentProps<typeof Ionicons>['name'];

export default function Frigo() {
  const { t, tn, taal } = useTaal();
  // WEEK-177: uitleg via een infoknop rechtsboven in de koptekst; de tekst beschrijft beide sheets.
  const { popup } = usePaginaInfo({ pagina: 'frigo', kleur: KLEUR, infoLabel: t('pagina.infoKnop'), sluitLabel: t('pagina.sluiten') });
  const [frigo, setFrigo] = useState<FrigoItem[]>([]);
  // De popup voor een los product (WEEK-181/182): nieuw of bewerken; null = dicht. bewerkIds leeg = nieuw product.
  const [losPopup, setLosPopup] = useState<PopupOpties | null>(null);
  const [bewerkIds, setBewerkIds] = useState<string[] | null>(null);
  // WEEK-222: de popup bewerkt een receptingrediënt (enkel hoeveelheid en eenheid) in plaats van een los product.
  const [bewerkRecept, setBewerkRecept] = useState(false);
  // Welke afdelingen open staan (WEEK-124); standaard is alles ingeklapt.
  const [uitgeklapt, setUitgeklapt] = useState<Set<string>>(new Set());
  // WEEK-242: voor welk product de kalender van de houdbaarheid open staat (het oudste exemplaar), of null.
  // WEEK-286: zoeken en toevoegen ingeklapt achter het zoekicoon.
  const [zoekOpen, setZoekOpen] = useState(ZOEKEN_STANDAARD_OPEN);
  // WEEK-365: tijdens het zoeken toont In huis enkel wat bij de zoekterm past.
  const [zoekterm, setZoekterm] = useState('');
  // WEEK-378: filter via het overzicht bovenaan (nodig deze week / bijna vervallen); undefined = alles.
  const [gekozenOverzicht, setGekozenOverzicht] = useState<OverzichtFilter>(undefined);
  const filter = useDeferredValue(zoekterm.trim());
  // WEEK-287: bij het weekmenu per categorie of per gerecht, zoals op de boodschappenlijst.
  const [weergave, setWeergave] = useState<Weergave>('categorie');
  const [plan, setPlan] = useState<Weekplan | null>(null);
  // WEEK-288: eerder ingevulde andere producten (bewaard, op de lijst), voor de voorstellen bij het zoeken.
  const [bewaardeVoorstellen, setBewaardeVoorstellen] = useState<LosVoorstel[]>([]);
  const [lijstItems, setLijstItems] = useState<LijstItem[]>([]);
  const [kalenderVoor, setKalenderVoor] = useState<{ id: string; waarde?: string } | null>(null);
  // WEEK-322: wat na een wijziging hier terug op de boodschappenlijst kwam (popup, tot de gebruiker ze sluit).
  const [terugOpLijst, setTerugOpLijst] = useState<TerugOpLijst[]>([]);
  // WEEK-356: kasticket inlezen, en hoeveel producten er net bijkwamen (korte bevestiging).
  const [kasticketOpen, setKasticketOpen] = useState(false);
  const [ticketToegevoegd, setTicketToegevoegd] = useState(0);
  const zetTicketInHuis = async (regels: IngedeeldeRegel[], dag: string) => {
    setKasticketOpen(false);
    const aantal = regels.filter((r) => r.gekozen).length;
    if (!aantal) return;
    // WEEK-373: wat al via de boodschappenlijst in huis kwam, telt niet dubbel.
    await wijzig((f) => zetTicketInHuisNietDubbel(f, regels, dag, new Date()));
    setTicketToegevoegd(aantal);
    setUitgeklapt(new Set<string>(['overig', ...AFDELINGEN])); // alles open, zodat je ziet wat erbij kwam
    setTimeout(() => setTicketToegevoegd(0), 5000);
  };
  // WEEK-322: na verwijderen of verlagen: wat een bevestigd gerecht mist, komt terug op de lijst.
  const werkLijstBij = async () => {
    const terug = await zetLijstNaFrigo(taal);
    setTerugOpLijst(terug);
    laadLijst().then(setLijstItems);
  };
  // WEEK-363: elke wijziging bij In huis die de gerechten raakt (ook toevoegen of verhogen), werkt de lijst bij.
  const wijzig = async (fn: (f: FrigoItem[]) => FrigoItem[]) => {
    const { frigo: na, terug } = await wijzigInHuis(fn, taal);
    setFrigo(na);
    if (terug.length) setTerugOpLijst(terug);
    laadLijst().then(setLijstItems);
    return na;
  };

  // Opnieuw laden bij elk bezoek: de lijst kan intussen producten toegevoegd hebben.
  useFocusEffect(
    useCallback(() => {
      laadFrigo().then(setFrigo);
      laadPlan().then(setPlan);
      laadLosVoorstellen().then(setBewaardeVoorstellen);
      laadLijst().then(setLijstItems);
    }, [])
  );

  // Live: een ander gezinslid kocht iets of haalde iets uit de frigo (WEEK-8).
  useEffect(() => bijWijziging('frigo', () => laadFrigo().then(setFrigo)), []);
  useEffect(() => bijWijziging('plan', () => laadPlan().then(setPlan)), []);

  // Eenmalig: bestaande items koppelen aan de planner-frigo of los zetten (WEEK-71 deel 2). Verwijdert niets.
  useEffect(() => {
    koppelingGedaan().then(async (klaar) => {
      if (klaar) return;
      setFrigo(await wijzigFrigo(koppelBronnen));
      await zetKoppelingGedaan();
    });
  }, []);

  // + bij een losse naam (WEEK-182): eerst de popup met eenheid, hoeveelheid, categorie en houdbaarheid.
  // WEEK-288: een eerder product neemt de vorige hoeveelheid, eenheid en categorie mee.
  const openNieuwLos = (naam: string, v?: LosVoorstel) => {
    setBewerkIds(null);
    setLosPopup({ sleutel: `nieuw-${Date.now()}`, titel: t('frigo.toevoegenKop'), naam, hoeveelheid: v?.hoeveelheid, eenheid: v?.eenheid, afdeling: v?.afdeling ?? 'overig', toonEenheid: true, toonCategorie: true, toonHoudbaar: true, accent: KLEUR });
  };

  // Het potloodje naast een los product (WEEK-181): dezelfde popup, met de huidige waarden.
  const openBewerk = (regel: FrigoRegel) => {
    setBewerkIds(regel.ids);
    setBewerkRecept(false);
    setLosPopup({
      sleutel: `bewerk-${regel.sleutel}-${Date.now()}`,
      titel: t('frigo.bewerkKop'),
      naam: regel.naam,
      hoeveelheid: regel.hoeveelheid,
      eenheid: regel.eenheid,
      afdeling: regel.afdeling,
      houdbaarTot: regel.houdbaarTot,
      toonEenheid: true,
      toonCategorie: true,
      toonHoudbaar: true,
      accent: KLEUR, // WEEK-353: één kleur in In huis
    });
  };

  // WEEK-222/241: het potloodje bij een receptingrediënt: enkel de hoeveelheid (bv. 6 tomaten in plaats van 3).
  // De eenheid staat er als vaste tekst; de categorie blijft die van de app; de houdbaarheid heeft haar eigen link.
  const openBewerkRecept = (regel: FrigoRegel) => {
    setBewerkIds(regel.ids);
    setBewerkRecept(true);
    setLosPopup({
      sleutel: `recept-${regel.sleutel}-${Date.now()}`,
      titel: t('frigo.bewerkIngredientKop'),
      naam: regel.naam,
      hoeveelheid: regel.hoeveelheid,
      eenheid: regel.eenheid,
      afdeling: regel.afdeling,
      toonEenheid: false,
      toonCategorie: false,
      toonHoudbaar: false,
      hoeveelheidVerplicht: true,
      accent: KLEUR,
    });
  };

  // Bewaren uit de popup: een nieuw los product, of de wijziging van een bestaand product.
  const bewaarLos = async (w: LosWijziging) => {
    const opties = losPopup;
    const ids = bewerkIds;
    const recept = bewerkRecept;
    setLosPopup(null);
    setBewerkRecept(false);
    if (!opties) return;
    if (ids && recept) {
      if (w.hoeveelheid === undefined) return;
      const nieuw = w.hoeveelheid;
      // WEEK-322: lager dan wat er was → het product telt als gewone voorraad en het tekort komt op de lijst.
      await wijzig((f) => {
        const voor = totaleHoeveelheid(f, ids);
        const verlaagd = voor !== undefined && nieuw < voor;
        return verlaagd ? verlaagReceptHoeveelheid(f, ids, nieuw) : wijzigReceptHoeveelheid(f, ids, nieuw);
      });
      return;
    }
    if (ids) {
      await wijzig((f) => wijzigLos(f, ids, w));
      return;
    }
    onthoudLosVoorstel({ naam: opties.naam, hoeveelheid: w.hoeveelheid, eenheid: w.eenheid, afdeling: w.afdeling }).then(setBewaardeVoorstellen);
    // WEEK-353: is de naam een gekend ingrediënt, dan krijgt het product zijn code en telt het mee voor de gerechten.
    const code = herkenIngredient(opties.naam);
    await wijzig((f) => {
      const extra = { hoeveelheid: w.hoeveelheid, eenheid: w.eenheid, afdeling: w.afdeling, houdbaarTot: w.houdbaarTot };
      // WEEK-358: koos de gebruiker geen afdeling ("overig"), dan die van het herkende ingrediënt.
      return voegLosToe(f, opties.naam, new Date(), extra).map((x, i, alle) =>
        code && i === alle.length - 1 ? { ...x, bron: 'planner' as const, code, ...(x.afdeling === 'overig' ? { afdeling: afdelingVan(code) } : {}) } : x
      );
    });
  };

  // Een ingrediënt uit de productdatabank in de planner-frigo, met de hoeveelheid (WEEK-160/182).
  const voegCatalogusToe = async (item: CatalogusItem, hoeveelheid: number | undefined) => {
    await wijzig((f) => voegPlannerToe(f, item, new Date(), hoeveelheid));
  };

  // Op of weggegooid (WEEK-19). Geplande recepten die het product nodig hebben, krijgen "ingrediënt ontbreekt" (WEEK-13).
  const verwijder = async (ids: string[]) => {
    setFrigo((f) => verwijderUitFrigo(f, ids));
    let verwijderd: FrigoItem[] = [];
    const na = await wijzigFrigo((f) => {
      verwijderd = f.filter((x) => ids.includes(x.id));
      return verwijderUitFrigo(f, ids);
    });
    setFrigo(na);
    await wijzigPlan((plan) => markeerOntbrekend(plan, verwijderd, na));
    // WEEK-322/353: enkel een product dat meetelt voor de gerechten, kan een gerecht iets doen missen.
    if (verwijderd.some(teltVoorRecepten)) await werkLijstBij();
  };

  // Houdbaarheid (WEEK-20): geldt voor het oudste exemplaar, dat eerst in de frigo stond (ids[0]).
  // WEEK-242: de datum komt uit de kalender, dus ze is altijd geldig.
  const bewaarHoudbaar = async (id: string, iso: string) => {
    setKalenderVoor(null);
    setFrigo(await wijzigFrigo((f) => zetHoudbaarheid(f, id, iso)));
  };

  const wisHoudbaar = async (id: string) => {
    setFrigo(await wijzigFrigo((f) => zetHoudbaarheid(f, id, undefined)));
  };

  // WEEK-378: bolletje en labels per product (nodig voor het weekmenu, bijna vervallen, vervallen) en het overzicht bovenaan.
  const openDagen = useMemo(() => (plan ? openBevestigdeDagen(plan) : []), [plan]);
  const perIdStatus = useMemo(() => new Map(frigo.map((f) => [f.id, f])), [frigo]);
  const statusVan = (regel: FrigoRegel): InHuisStatus =>
    inHuisStatus(regel.ids.map((id) => perIdStatus.get(id)).filter((f): f is FrigoItem => !!f), regel.houdbaarTot, openDagen, new Date());
  const overzicht = useMemo(
    () => inHuisOverzicht(frigoSecties(frigo).flatMap((sec) => sec.regels).map(statusVan)),
    [frigo, openDagen], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // WEEK-378: tik op "nodig deze week" of "bijna vervallen" filtert; nog eens op hetzelfde vakje zet het uit.
  // Valt er niets meer onder, dan gaat het filter vanzelf uit (geldigOverzichtFilter).
  const overzichtFilter = geldigOverzichtFilter(gekozenOverzicht, overzicht);
  const overzichtIds = useMemo(() => {
    if (!overzichtFilter) return null;
    const ids = new Set<string>();
    for (const r of frigoSecties(frigo).flatMap((sec) => sec.regels)) if (pastBijOverzicht(statusVan(r), overzichtFilter)) r.ids.forEach((id) => ids.add(id));
    return ids;
  }, [frigo, openDagen, overzichtFilter]); // eslint-disable-line react-hooks/exhaustive-deps
  // WEEK-353: één lijst met alles wat in huis is; geen tabbladen meer.
  const zichtbaar = useMemo(() => {
    const gezocht = filter ? filterInHuis(frigo, filter, taal) : frigo;
    return overzichtIds ? gezocht.filter((f) => overzichtIds.has(f.id)) : gezocht;
  }, [frigo, filter, taal, overzichtIds]);
  // Met een filter (zoeken of overzicht) staan alle groepen open: je ziet meteen wat erbij hoort.
  const allesOpen = !!filter || !!overzichtFilter;
  // WEEK-365: wat in huis ligt (✓ bij het zoeken) wijzigen of verwijderen: de regel van In huis met die producten.
  const regelVoor = (v: { code: string } | { naam: string }): FrigoRegel | undefined => {
    const ids = new Set(('code' in v ? inHuisVoorCode(frigo, v.code) : inHuisVoorNaam(frigo, v.naam)).map((f) => f.id));
    const regels = frigoSecties(frigo).flatMap((sec) => regelsInTaal(sec.regels, frigo, taal));
    return regels.find((r) => r.ids.some((id) => ids.has(id)));
  };
  const wijzigInHuisVanuitZoeken = (v: { code: string } | { naam: string }) => {
    const regel = regelVoor(v);
    if (regel) (vasteEenheid(regel) ? openBewerkRecept : openBewerk)(regel);
  };
  const verwijderInHuisVanuitZoeken = (v: { code: string } | { naam: string }) => {
    const ids = ('code' in v ? inHuisVoorCode(frigo, v.code) : inHuisVoorNaam(frigo, v.naam)).map((f) => f.id);
    if (ids.length) verwijder(ids);
  };
  const groep = weergave;
  const secties = useMemo(
    () =>
      groep === 'recept'
        ? frigoPerGerecht(zichtbaar, plan ? openBevestigdeDagen(plan) : []).map((g) => ({
            key: g.sleutel,
            sleutel: g.sleutel,
            // WEEK-301: de namen in de taal van dit toestel, ook als een gezinslid in een andere taal afvinkte.
            regels: regelsInTaal(g.regels, zichtbaar, taal),
            title: g.dag && g.recept ? t('lijst.receptTitel', { dag: t(dagSleutel(g.dag)), recept: inTaal(g.recept, taal).naam }) : t('frigo.nietVoorWeekmenu'),
            data: allesOpen ? regelsInTaal(g.regels, zichtbaar, taal) : zichtbareRegels(regelsInTaal(g.regels, zichtbaar, taal), g.sleutel, uitgeklapt),
          }))
        : frigoSecties(zichtbaar).map((s) => ({ key: s.afdeling, sleutel: s.afdeling as string, regels: regelsInTaal(s.regels, zichtbaar, taal), title: t(`afdeling.${s.afdeling}` as Sleutel), data: allesOpen ? regelsInTaal(s.regels, zichtbaar, taal) : zichtbareRegels(regelsInTaal(s.regels, zichtbaar, taal), s.afdeling, uitgeklapt) })),
    [zichtbaar, taal, uitgeklapt, groep, plan, allesOpen]
  );
  const aantal = aantalProducten(frigo);
  const GERECHT_IN_HUIS: AfdelingStijl = { icoon: 'silverware-fork-knife', kleur: KLEUREN.inHuis, zacht: KLEUREN.inHuisZacht };
  const kopStijl = (sleutel: string): AfdelingStijl =>
    groep === 'recept' ? (sleutel === GEEN_GERECHT ? afdelingStijl('overig') : GERECHT_IN_HUIS) : afdelingStijl(sleutel);
  // WEEK-353: één kleur (petrol), zoals het weekmenu.
  const thema = sheetThema('planner');
  const perId = useMemo(() => new Map(frigo.map((f) => [f.id, f])), [frigo]);
  // Het potloodje: een ingrediënt met vaste eenheid (van het weekmenu of uit de app) past enkel de hoeveelheid aan;
  // al de rest (ook gescande producten) hoeveelheid, eenheid, categorie en houdbaarheid.
  const vasteEenheid = (regel: FrigoRegel) => regel.ids.every((id) => { const f = perId.get(id); return !!f?.code && !!f.eenheid; });

  // WEEK-286: één compacte regel met de teller, het zoekicoon en (bij andere producten) de scanner; het veld klapt open.
  const kop = (
    <View>
      <View style={s.gereedschap}>
        {(
          <Pressable
            style={[s.groepKnop, { backgroundColor: thema.accentZacht }]}
            onPress={() => setWeergave(andereWeergave(weergave))}
            accessibilityRole="button"
            accessibilityLabel={t('lijst.groepWissel', { huidig: t(weergave === 'recept' ? 'lijst.perRecept' : 'lijst.perCategorie') })}
          >
            <Ionicons name={weergave === 'recept' ? 'restaurant-outline' : 'grid-outline'} size={16} color={thema.accent} />
            <Text style={[s.groepKnopTekst, { color: thema.accent }]} numberOfLines={1}>{t(weergave === 'recept' ? 'lijst.perRecept' : 'lijst.perCategorie')}</Text>
            <Ionicons name="swap-vertical" size={14} color={MUTED} />
          </Pressable>
        )}
        <View style={s.vulling} />
        <IcoonKnop
          naam={zoekOpen ? 'close' : 'search'}
          label={t(zoekOpen ? 'lijst.zoekSluit' : 'lijst.zoekOpen')}
          kleur={thema.accent}
          aan={zoekOpen}
          onPress={() => {
            setZoekOpen((o) => !o);
            // WEEK-378: zoeken verbergt het overzicht; het overzichtsfilter mag dan niet onzichtbaar blijven gelden.
            setGekozenOverzicht(undefined);
            setZoekterm('');
          }}
        />
        {/* Scannen vanaf In huis (WEEK-47); WEEK-353: altijd. */}
        <IcoonKnop naam="scan-outline" label={t('frigo.scan')} kleur={thema.accent} onPress={() => router.navigate('/scan?van=frigo')} />
        {/* WEEK-370: kasticket inlezen altijd bovenaan, naast de scanner (vroeger enkel naast het open zoekveld). */}
        <IcoonKnop naam="receipt-outline" label={t('kasticket.knop')} kleur={thema.accent} onPress={() => setKasticketOpen(true)} />
      </View>
      {/* WEEK-370: de teller op een eigen regel, zodat hij niet afgekapt wordt naast de knoppen. */}
      {/* WEEK-239: een lege tab legt kort uit waarvoor hij dient; de volledige uitleg zit onder het info-icoon. */}
      {/* WEEK-378: overzicht bovenaan: in huis · nodig deze week · bijna vervallen. Bij zoeken of leeg: de tekst zoals vroeger. */}
      {aantal && !filter ? (
        <View style={s.overzicht}>
          <OverzichtVak getal={overzicht.totaal} tekst={t('frigo.overzichtInHuis')} kleur={KLEUREN.inHuisDonker} zacht={KLEUREN.inHuisZacht} icoon="home-outline" />
          <OverzichtVak
            getal={overzicht.nodig}
            tekst={t('frigo.overzichtNodig')}
            kleur={KLEUREN.inHuisDonker}
            zacht={PALET.petrolZacht}
            icoon="restaurant-outline"
            aan={overzichtFilter === 'nodig'}
            onPress={overzicht.nodig ? () => setGekozenOverzicht((f) => wisselOverzichtFilter(geldigOverzichtFilter(f, overzicht), 'nodig')) : undefined}
          />
          <OverzichtVak
            aan={overzichtFilter === 'bijna'}
            onPress={overzicht.bijna ? () => setGekozenOverzicht((f) => wisselOverzichtFilter(geldigOverzichtFilter(f, overzicht), 'bijna')) : undefined}
            getal={overzicht.bijna}
            tekst={t('frigo.overzichtBijna')}
            kleur={overzicht.vervallen ? KLEUREN.vervallenDonker : overzicht.bijna ? KLEUREN.bijnaDonker : MUTED}
            zacht={overzicht.vervallen ? KLEUREN.vervallenZacht : overzicht.bijna ? KLEUREN.bijnaZacht : PALET.mist}
            icoon="time-outline"
          />
        </View>
      ) : (
        <Text style={[aantal ? s.teller : s.uitleg, s.gereedschapTekst]} numberOfLines={2}>
          {filter ? (zichtbaar.length ? tn('frigo.zoekGevonden', aantalProducten(zichtbaar)) : t('frigo.zoekNietsInHuis')) : aantal ? tn('frigo.teller', aantal) : t(legeTabUitleg('huis'))}
        </Text>
      )}
      {zoekOpen && (
        <InHuisInvoer
          accent={thema.accent}
          accentZacht={thema.accentZacht}
          eerder={voegSamen(bewaardeVoorstellen, uitFrigo(frigo), uitLijst(lijstItems))}
          ingredientInHuis={(code) => frigo.some((f) => codeVan(f) === code)}
          productInHuis={(naam) => staatErAl(frigo.map((f) => f.naam), naam)}
          onIngredient={(item, h) => voegCatalogusToe(item, h)}
          onProduct={openNieuwLos}
          onZoek={setZoekterm}
          onWijzigInHuis={wijzigInHuisVanuitZoeken}
          onVerwijderInHuis={verwijderInHuisVanuitZoeken}
          autoFocus
        />
      )}
      {/* WEEK-356: nog niets in huis: meteen een kasticket inlezen. */}
      {!aantal && !zoekOpen && (
        <Pressable style={s.ticketKnop} onPress={() => setKasticketOpen(true)} accessibilityRole="button">
          <Ionicons name="receipt-outline" size={20} color={KLEUR} />
          <Text style={s.ticketKnopTekst}>{t('kasticket.knop')}</Text>
        </Pressable>
      )}
      {ticketToegevoegd > 0 && (
        <View style={s.ticketMelding} accessibilityRole="alert">
          <Ionicons name="checkmark-circle" size={18} color="#fff" />
          <Text style={s.ticketMeldingTekst}>{tn('kasticket.toegevoegd', ticketToegevoegd)}</Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={s.scherm}>
      {popup}
      {/* WEEK-322: popup meteen na het weghalen (kruisje) of verlagen: wat terug op de boodschappenlijst kwam en voor welk gerecht. */}
      <Modal visible={terugOpLijst.length > 0} transparent animationType="fade" onRequestClose={() => setTerugOpLijst([])}>
        <Pressable style={s.vensterAchtergrond} onPress={() => setTerugOpLijst([])}>
          <Pressable style={s.venster} onPress={() => undefined} accessibilityRole="alert">
            <View style={s.vensterKop}>
              <View style={s.vensterIcoon}>
                <Ionicons name="cart-outline" size={20} color={ORANJE} />
              </View>
              <Text style={s.vensterTitel}>{t('frigo.terugTitel')}</Text>
            </View>
            <Text style={s.vensterTekst}>{t('frigo.terugUitleg')}</Text>
            {terugOpLijst.map((r) => (
              <Text key={`${r.naam}|${r.recept}`} style={s.vensterRegel}>
                {`• ${r.naam}`}
                <Text style={s.vensterGerecht}>{`  ·  ${r.recept}`}</Text>
              </Text>
            ))}
            <View style={s.vensterKnoppen}>
              <Pressable style={[s.vensterKnop, s.vensterOk]} onPress={() => setTerugOpLijst([])} accessibilityRole="button">
                <Text style={s.vensterOkTekst}>{t('frigo.terugOk')}</Text>
              </Pressable>
              <Pressable
                style={[s.vensterKnop, s.vensterLijst]}
                onPress={() => {
                  setTerugOpLijst([]);
                  router.navigate('/lijst');
                }}
                accessibilityRole="button"
              >
                <Text style={s.vensterLijstTekst}>{t('frigo.naarLijst')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <LosPopup opties={losPopup} onSluit={() => setLosPopup(null)} onBewaar={bewaarLos} />
      <KasticketVenster zichtbaar={kasticketOpen} frigo={frigo} onSluit={() => setKasticketOpen(false)} onToevoegen={zetTicketInHuis} />
      {kalenderVoor && (
        <DatumKiezer
          waarde={kalenderVoor.waarde}
          vandaag={vandaag(new Date())}
          titel={t('frigo.houdbaarheid')}
          uitleg={t('frigo.houdbaarUitleg')}
          kleur={KLEUR}
          onKies={(iso) => bewaarHoudbaar(kalenderVoor.id, iso)}
          onSluit={() => setKalenderVoor(null)}
        />
      )}
      {/* Tabbladen bovenaan: altijd zichtbaar, ook als de lijst scrolt. */}
      {/* Schakelaar met een verhoogd actief vlak; de kleurstreep eronder hoort bij de actieve sheet (WEEK-75). */}
      {/* WEEK-240: geen tweede paginatitel meer; de titel staat al bovenaan het scherm. */}

      {/* De kop (sheets, zoeken, invoer) scrolt mee met de lijst. */}
      <SectionList
        // WEEK-392: alles meteen tekenen; anders toont de webversie enkel de eerste groepen (Dranken ontbrak).
        initialNumToRender={LIJST_ALLES_TEKENEN}
        sections={secties}
        ListHeaderComponent={kop}
        keyExtractor={(r) => r.sleutel}
        renderSectionHeader={({ section }) => {
          const stijl = kopStijl(section.sleutel);
          // WEEK-378: dezelfde getinte kop als op de boodschappenlijst; tik klapt open of dicht (WEEK-124).
          return (
            <View style={s.groepKopRij}>
              <GroepKop
                icoon={<GroepIcoon stijl={stijl} achtergrond="#fff" />}
                stijl={stijl}
                titel={section.title}
                teller={String(section.regels.length)}
                open={allesOpen || uitgeklapt.has(section.sleutel)}
                onPress={() => setUitgeklapt((o) => wisselGroep(o, section.sleutel))}
                extra={
                  <>
                    {/* WEEK-357: ook bij een dichte afdeling zie je dat er een hoeveelheid ontbreekt. */}
                    {section.regels.some((r) => r.hoeveelheid === undefined && r.ids.some((id) => { const f = perId.get(id); return !!f && mistHoeveelheid(f); })) && (
                      <Ionicons name="alert-circle" size={16} color={PALET.oranjeTekst} accessibilityLabel={t('frigo.hoeveelheidOntbreekt')} />
                    )}
                    {/* WEEK-368: ook bij een dichte afdeling zie je dat een hoeveelheid niet logisch lijkt. */}
                    {section.regels.some((r) => twijfelHoeveelheid(r.hoeveelheid, r.eenheid)) && <Ionicons name="help-circle" size={16} color={PALET.oranjeTekst} />}
                    {/* WEEK-378: iets vervalt bijna of is vervallen: ook zichtbaar bij een dichte groep. */}
                    {(() => {
                      const tonen = section.regels.map((r) => statusVan(r).toon);
                      const rood = tonen.some((x) => x === 'vervallen' || x === 'vandaag');
                      if (!rood && !tonen.includes('bijna')) return null;
                      return <Ionicons name="time" size={16} color={rood ? KLEUREN.vervallen : KLEUREN.bijna} accessibilityLabel={t('frigo.overzichtBijna')} />;
                    })()}
                  </>
                }
              />
            </View>
          );
        }}
        renderItem={({ item }) => {
          const st = statusVan(item);
          const locale = LOCALE[taal];
          // WEEK-378: het datumlabel zit in de kaart (vroeger een losse link eronder); tik opent de kalender (WEEK-242).
          const datumTekst = !st.houdbaarTot
            ? t('frigo.labelHoudbaarKies')
            : st.toon === 'vervallen'
              ? t('frigo.labelVervallen')
              : st.toon === 'vandaag'
                ? t('frigo.labelVandaag')
                : st.toon === 'bijna'
                  ? t('frigo.labelVervalt', { dag: korteDag('zondag', st.houdbaarTot, locale) })
                  : t('frigo.labelHoudbaar', { datum: datumKort(taal, st.houdbaarTot) });
          const datumToon = st.houdbaarTot && (st.toon === 'vervallen' || st.toon === 'vandaag' || st.toon === 'bijna') ? st.toon : 'gewoon';
          return (
            <View>
              <View style={[s.item, (st.toon === 'vervallen' || st.toon === 'vandaag') && s.itemVervallen]}>
                <Bolletje toon={st.toon} />
                <View style={s.tekstBlok}>
                  <Text style={s.naam}>{item.naam}</Text>
                  <View style={s.labels}>
                    {st.nodigVoor.length > 0 && <StatusLabel toon="nodig" icoon="restaurant-outline" tekst={t('frigo.labelVoor', { dagen: nodigLabel(st.nodigVoor, locale) })} />}
                    <StatusLabel
                      toon={datumToon}
                      icoon="calendar-outline"
                      tekst={datumTekst}
                      onPress={() => setKalenderVoor({ id: item.ids[0], waarde: item.houdbaarTot })}
                      label={t('frigo.houdbaarKies', { naam: item.naam })}
                    />
                    {item.houdbaarTot && (
                      <Pressable onPress={() => wisHoudbaar(item.ids[0])} accessibilityRole="button" accessibilityLabel={t('frigo.houdbaarWis')} hitSlop={8}>
                        <Ionicons name="close-circle-outline" size={16} color={MUTED} />
                      </Pressable>
                    )}
                  </View>
                  <Text style={s.sinds}>{t('frigo.sinds', { datum: datumKort(taal, item.oudsteOp) })}</Text>
                  {/* WEEK-368: een hoeveelheid die niet logisch lijkt: tik om ze recht te zetten. */}
                  <TwijfelMelding hoeveelheid={item.hoeveelheid} eenheid={item.eenheid} onPress={() => (vasteEenheid(item) ? openBewerkRecept(item) : openBewerk(item))} />
                  {/* WEEK-357: telt mee voor de gerechten maar zonder hoeveelheid: opvallend, tik om ze in te vullen. */}
                  {(() => {
                    const eerste = perId.get(item.ids[0]);
                    if (!eerste || !mistHoeveelheid(eerste) || item.hoeveelheid !== undefined) return null;
                    return (
                      <Pressable
                        style={s.ontbreekt}
                        onPress={() => (vasteEenheid(item) ? openBewerkRecept(item) : openBewerk(item))}
                        accessibilityRole="button"
                        accessibilityLabel={t('frigo.hoeveelheidOntbreektLabel', { naam: item.naam })}
                        hitSlop={6}
                      >
                        <Ionicons name="alert-circle" size={14} color="#fff" />
                        <Text style={s.ontbreektTekst}>{t('frigo.hoeveelheidOntbreekt')}</Text>
                      </Pressable>
                    );
                  })()}
                </View>
                {item.hoeveelheid ? <Text style={s.hoeveelheid}>{hoeveelheidTekst(taal, item.hoeveelheid, item.eenheid)}</Text> : null}
                {/* Potloodje: los product (WEEK-181) of receptingrediënt, enkel hoeveelheid en eenheid (WEEK-222). */}
                <Pressable
                  style={[s.potlood, s.potloodRecept]}
                  onPress={() => (vasteEenheid(item) ? openBewerkRecept(item) : openBewerk(item))}
                  accessibilityRole="button"
                  accessibilityLabel={t('frigo.bewerkNaam', { naam: item.naam })}
                  hitSlop={8}
                >
                  <Ionicons name="create-outline" size={18} color={KLEUR} />
                </Pressable>
                <Pressable
                  style={s.weg}
                  onPress={() => verwijder(item.ids)}
                  accessibilityRole="button"
                  accessibilityLabel={t('frigo.verwijder', { naam: item.naam })}
                  hitSlop={8}
                >
                  <Text style={s.wegTekst}>×</Text>
                </Pressable>
              </View>
              {/* Houdbaarheid (WEEK-20): een echte datum, geen schatting. WEEK-378: het label staat nu in de kaart zelf. */}
              {/* WEEK-300: geen productdetails meer bij de producten in In huis. */}
            </View>
          );
        }}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  scherm: { flex: 1, paddingHorizontal: 16, backgroundColor: PAPIER },
  vensterAchtergrond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  venster: { width: '100%', maxWidth: 400, backgroundColor: '#fff', borderRadius: 16, padding: 18, gap: 10 },
  vensterKop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  vensterIcoon: { width: 36, height: 36, borderRadius: 18, backgroundColor: ORANJE_ZACHT, alignItems: 'center', justifyContent: 'center' },
  vensterTitel: { flex: 1, fontSize: 17, fontWeight: '800', color: INKT },
  vensterTekst: { fontSize: 14, color: MUTED },
  vensterRegel: { fontSize: 15, fontWeight: '700', color: INKT },
  vensterGerecht: { fontSize: 14, fontWeight: '400', color: MUTED },
  vensterKnoppen: { flexDirection: 'row', gap: 10, marginTop: 6 },
  vensterKnop: { flex: 1, minHeight: 46, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  vensterOk: { borderColor: PALET.randDonker, backgroundColor: '#fff' },
  vensterOkTekst: { color: PALET.inkt, fontSize: 15, fontWeight: '700' },
  vensterLijst: { borderColor: ORANJE, backgroundColor: ORANJE },
  vensterLijstTekst: { color: '#fff', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  uitleg: { color: MUTED },
  ontbreekt: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 999, backgroundColor: PALET.oranjeTekst },
  ontbreektTekst: { color: '#fff', fontWeight: '700', fontSize: 12 },
  ticketKnop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, paddingVertical: 12, borderRadius: 14, borderWidth: 1.5, borderColor: KLEUR, backgroundColor: '#fff' },
  ticketKnopTekst: { color: KLEUR, fontWeight: '700', fontSize: 15 },
  ticketMelding: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: KLEUR },
  ticketMeldingTekst: { color: '#fff', fontWeight: '700', fontSize: 14, flex: 1 },
  gereedschap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingRight: 2 },
  groepKnop: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 10, flexShrink: 0 },
  groepKnopTekst: { fontWeight: '700', fontSize: 13 },
  gereedschapTekst: { marginTop: 8, marginBottom: 0 },
  vulling: { flex: 1 },
  invoer: { flexDirection: 'row', gap: 8, marginTop: 12 },
  plus: { width: 44, height: 44, borderRadius: 10, backgroundColor: KLEUR, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  plusTekst: { color: '#fff', fontSize: 24, fontWeight: '700' },
  scan: { width: 44, height: 44, flexShrink: 0, borderRadius: 10, borderWidth: 1.5, borderColor: KLEUR, alignItems: 'center', justifyContent: 'center' },
  teller: { color: MUTED, marginVertical: 10, fontWeight: '600' },
  chip: { borderWidth: 1, borderColor: PALET.randDonker, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#fff' },
  chipAan: { backgroundColor: KLEUR, borderColor: KLEUR },
  chipTekst: { color: PALET.inkt },
  chipTekstAan: { color: '#fff', fontWeight: '600' },
  kop: { fontWeight: '800', fontSize: 15, color: INKT, marginTop: 18, marginBottom: 2 },
  groepKop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kopKrimp: { flexShrink: 1 },
  groepTeller: { color: MUTED, fontWeight: '700', fontSize: 13, flexShrink: 0 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 12, marginTop: 8, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: PALET.rand },
  itemVervallen: { borderColor: PALET.foutRand },
  labels: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 4 },
  overzicht: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 2 },
  groepKopRij: { flexDirection: 'row', marginTop: 14, paddingRight: 2 },
  tekstBlok: { flex: 1 },
  naam: { fontSize: 16, fontWeight: '600', color: INKT },
  sinds: { fontSize: 12, color: MUTED, marginTop: 2 },
  hoeveelheid: { fontSize: 14, color: PALET.grijs },
  potlood: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: ORANJE_ZACHT },
  potloodRecept: { backgroundColor: PALET.petrolZacht },
  weg: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: PALET.mist },
  wegTekst: { fontSize: 18, color: PALET.grijs, fontWeight: '700', lineHeight: 20 },
  rijLink: { color: KLEUR, fontWeight: '600', fontSize: 13, marginBottom: 6 },
  houdbaarRij: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  houdbaarKies: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  zonderMarge: { marginBottom: 0 },
  houdbaar: { fontSize: 12, color: PALET.grijs, marginTop: 2 },
  bijna: { color: PALET.oranjeTekst, fontWeight: '700' },
  verlopen: { color: PALET.oranjeTekst, fontWeight: '700' },
  schakelaar: { flexDirection: 'row', backgroundColor: PALET.mist, borderRadius: 18, padding: 5, marginTop: 12 },
  keuze: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 14 },
  keuzeAan: { backgroundColor: '#fff', shadowColor: INKT, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  ico: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  icoTekst: { fontSize: 16 },
  keuzeTekst: { color: MUTED, fontWeight: '700', fontSize: 14, flexShrink: 1 },
  keuzeTekstAan: { color: INKT },
  tellerBlok: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, borderWidth: 1, borderColor: PALET.rand, alignItems: 'center', justifyContent: 'center' },
  tellerTekst: { fontSize: 12, fontWeight: '700', color: MUTED },
  tellerTekstAan: { color: '#fff' },
  streep: { height: 3, borderRadius: 2, marginTop: 6 },
  zoekVeld: { borderWidth: 1, borderColor: PALET.randDonker, borderRadius: 10, paddingHorizontal: 12, height: 44, backgroundColor: '#fff', marginTop: 10 },
  resultaten: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  leegTekst: { color: PALET.grijs },
});
