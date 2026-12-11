import { PALET } from '@/lib/thema';
import { ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { alleenHuidigPlan, LIJST_ALLES_TEKENEN, bewerkLijstItem, eigenItem, lijstInTaal, LijstItem, LijstRegel, LijstSectie, magBewerken, opSheet, planSleutel, receptItem, secties as maakSecties, sectieKeuze, staatOpLijst, telRegels, vinkAf, voornaam, Weergave } from '@/lib/lijst';
import { eenheidVan } from '@/data/ingredienten';
import { CatalogusItem, legeTabUitleg, Sheet } from '@/lib/frigoSheets';
import { inTaal } from '@/lib/planner/vertaal';
import { FrigoItem, LosWijziging } from '@/lib/frigo';
import type { DagCode, Weekplan } from '@/lib/planner/types';
import { gerechtDetails, VOEDINGSSTOFFEN } from '@/lib/planner/gerecht';
import { laadFrigo } from '@/opslag/frigo';
import { bewaarWeergave, laadLijst, laadWeergave, wijzigLijst } from '@/opslag/lijst';
import { bijWijziging, Gezin, laadGezin, syncStatus, SyncStatus } from '@/opslag/sync';
import { pasFrigoAan } from '@/lib/frigo';
import { wijzigFrigo } from '@/opslag/frigo';
import { werkOntbrekendBij } from '@/lib/planner/status';
import { laadPlan, wijzigPlan } from '@/opslag/plan';
import { openBevestigdeDagen } from '@/lib/planner/dagBevestigen';
import { categorieNaam, dagSleutel, getal, hoeveelheidTekst, Sleutel } from '@/i18n';
import { useTaal } from '@/ui/taal';
import { WinkelVoorstel } from '@/ui/winkelvoorstel';
import { Ionicons } from '@expo/vector-icons';
import { BOODSCHAPPEN_ICOON, categorieIcoon, SCANNER_ICOON, WINKEL_ICOON } from '@/lib/lijstIcoon';
import { wisselGroep, zichtbareRegels } from '@/lib/groepen';
import { LosPopup, PopupOpties } from '@/ui/losPopup';
import { ProductInvoer } from '@/ui/productInvoer';
import { SheetSchakelaar } from '@/ui/sheetSchakelaar';
import { GroepIcoon, GroepKop, VinkVak, VoortgangBalk } from '@/ui/voorraadBeeld';
import { afdelingStijl, alInHuisVoorRegel, breekNaKomma, GERECHT_STIJL, inHuisPerGerecht, KLEUREN, nodigPerGerecht, nodigVoorRegel, sectieVoortgang, voortgang as maakVoortgang, type AfdelingStijl } from '@/lib/voorraadBeeld';
import { usePaginaInfo } from '@/ui/paginaInfo';
import { IcoonKnop } from '@/ui/icoonKnop';
import { LosVoorstel, staatErAl, uitFrigo, uitLijst, voegSamen } from '@/lib/losVoorstellen';
import { laadLosVoorstellen, onthoudLosVoorstel } from '@/opslag/losVoorstellen';
import { andereWeergave, kiesMissieZin, lijstVoortgang, missieVolbracht, teKopen, toonGroepering, weergaveVoorSheet, ZOEKEN_STANDAARD_OPEN } from '@/lib/lijstKop';
import { MissieVolbracht } from '@/ui/missieVolbracht';

const KLEUR = PALET.petrol;
// Het thema van de frigo en het weekmenu: petrol voor de winkels, oranje voor de boodschappen (WEEK-76).
const PETROL = PALET.petrol;
const MIST = PALET.mist;
const MUTED = PALET.grijs;

type Hoofd = 'winkels' | 'boodschappen';
type IoniconNaam = ComponentProps<typeof Ionicons>['name'];

/** Totaal voeding en additieven van een gerecht, zodra alle producten gescand zijn (WEEK-50). */
function GerechtRegel({ lijst, frigo, dag, recept }: { lijst: LijstItem[]; frigo: FrigoItem[]; dag: DagCode; recept: string }) {
  const { t, taal } = useTaal();
  const d = gerechtDetails(lijst, frigo, dag, recept);
  if (!d) return null;
  const waarden = VOEDINGSSTOFFEN.flatMap((n) => {
    const v = d.totaal[n];
    return v === undefined ? [] : [`${t(`voeding.${n}` as Sleutel)} ${getal(taal, v)} ${n === 'kcal' ? 'kcal' : 'g'}`];
  });
  return (
    <View style={s.gerecht}>
      <Text style={s.gerechtTitel}>{t('gerecht.totaal')}</Text>
      {waarden.length > 0 && <Text style={s.gerechtTekst}>{waarden.join(' · ')}</Text>}
      <Text style={s.gerechtTekst}>
        {t('gerecht.additieven')}: {d.additieven.length ? d.additieven.join(', ') : t('scan.geenAdditieven')}
      </Text>
      {d.nietBerekend.length > 0 && <Text style={s.gerechtKlein}>{t('gerecht.nietBerekend', { namen: d.nietBerekend.join(', ') })}</Text>}
    </View>
  );
}

export default function Lijst() {
  const { t, tn, taal } = useTaal();
  // WEEK-177: uitleg via een infoknop rechtsboven in de koptekst; de tekst geldt voor beide tabbladen.
  const { popup } = usePaginaInfo({ pagina: 'lijst', kleur: PETROL, infoLabel: t('pagina.infoKnop'), sluitLabel: t('pagina.sluiten') });
  const [items, setItems] = useState<LijstItem[]>([]);
  // WEEK-327: Missie volbracht. doorGebruiker: enkel na een eigen vinkje (niet bij openen of een wijziging van het gezin).
  const [missie, setMissie] = useState<{ aantal: number; zin: number } | null>(null);
  const doorGebruiker = useRef(false);
  const vorigOpen = useRef<number | null>(null);
  const vorigeZin = useRef<number | undefined>(undefined);
  // WEEK-138: enkel recepten van het huidige weekplan horen op de lijst.
  const [plan, setPlan] = useState<Weekplan | null>(null);
  const [frigo, setFrigo] = useState<FrigoItem[]>([]);
  const [weergave, setWeergave] = useState<Weergave>('recept');
  // Welke groepen open staan (WEEK-124); standaard is alles ingeklapt.
  const [uitgeklapt, setUitgeklapt] = useState<Set<string>>(new Set());
  // Hoofdtabbladen: winkels (voorstel) of de boodschappen zelf. Standaard de boodschappen.
  const [hoofd, setHoofd] = useState<Hoofd>('boodschappen');
  const [gezin, setGezin] = useState<Gezin | null>(null);
  const [status, setStatus] = useState<SyncStatus>(syncStatus());
  // Tabbladen Recepten (weekplanner + gekozen databankproducten) en Losse producten (WEEK-182).
  const [sheet, setSheet] = useState<Sheet>('planner');
  // De popup voor een los product: nieuw (bewerkId leeg) of wijzigen van het item met dat id.
  const [losPopup, setLosPopup] = useState<PopupOpties | null>(null);
  const [bewerkId, setBewerkId] = useState<string | null>(null);
  // WEEK-286: zoeken en toevoegen ingeklapt achter het zoekicoon.
  const [zoekOpen, setZoekOpen] = useState(ZOEKEN_STANDAARD_OPEN);
  // WEEK-288: eerder ingevulde andere producten, voor de voorstellen bij het zoeken.
  const [bewaardeVoorstellen, setBewaardeVoorstellen] = useState<LosVoorstel[]>([]);
  useEffect(() => {
    laadLosVoorstellen().then(setBewaardeVoorstellen);
  }, []);

  useEffect(() => {
    laadWeergave().then(setWeergave);
  }, []);

  // Gedeelde lijst (WEEK-17): met wie en onder welke naam.
  useEffect(() => {
    laadGezin().then(setGezin);
    const stop = [
      bijWijziging('gezin', () => laadGezin().then(setGezin)),
      bijWijziging('status', () => setStatus(syncStatus())),
    ];
    return () => stop.forEach((f) => f());
  }, []);
  const ikNaam = gezin?.ikNaam;

  // Live: een ander gezinslid vinkte iets af of voegde iets toe (WEEK-8).
  useEffect(() => bijWijziging('lijst', () => laadLijst().then(setItems)), []);
  useEffect(() => bijWijziging('plan', () => laadPlan().then(setPlan)), []);
  useEffect(() => {
    laadPlan().then(setPlan);
  }, []);
  useEffect(() => bijWijziging('frigo', () => laadFrigo().then(setFrigo)), []);

  useFocusEffect(
    useCallback(() => {
      laadLijst().then(setItems);
      laadPlan().then(setPlan);
      laadFrigo().then(setFrigo);
    }, [])
  );

  // Meteen tonen, en daarna de versie uit de opslag (die ook wijzigingen van het gezin bevat).
  const wijzig = (wijziging: (items: LijstItem[]) => LijstItem[]) => {
    setItems(wijziging);
    wijzigLijst(wijziging).then(setItems);
  };

  // Recepten-tabblad: een product uit de productdatabank met de hoeveelheid; de eenheid is vast (WEEK-182).
  const voegReceptToe = (item: CatalogusItem, hoeveelheid: number | undefined) => {
    wijzig((huidig) => receptItem(huidig, { code: item.code, naam: item.naam, afdeling: item.afdeling, eenheid: eenheidVan(item.code) }, new Date(), hoeveelheid, ikNaam));
  };

  // + bij een losse naam: eerst de popup met hoeveelheid, eenheid en categorie.
  // WEEK-288: een eerder product neemt de vorige hoeveelheid, eenheid en categorie mee.
  const openNieuwLos = (naam: string, v?: LosVoorstel) => {
    setBewerkId(null);
    setLosPopup({ sleutel: `nieuw-${Date.now()}`, titel: t('frigo.toevoegenKop'), naam, hoeveelheid: v?.hoeveelheid, eenheid: v?.eenheid, afdeling: v?.afdeling ?? 'overig', toonEenheid: true, toonCategorie: true, toonHoudbaar: false });
  };

  // Potloodje: enkel items die de gebruiker zelf toevoegde. Een databankproduct houdt zijn eenheid.
  const openBewerk = (regel: LijstRegel) => {
    const item = items.find((i) => i.id === regel.ids[0]);
    if (!item) return;
    setBewerkId(item.id);
    setLosPopup({
      sleutel: `bewerk-${item.id}-${Date.now()}`,
      titel: t('frigo.bewerkKop'),
      naam: item.naam,
      hoeveelheid: item.hoeveelheid,
      eenheid: item.eenheid,
      afdeling: item.afdeling ?? 'overig',
      toonEenheid: !item.code,
      toonCategorie: !item.code,
      toonHoudbaar: false,
    });
  };

  const bewaarLos = (w: LosWijziging) => {
    const opties = losPopup;
    const id = bewerkId;
    setLosPopup(null);
    setBewerkId(null);
    if (!opties) return;
    if (id) {
      wijzig((huidig) => bewerkLijstItem(huidig, id, { hoeveelheid: w.hoeveelheid, eenheid: w.eenheid, afdeling: w.afdeling === 'overig' ? undefined : w.afdeling }));
      return;
    }
    const nu = new Date();
    const extra = { hoeveelheid: w.hoeveelheid, eenheid: w.eenheid, afdeling: w.afdeling === 'overig' ? undefined : w.afdeling };
    const item = eigenItem(opties.naam, nu, ikNaam, extra);
    if (!item) return;
    onthoudLosVoorstel({ naam: opties.naam, hoeveelheid: w.hoeveelheid, eenheid: w.eenheid, afdeling: w.afdeling }).then(setBewaardeVoorstellen);
    // Pas bij afvinken gaat het naar de frigo (zie toggle); toevoegen raakt de frigo niet.
    wijzig((huidig) => [...huidig, item]);
  };

  // Enkel eigen items: alle onderliggende items moeten door de gebruiker zijn toegevoegd.
  const bewerkbaar = (regel: LijstRegel) =>
    regel.ids.every((id) => {
      const i = items.find((x) => x.id === id);
      return !!i && magBewerken(i);
    });

  const verwijder = (regel: LijstRegel) => wijzig((huidig) => huidig.filter((i) => !regel.ids.includes(i.id)));

  const kiesWeergave = (w: Weergave) => {
    setWeergave(w);
    bewaarWeergave(w);
  };

  // Een regel kan uit meerdere items bestaan; afvinken geldt voor alle onderliggende items.
  // Afvinken = gekocht: het product gaat in de frigo; het vinkje weghalen haalt het er weer uit (WEEK-18).
  const toggle = async (regel: LijstRegel) => {
    const afgevinkt = !regel.afgevinkt;
    doorGebruiker.current = afgevinkt;
    setItems((huidig) => vinkAf(huidig, regel.ids, afgevinkt, ikNaam));
    let onderliggend: LijstItem[] = [];
    const nieuw = await wijzigLijst((huidig) => {
      onderliggend = huidig.filter((i) => regel.ids.includes(i.id));
      return vinkAf(huidig, regel.ids, afgevinkt, ikNaam);
    });
    setItems(nieuw);
    const frigo = await wijzigFrigo((f) => pasFrigoAan(f, onderliggend, afgevinkt, new Date()));
    // Opnieuw gekocht: een ontbrekend ingrediënt is er weer (WEEK-13).
    if (afgevinkt) await wijzigPlan((plan) => werkOntbrekendBij(plan, frigo));
  };

  // Het selectievakje naast een rubriek of recept (WEEK-111): alle regels van de sectie samen.
  // Enkel de items die echt van stand veranderen gaan naar of uit de frigo.
  const toggleSectie = async (regels: LijstRegel[]) => {
    const { afgevinkt, ids } = sectieKeuze(regels);
    doorGebruiker.current = afgevinkt;
    setItems((huidig) => vinkAf(huidig, ids, afgevinkt, ikNaam));
    let onderliggend: LijstItem[] = [];
    const nieuw = await wijzigLijst((huidig) => {
      onderliggend = huidig.filter((i) => ids.includes(i.id) && i.afgevinkt !== afgevinkt);
      return vinkAf(huidig, ids, afgevinkt, ikNaam);
    });
    setItems(nieuw);
    const frigoNieuw = await wijzigFrigo((f) => pasFrigoAan(f, onderliggend, afgevinkt, new Date()));
    if (afgevinkt) await wijzigPlan((plan) => werkOntbrekendBij(plan, frigoNieuw));
  };

  const titel = (sectie: LijstSectie) => {
    if (sectie.soort === 'recept') {
      const recept = plan?.dagen.find((d) => d.dag === sectie.dag && d.recept.naam === sectie.recept)?.recept;
      return t('lijst.receptTitel', { dag: t(dagSleutel(sectie.dag)), recept: recept ? inTaal(recept, taal).naam : sectie.recept });
    }
    if (sectie.soort === 'afdeling') return t(`afdeling.${sectie.afdeling}` as Sleutel);
    return categorieNaam(taal, sectie.categorie);
  };

  // WEEK-154/207: de weekmenu-items volgen de gekozen taal, enkel op het scherm; de bewaarde naam blijft de sleutel.
  const zichtbaar = useMemo(
    () => alleenHuidigPlan(plan ? lijstInTaal(items, plan.dagen, taal, planSleutel(plan)) : items, plan),
    [items, plan, taal]
  );
  // Het tabblad bepaalt welke items op het scherm komen; de teller en groepen volgen het tabblad.
  const sheetLijst = sheet === 'planner' ? 'recept' : 'los';
  const sheetItems = useMemo(() => opSheet(zichtbaar, sheetLijst), [zichtbaar, sheetLijst]);
  // WEEK-144: receptgroepen in de volgorde van het weekplan, niet op weekdag.
  const dagVolgorde = useMemo(() => plan?.dagen.map((d) => d.dag), [plan]);
  // WEEK-286: andere producten staan altijd per categorie; enkel bij het weekmenu kies je per gerecht.
  const groep = weergaveVoorSheet(sheet, weergave);
  const data = useMemo(
    () => maakSecties(sheetItems, groep, dagVolgorde).map((sectie) => ({ ...sectie, title: titel(sectie), data: zichtbareRegels(sectie.regels, sectie.sleutel, uitgeklapt) })),
    // titel() gebruikt de taal en het plan; daarom staan die in de afhankelijkheden
    [sheetItems, groep, dagVolgorde, taal, plan, uitgeklapt]
  );

  // WEEK-137: de teller is de som van de tellers per recept of categorie in de huidige weergave.
  const { open, totaal } = useMemo(() => telRegels(maakSecties(sheetItems, groep, dagVolgorde)), [sheetItems, groep, dagVolgorde]);
  // WEEK-292: de tellers op de tabbladen en bij Te kopen: enkel wat nog te kopen is, over beide tabbladen.
  const nogTeKopen = useMemo(() => teKopen(zichtbaar, weergave, dagVolgorde), [zichtbaar, weergave, dagVolgorde]);

  // WEEK-327: net het laatste product afgevinkt? Dan Missie volbracht. De eerste meting (openen) telt niet.
  const voortgang = useMemo(() => lijstVoortgang(zichtbaar, weergave, dagVolgorde), [zichtbaar, weergave, dagVolgorde]);
  useEffect(() => {
    const vorig = vorigOpen.current;
    vorigOpen.current = voortgang.open;
    if (vorig !== null && missieVolbracht(vorig, voortgang.open, voortgang.totaal, doorGebruiker.current)) {
      const zin = kiesMissieZin(Math.random(), vorigeZin.current);
      vorigeZin.current = zin;
      setMissie({ aantal: voortgang.totaal, zin });
    }
    if (vorig !== null && vorig !== voortgang.open) doorGebruiker.current = false;
  }, [voortgang.open, voortgang.totaal]);

  // WEEK-286: één compacte regel (teller, groepering, zoekicoon) die mee scrolt; het zoekveld klapt open onder de regel.
  // WEEK-378: één kleurtaal: op de boodschappenlijst is alles oranje (nog kopen).
  const accent = PETROL; // WEEK-395: petrol = aanklikbaar; oranje telt wat nog te kopen is
  const tabVoortgang = maakVoortgang(open, totaal);
  const gezinRegel = gezin ? (
    <Text style={[s.gedeeld, status === 'offline' && s.offline]} numberOfLines={1}>
      {t('lijst.gedeeld', { status: t(`gezin.status.${status}` as Sleutel) })}
    </Text>
  ) : null;
  // WEEK-378: de lijstitems per id, om bij een regel de code en eenheid te vinden (voor "al in huis").
  const perId = useMemo(() => new Map(zichtbaar.map((i) => [i.id, i])), [zichtbaar]);
  // WEEK-378: wat in huis ligt, per gerecht toegewezen zoals de lijst zelf rekent (geen dubbel "al in huis").
  const inHuisKaart = useMemo(() => (plan ? inHuisPerGerecht(openBevestigdeDagen(plan), planSleutel(plan), frigo) : new Map()), [plan, frigo]);
  // WEEK-396: wat elk gerecht in totaal nodig heeft, want rechts staat enkel wat nog te kopen is.
  const nodigKaart = useMemo(() => (plan ? nodigPerGerecht(openBevestigdeDagen(plan), planSleutel(plan)) : new Map<string, number>()), [plan]);
  const groepStijl = (section: LijstSectie): { stijl: AfdelingStijl; ion?: string } =>
    section.soort === 'recept'
      ? { stijl: GERECHT_STIJL }
      : section.soort === 'afdeling'
        ? { stijl: afdelingStijl(section.afdeling) }
        : { stijl: afdelingStijl('overig'), ion: categorieIcoon(section.categorie) };
  const kop = (
    <View>
      <View style={s.gereedschap}>
        {/* WEEK-378: de teller wordt een voortgangsbalk "12 van 43 gekocht"; samen met de knoppen op één regel. */}
        {totaal ? (
          <VoortgangBalk
            v={tabVoortgang}
            tekst={t('lijst.gekochtVoortgang', { gekocht: tabVoortgang.gekocht, totaal: tabVoortgang.totaal })}
            klaarTekst={t('lijst.allesGekocht')}
            onder={gezinRegel}
          />
        ) : (
          <View style={s.tellerBlok}>
            <Text style={s.tellerRegel} numberOfLines={2}>{t(legeTabUitleg('lijst'))}</Text>
            {gezinRegel}
          </View>
        )}
        {/* WEEK-378: groeperen als rond icoon (zoals zoeken en scannen); de groepkoppen tonen zelf per gerecht of per categorie. */}
        {toonGroepering(sheet) && (
          <IcoonKnop
            naam={(weergave === 'recept' ? 'restaurant-outline' : 'grid-outline') as IoniconNaam}
            label={t('lijst.groepWissel', { huidig: t(weergave === 'recept' ? 'lijst.perRecept' : 'lijst.perCategorie') })}
            kleur={PETROL}
            onPress={() => kiesWeergave(andereWeergave(weergave))}
          />
        )}
        <IcoonKnop
          naam={(zoekOpen ? 'close' : 'search') as IoniconNaam}
          label={t(zoekOpen ? 'lijst.zoekSluit' : 'lijst.zoekOpen')}
          kleur={accent}
          aan={zoekOpen}
          onPress={() => setZoekOpen((o) => !o)}
        />
        {/* WEEK-321: een los product scannen (bv. in de winkel), nu de Scan-tab weg is. Staat het op de lijst, dan kan je het afvinken. */}
        <IcoonKnop
          naam={'camera-outline' as IoniconNaam}
          label={t('lijst.scanLos')}
          kleur={accent}
          onPress={() => router.navigate('/scan?van=lijst')}
        />
      </View>
      {zoekOpen && (
        <ProductInvoer
          sheet={sheet}
          accent={accent}
          accentZacht={PALET.petrolZacht}
          staatOp={(code) => staatOpLijst(items, code)}
          onReceptKies={voegReceptToe}
          onLosPlus={openNieuwLos}
          losTekst={t('lijst.toevoegen')}
          losVoorstellen={voegSamen(bewaardeVoorstellen, uitFrigo(frigo), uitLijst(items))}
          losStaatOp={(naam) => staatErAl(opSheet(items, 'los').filter((i) => !i.afgevinkt).map((i) => i.naam), naam)}
          autoFocus
        />
      )}
    </View>
  );

  const hoofdTabs = (['winkels', 'boodschappen'] as const).map((h) => {
    const aan = hoofd === h;
    const kleur = PETROL;
    return (
      <Pressable
        key={h}
        style={[s.hoofdTab, aan && s.hoofdTabAan]}
        onPress={() => setHoofd(h)}
        accessibilityRole="tab"
        accessibilityState={{ selected: aan }}
      >
        <Ionicons name={(h === 'winkels' ? WINKEL_ICOON : BOODSCHAPPEN_ICOON) as IoniconNaam} size={16} color={aan ? kleur : MUTED} />
        {/* WEEK-111: het label wordt volledig getoond; past het niet, dan wordt het kleiner in plaats van afgekapt. */}
        <Text
          style={[s.hoofdTekst, aan && { color: kleur }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {t(h === 'winkels' ? 'lijst.tabWinkels' : 'lijst.tabBoodschappen')}
        </Text>
        {h === 'boodschappen' && (
          <View style={[s.tabTeller, aan && { backgroundColor: kleur, borderColor: kleur }]}>
            <Text style={[s.tellerTekst, aan && { color: '#fff' }]}>{nogTeKopen.totaal}</Text>
          </View>
        )}
      </Pressable>
    );
  });

  return (
    <View style={s.scherm}>
      {popup}
      <View style={s.hoofdSchakelaar} accessibilityRole="tablist">
        {hoofdTabs}
      </View>

      {hoofd === 'winkels' ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          <WinkelVoorstel items={zichtbaar} />
        </ScrollView>
      ) : (
        <>
          <MissieVolbracht
            zichtbaar={missie !== null}
            titel={t('missie.titel')}
            aantal={missie ? tn('missie.aantal', missie.aantal) : ''}
            zin={missie ? t(`missie.zin${missie.zin}` as Sleutel) : ''}
            sluitTekst={t('missie.sluit')}
            onSluit={() => setMissie(null)}
          />
          {/* WEEK-182: dezelfde werkwijze als de frigo: schakelaar, zoeken of invoer, en de popup voor losse producten. */}
          <LosPopup
            opties={losPopup}
            onSluit={() => {
              setLosPopup(null);
              setBewerkId(null);
            }}
            onBewaar={bewaarLos}
          />
          <SheetSchakelaar
            sheet={sheet}
            onKies={setSheet}
            labels={{ planner: t('frigo.sheetPlanner'), los: t('frigo.sheetLos') }}
            aantallen={{ planner: nogTeKopen.planner, los: nogTeKopen.los }}
            tellerKleur={KLEUREN.kopen}
          />

          <SectionList
            // WEEK-392: de lijst is kort (hoogstens enkele honderden regels). Alles meteen tekenen, anders toont de
            // webversie na het openklappen van een gerecht enkel de eerste 10 regels (kop + 9 ingrediënten).
            initialNumToRender={LIJST_ALLES_TEKENEN}
            ListHeaderComponent={kop}
            sections={data}
            keyExtractor={(r, i) => `${r.sleutel}-${i}`}
            renderSectionHeader={({ section }) => {
              const sv = sectieVoortgang(section.regels);
              const { stijl, ion } = groepStijl(section);
              return (
                <View>
                  <View style={s.sectieRij}>
                    {/* Selectievakje (WEEK-111): vinkt alle ingrediënten van deze rubriek of dit recept samen af. WEEK-378: links, in dezelfde kolom als de vinkjes van de producten. */}
                    <Pressable
                      style={s.sectieVink}
                      onPress={() => toggleSectie(section.regels)}
                      hitSlop={8}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: sv.klaar }}
                      accessibilityLabel={`${t('lijst.selecteerSectie')}: ${section.title}`}
                    >
                      <VinkVak aan={sv.klaar} />
                    </Pressable>
                    {/* WEEK-378: getinte kop met eigen icoon en kleur per categorie, teller gekocht/totaal. Tik klapt open (WEEK-124). */}
                    <GroepKop
                      icoon={<GroepIcoon stijl={stijl} ion={ion} achtergrond="#fff" />}
                      stijl={stijl}
                      titel={section.title}
                      teller={`${sv.gekocht}/${sv.totaal}`}
                      tellerKlaar={sv.klaar}
                      open={uitgeklapt.has(section.sleutel)}
                      onPress={() => setUitgeklapt((o) => wisselGroep(o, section.sleutel))}
                    />
                  </View>
                  {section.soort === 'recept' && <GerechtRegel lijst={zichtbaar} frigo={frigo} dag={section.dag} recept={section.recept} />}
                </View>
              );
            }}
            renderItem={({ item }) => {
              // WEEK-378: ligt er al iets van in huis? Dan in petrol onder de naam.
              const eerste = perId.get(item.ids[0]);
              const inHuis = alInHuisVoorRegel(
                { naam: eerste?.naam ?? item.naam, code: eerste?.code, eenheid: item.eenheid, afgevinkt: item.afgevinkt, ids: item.ids },
                inHuisKaart,
                (id) => !!perId.get(id)?.recept,
                frigo,
              );
              const nodig = nodigVoorRegel(item.ids, inHuis, nodigKaart);
              return (
              <Pressable
                style={s.item}
                onPress={() => toggle(item)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.afgevinkt }}
                accessibilityLabel={item.naam}
              >
                <VinkVak aan={item.afgevinkt} />
                <View style={s.tekstBlok}>
                  <Text style={[s.naam, item.afgevinkt && s.doorgehaald]}>{item.naam}</Text>
                  {inHuis && (
                    <View style={s.inHuisRij}>
                      <Ionicons name={'home-outline' as IoniconNaam} size={12} color={KLEUREN.inHuisDonker} />
                      <Text style={s.inHuisTekst} numberOfLines={2}>
                        {inHuis.soort === 'hoeveelheid'
                          ? nodig === undefined
                            ? t('lijst.alInHuis', { hoeveelheid: hoeveelheidTekst(taal, inHuis.hoeveelheid, inHuis.eenheid) })
                            : breekNaKomma(
                                t('lijst.nodigInHuis', {
                                  nodig: hoeveelheidTekst(taal, nodig, inHuis.eenheid),
                                  hoeveelheid: hoeveelheidTekst(taal, inHuis.hoeveelheid, inHuis.eenheid),
                                }),
                              )
                          : t('lijst.ookInHuis')}
                      </Text>
                    </View>
                  )}
                  {groep === 'categorie' && item.recepten.length > 0 && (
                    <Text style={s.recepten} numberOfLines={1}>{item.recepten.join(' · ')}</Text>
                  )}
                  {gezin && item.door && !item.afgevinkt && <Text style={s.recepten}>{t('lijst.door', { naam: voornaam(item.door) })}</Text>}
                  {gezin && item.afgevinkt && item.afgevinktDoor.length > 0 && (
                    <Text style={s.gekocht}>{t('lijst.gekochtDoor', { naam: item.afgevinktDoor.map(voornaam).join(', ') })}</Text>
                  )}
                </View>
                {item.hoeveelheid ? (
                  <Text style={[s.hoeveelheid, item.afgevinkt && s.doorgehaald]}>
                    {hoeveelheidTekst(taal, item.hoeveelheid, item.eenheid)}
                  </Text>
                ) : null}
                {/* Wijzigen en verwijderen enkel voor eigen items (WEEK-182). Het potlood enkel bij één item. */}
                {/* WEEK-396: enkel als er knoppen zijn, anders houdt een lege groep plaats in die de tekst nodig heeft. */}
                {bewerkbaar(item) && (
                  <View style={s.actieGroep}>
                    {!item.afgevinkt && bewerkbaar(item) && item.ids.length === 1 && (
                      <Pressable
                        style={s.actieKnop}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          openBewerk(item);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={t('frigo.bewerkNaam', { naam: item.naam })}
                      >
                        <Ionicons name={'pencil-outline' as IoniconNaam} size={18} color={MUTED} />
                      </Pressable>
                    )}
                    {bewerkbaar(item) && (
                      <Pressable
                        style={s.actieKnop}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          verwijder(item);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={t('lijst.verwijderNaam', { naam: item.naam })}
                      >
                        <Ionicons name={'close' as IoniconNaam} size={18} color={MUTED} />
                      </Pressable>
                    )}
                  </View>
                )}
                {/* Per product scannen (WEEK-70): het gescande product gaat enkel naar deze regel. */}
                {!item.afgevinkt && (
                  <Pressable
                    style={s.scanKnop}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      router.navigate(`/scan?van=lijst&lijstItem=${encodeURIComponent(item.ids.join(','))}`);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t('lijst.scanProduct')}
                  >
                    <Ionicons name={SCANNER_ICOON as IoniconNaam} size={20} color={PALET.petrol} />
                  </Pressable>
                )}
              </Pressable>
              );
            }}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={{ paddingBottom: 32 }}
          />
          {zichtbaar.some((i) => i.afgevinkt) && (
            <Pressable style={s.wis} onPress={() => wijzig((huidig) => huidig.filter((i) => !i.afgevinkt))}>
              <Text style={{ color: PALET.oranjeTekst, fontWeight: '600' }}>{t('lijst.wissen')}</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  scherm: { flex: 1, paddingHorizontal: 16, backgroundColor: PALET.papier }, // WEEK-394: zelfde achtergrond als de andere tabbladen
  // WEEK-286: compacter, zodat de producten meer plaats krijgen.
  hoofdSchakelaar: { flexDirection: 'row', backgroundColor: MIST, borderRadius: 12, padding: 3, marginTop: 6 },
  hoofdTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 6, borderRadius: 10 },
  hoofdTabAan: { backgroundColor: '#fff', shadowColor: PALET.inkt, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  hoofdTekst: { color: MUTED, fontWeight: '700', fontSize: 14, flexShrink: 1 },
  tabTeller: { minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, borderWidth: 1, borderColor: PALET.rand, alignItems: 'center', justifyContent: 'center' },
  gereedschap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingRight: 2 },
  tellerBlok: { flex: 1, minWidth: 0 },
  tellerRegel: { color: PALET.grijs, fontSize: 14 },
  groepKnop: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 10, backgroundColor: PALET.petrolZacht, flexShrink: 0 },
  groepKnopTekst: { color: PETROL, fontWeight: '700', fontSize: 13 },
  tellerTekst: { fontSize: 12, fontWeight: '700', color: MUTED },
  // WEEK-176: de pillen mogen op een smal scherm onder elkaar komen in plaats van af te snijden.
  groepering: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pil: { borderRadius: 999, paddingVertical: 7, paddingHorizontal: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: PALET.rand },
  pilAan: { backgroundColor: PALET.petrolZacht, borderColor: 'transparent' },
  pilTekst: { color: PALET.inkt, fontWeight: '600', fontSize: 14 },
  pilTekstAan: { color: PETROL },
  scanKnop: { width: 38, height: 38, borderRadius: 19, backgroundColor: PALET.petrolZacht, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  scanKnopTekst: { fontSize: 17 },
  streep: { height: 3, borderRadius: 2, marginTop: 6 },
  actieGroep: { flexDirection: 'row', alignItems: 'center', gap: 0, flexShrink: 0 },
  actieKnop: { width: 26, height: 30, alignItems: 'center', justifyContent: 'center' },
  gedeeld: { color: KLEUR, fontSize: 12, marginTop: 2 },
  offline: { color: PALET.oranjeTekst },
  gekocht: { fontSize: 12, color: KLEUR, marginTop: 2 },
  kop: { fontWeight: '700', fontSize: 14, color: PALET.inkt, marginTop: 14, marginBottom: 4 },
  // WEEK-378: rechts wat ruimte, zodat het vinkvak nooit onder een schuifbalk of buiten beeld valt.
  sectieRij: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, marginBottom: 4, paddingLeft: 2, paddingRight: 6 },
  sectieVink: { padding: 2 },
  inHuisRij: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3, alignSelf: 'flex-start', backgroundColor: KLEUREN.inHuisZacht, borderRadius: 10, paddingVertical: 1, paddingHorizontal: 7 },
  inHuisTekst: { fontSize: 12, fontWeight: '600', color: KLEUREN.inHuisDonker, flexShrink: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 4, paddingRight: 6 },
  vinkje: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: PALET.grijsLicht, alignItems: 'center', justifyContent: 'center' },
  vinkjeAan: { borderColor: PETROL, backgroundColor: PETROL },
  vinkjeTekst: { color: '#fff', fontWeight: '700' },
  tekstBlok: { flex: 1 },
  naam: { fontSize: 16 },
  recepten: { fontSize: 12, color: PALET.grijs, marginTop: 2 },
  hoeveelheid: { fontSize: 14, color: PALET.grijs },
  doorgehaald: { textDecorationLine: 'line-through', color: PALET.grijsLicht },
  wis: { alignItems: 'center', padding: 12 },
  gerecht: { backgroundColor: PALET.papier, borderRadius: 10, padding: 10, gap: 4, marginBottom: 6 },
  gerechtTitel: { fontWeight: '700', fontSize: 13, color: KLEUR },
  gerechtTekst: { fontSize: 13, color: PALET.inkt },
  gerechtKlein: { fontSize: 12, color: PALET.grijs },
});
