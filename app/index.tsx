import { PALET, SOORT_KLEUR } from '@/lib/thema';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Moment, Soort } from '@/data/recept';
import { Stijlbeeld } from '@/ui/stijlbeeld';
import { GerechtFoto, heeftStijlFoto, useStijlFotos } from '@/ui/gerechtFoto';
import { VERMIJDBAAR, Vermijd } from '@/data/vermijden';
import { planSleutel, voegPlanToe } from '@/lib/lijst';
import { inTaal } from '@/lib/planner/vertaal';
import { voegAfgewezenToe } from '@/lib/planner/afwijzen';
import { maakDbPool, planUitDatabase, vervangDbDag } from '@/lib/planner/dbplan';
import { laadDbRecepten } from '@/opslag/receptenbank';
import { vervangDag, wisselGedaan } from '@/lib/planner/bijwerken';
import { verwijderDag } from '@/lib/planner/kies';
import { receptStatus } from '@/lib/planner/status';
import { neemVertrekUitGezinsprofielVlag, startFase } from '@/lib/planner/startfase';
import { laadFrigo } from '@/opslag/frigo';
import { toonBereidingsIcoon } from '@/lib/bereiding';
import { naamNaastIcoontjes } from '@/lib/kaartIndeling';
import { Ionicons } from '@expo/vector-icons';
import { IconenUitleg } from '@/ui/iconenUitleg';
import { trekFrigoAf, type FrigoItem } from '@/lib/frigo';
import { alInHuisNamen } from '@/lib/planner/frigovoorrang';
import { kantEnKlaarInHuis } from '@/lib/kantEnKlaar';
import { Weekplan } from '@/lib/planner/types';
import { PERIODE_STANDAARD } from '@/lib/planner/periode';
import { bereikDatums, dagenTussen, kortDatum, vandaagIso } from '@/lib/planner/datums';
import { Kalender } from '@/ui/kalender';
import { aantalPersonen, heeftGezin, isProfielIngesteld, Profiel } from '@/lib/profiel';
import { wijzigLijst } from '@/opslag/lijst';
import { zetLijstBijPlan as zetLijstBijPlanOpslag } from '@/opslag/lijstBijPlan';
import { bewaarKeuzes, bewaarPlan, laadKeuzes, laadPlan, wijzigPlan, wijzigPlanEnFrigo } from '@/opslag/plan';
import { laadKookgeschiedenis } from '@/opslag/kookgeschiedenis';
import { recenteGerechten } from '@/lib/kookgeschiedenis';
import { laadProfiel } from '@/opslag/profiel';
import { bijWijziging, GezinsLid, ikId, laadLeden } from '@/opslag/sync';
import { bewaarSterren, deelBestaandeBeoordelingen, laadBeoordelingen, verstuurBeoordelingen } from '@/opslag/beoordelingen';
import { Beoordeling, sterrenNaKoken, sterrenOpKaart } from '@/lib/beoordeling';
import { SterrenVraag } from '@/ui/sterrenVraag';
import { beheerderNaam, magPlanWijzigen } from '@/lib/planner/beheer';
import { dagSleutel, Sleutel } from '@/i18n';
import { useTaal } from '@/ui/taal';
import { Fase, FASEN, Keuzes, kanVerder, keuzesBijStart, naarStap, ontbrekendeVoorkeur, volgendeFase, vorigeFase, wijzigMomenten } from '@/lib/planner/fasen';
import { kooktijdVoorMomenten, standaardStijlen, stijlVoorMomenten, vermijdVoorMomenten } from '@/lib/planner/opties';
import { vermijdOpties as vermijdKeuzesVoor, zetEnkelVegetarisch } from '@/lib/planner/vermijden';
import { kooktijdNaarDb, stijlNaarDb } from '@/lib/planner/brug';
import { KOOKTIJD_BEREIK, KooktijdCode } from '@/lib/kooktijd';
import { alleDagenAfgerond, bevestigPlanDag, magDagVerwijderen, magDagWijzigen, magZelfKiezen, blokkadeNieuwPlan, openBevestigdeDagen, planZonderHoeveelheden, zichtbaarWeekmenu } from '@/lib/planner/dagBevestigen';

const PETROL = PALET.petrol;
const PETROL_ZACHT = PALET.petrolZacht;
// WEEK-376: dezelfde goudkleur als de sterren (src/ui/sterrenVraag.tsx).
const GOUD = PALET.ster;
const ORANJE = PALET.oranje;
const ORANJE_ZACHT = PALET.oranjeZacht;
const PAPIER = PALET.papier;
const INKT = PALET.inkt;
const MUTED = PALET.grijs;
const LIJN = PALET.rand;

// Vaste vertaalsleutels per keuze: TypeScript controleert ze zo mee.
// WEEK-199: de kooktijd toont het tijdsbestek erbij ("Gemiddeld (31–45 min)"), met de grenzen uit src/lib/kooktijd.ts.
const STIJL_SLEUTEL = {
  mediterraan: 'stijlOptie.mediterraan',
  chinees: 'stijlOptie.chinees',
  indiaas: 'stijlOptie.indiaas',
  frans: 'stijlOptie.frans',
  mexicaans: 'stijlOptie.mexicaans',
  italiaans: 'stijlOptie.italiaans',
  koreaans: 'stijlOptie.koreaans',
  thais: 'stijlOptie.thais',
  japans: 'stijlOptie.japans',
  belgisch: 'stijlOptie.belgisch',
  hartig: 'stijlOptie.hartig',
  zoet: 'stijlOptie.zoet',
} as const;

/** Zet een waarde aan of uit in een lijst (multi-select). */
const wissel = <T,>(lijst: T[], waarde: T) => (lijst.includes(waarde) ? lijst.filter((x) => x !== waarde) : [...lijst, waarde]);

const STANDAARD_KEUZES: Keuzes = {
  aantalDagen: PERIODE_STANDAARD,
  datums: [],
  uitgesloten: [],
  momenten: ['avond'],
  kooktijden: ['snel'],
  stijlen: standaardStijlen('avond'),
  vermijd: [],
};

function Chips<T extends string | number>({ opties, gekozen, label, onWissel }: {
  opties: readonly T[];
  gekozen: readonly T[];
  label: (o: T) => string;
  onWissel: (o: T) => void;
}) {
  return (
    <View style={s.chips}>
      {opties.map((o) => {
        const aan = gekozen.includes(o);
        return (
          <Pressable key={String(o)} style={[s.chip, aan && s.chipAan]} onPress={() => onWissel(o)} accessibilityRole="button" accessibilityState={{ selected: aan }}>
            <Text style={[s.chipTekst, aan && s.chipTekstAan]}>{label(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Icoonknop voor een actie op één dag (WEEK-92). Het label blijft voor schermlezers en in de tooltip. */
function ActieIcoon({ naam, label, onPress, aan, bezig, klein }: { naam: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; aan?: boolean; bezig?: boolean; klein?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={[s.actieIcoon, klein && s.actieIcoonKlein, aan && s.actieIcoonAan]}
    >
      {bezig ? <ActivityIndicator size="small" color={PETROL} /> : <Ionicons name={naam} size={klein ? 18 : 22} color={aan ? '#fff' : PETROL} />}
    </Pressable>
  );
}

export default function Weekplanning() {
  const { t, tn, taal } = useTaal();
  const [profiel, setProfiel] = useState<Profiel | null>(null);
  const [plan, setPlan] = useState<Weekplan | null>(null);
  // WEEK-366: wat nu in huis ligt, voor het label "♻ Al in huis" bij elk gerecht.
  const [inHuis, setInHuis] = useState<FrigoItem[]>([]);
  const [bezig, setBezig] = useState(false);
  // WEEK-262: infomelding na een klik op "Plan mijn week" terwijl er nog bevestigde recepten niet gekookt zijn.
  const [eerstKoken, setEerstKoken] = useState(false);
  // WEEK-271: een korte melding op de pagina; met index hoort ze bij die kaart, met zelfKiezen krijgt ze die knop.
  const [melding, setMelding] = useState<{ tekst: string; index?: number; zelfKiezen?: boolean } | null>(null);
  const [bezigDag, setBezigDag] = useState<number | null>(null);
  // WEEK-284: de kaart waarop de vraag "Deze dag van het weekmenu halen?" open staat (op de pagina, ook op het web).
  const [verwijderVraag, setVerwijderVraag] = useState<number | null>(null);
  const [bezigGedaan, setBezigGedaan] = useState<number | null>(null);
  // WEEK-391: is de kaart breed genoeg om de naam naast de icoontjes rechtsboven te zetten?
  const [inhoudBreed, setInhoudBreed] = useState(true);
  // WEEK-316: sterren na Gekookt. `sterrenVoor` = het gerecht waarvoor het venster open staat.
  const [sterrenVoor, setSterrenVoor] = useState<{ receptId: number; naam: string } | null>(null);
  const [beoordelingen, setBeoordelingen] = useState<Beoordeling[]>([]);
  const [keuzes, setKeuzes] = useState<Keuzes>(STANDAARD_KEUZES);
  const [kalenderOpen, setKalenderOpen] = useState(false);
  // De stap waarin het weekmenu staat; met een bestaand plan opent het direct op het plan (WEEK-68 deel 4b).
  const [fase, setFase] = useState<Fase>('periode');
  // Beheer (WEEK-30): alleen de beheerder van het plan wijzigt het; de rest ziet het mee.
  const [mijnId, setMijnId] = useState<string | undefined>(undefined);
  const [leden, setLeden] = useState<GezinsLid[]>([]);
  useEffect(() => {
    // WEEK-100/101: enkel een plan met bevestigde, nog niet gekookte dagen opent op het plan; anders start bij Periode.
    laadPlan().then((p) => {
      setPlan(p);
      setFase(startFase(p));
    });
    // WEEK-97/341: de bewaarde keuzes klaarzetten (ook "Alleen vegetarische gerechten", dat hier vroeger verloren ging).
    laadKeuzes().then((k) => setKeuzes(keuzesBijStart(k, vandaagIso())));
  }, []);

  // Live: een ander gezinslid maakte of wijzigde het weekplan of het gezinsprofiel (WEEK-8).
  useEffect(() => {
    const stop = [
      bijWijziging('plan', () => laadPlan().then(setPlan)),
      bijWijziging('profiel', () => laadProfiel().then(setProfiel)),
      bijWijziging('frigo', () => laadFrigo().then(setInHuis)),
      // WEEK-387: sterren van een ander gezinslid komen meteen op de kaarten.
      bijWijziging('beoordeling', () => laadBeoordelingen().then(setBeoordelingen)),
    ];
    return () => stop.forEach((f) => f());
  }, []);

  const pasKeuzesAan = (nieuw: Keuzes) => {
    setKeuzes(nieuw);
    bewaarKeuzes(nieuw);
  };
  // WEEK-97: de periode is een reeks datums; uitgeschakelde dagen blijven in de reeks staan zodat ze terug aan kunnen.
  const gekozenDatums = keuzes.datums.filter((d) => !keuzes.uitgesloten.includes(d));
  const pasPeriodeAan = (datums: string[], uitgesloten: string[]) => {
    const actief = datums.filter((d) => !uitgesloten.includes(d));
    pasKeuzesAan({ ...keuzes, datums, uitgesloten, aantalDagen: actief.length });
  };
  const bevestigKalender = (van: string, tot: string) => {
    setKalenderOpen(false);
    pasPeriodeAan(bereikDatums(van, dagenTussen(van, tot) + 1), []);
  };
  const wisselDatum = (iso: string) => {
    if (keuzes.uitgesloten.includes(iso)) return pasPeriodeAan(keuzes.datums, keuzes.uitgesloten.filter((d) => d !== iso));
    // Minstens één dag blijft gekozen.
    if (gekozenDatums.length <= 1) return;
    pasPeriodeAan(keuzes.datums, [...keuzes.uitgesloten, iso]);
  };
  const periodeVan = keuzes.datums[0];
  const periodeTot = keuzes.datums[keuzes.datums.length - 1];
  const wisselKooktijd = (id: string) => pasKeuzesAan({ ...keuzes, kooktijden: wissel(keuzes.kooktijden, id) });
  const wisselStijl = (id: string) => pasKeuzesAan({ ...keuzes, stijlen: wissel(keuzes.stijlen, id) });
  const wisselVermijdKeuze = (v: Vermijd) => pasKeuzesAan({ ...keuzes, vermijd: wissel(keuzes.vermijd, v) });
  // WEEK-190: enkel vegetarische recepten uit de databank. WEEK-221: aan = vlees- en viskeuzes vallen weg.
  const zetVegetarisch = (aan: boolean) => pasKeuzesAan(zetEnkelVegetarisch(keuzes, aan));

  // Bij elk bezoek opnieuw laden: frigo of lijst kunnen het plan intussen aangepast hebben (WEEK-13).
  useFocusEffect(
    useCallback(() => {
      laadProfiel().then(setProfiel);
      laadFrigo().then(setInHuis).catch(() => setInHuis([]));
      // WEEK-100: na de gezinssamenstelling start de planner opnieuw bij de juiste stap; anders blijft de stap staan.
      const vanGezin = neemVertrekUitGezinsprofielVlag();
      laadPlan().then((p) => {
        setPlan(p);
        if (vanGezin) setFase(startFase(p));
      });
      ikId().then(setMijnId);
      laadLeden().then(setLeden).catch(() => setLeden([]));
      // WEEK-316: sterren die nog niet in de databank staan (bv. offline gegeven), gaan nu mee.
      // WEEK-387: sterren van vóór het delen gaan één keer naar de gezinsruimte.
      void deelBestaandeBeoordelingen()
        .then(laadBeoordelingen)
        .then(setBeoordelingen)
        .then(() => verstuurBeoordelingen());
    }, [])
  );

  // Mag ik dit plan wijzigen? Zonder plan (nog) wel: het nieuwe plan wordt dan van mij (WEEK-30).
  const mag = !plan || magPlanWijzigen(plan, mijnId);
  // WEEK-139: het weekmenu toont kaarten enkel als er een plan gegenereerd is en niet alles gekookt is.
  // WEEK-261: zonder ingesteld en bewaard gezin (volwassenen en adres) geen weekmenu en geen recepten.
  const gezinIngesteld = !!profiel && isProfielIngesteld(profiel);
  const kaarten = gezinIngesteld ? zichtbaarWeekmenu(plan) : null;
  const kantEnKlaar = kantEnKlaarInHuis(inHuis, taal);
  const toonEerstKoken = eerstKoken && blokkadeNieuwPlan(plan, gezinIngesteld) === 'nietGekookt';
  const beheerTekst = plan?.beheerder
    ? beheerderNaam(leden, plan.beheerder)
      ? t('planning.alleenBeheerder', { naam: beheerderNaam(leden, plan.beheerder) ?? '' })
      : t('planning.alleenBeheerderOnbekend')
    : '';
  // Een knop die niet mag werken, legt uit waarom (WEEK-92): geen stille knop meer.
  const toonBeheer = (index?: number) => setMelding({ tekst: beheerTekst, index });

  // Een nieuw weekmenu uit de databank (WEEK-68). Sinds WEEK-208 is de databank de enige bron: geen lokale planner meer.
  // Met bevestigde dagen vervangt dit ook de boodschappenlijst; de gebruiker is daar eerst mee akkoord gegaan.
  const maakPlan = async (resetLijst: boolean) => {
    if (!profiel || bezig || !mag) return;
    setMelding(null);
    setBezig(true);
    try {
      const frigo = await laadFrigo();
      // WEEK-354: wat het gezin de laatste 4 weken kookte, komt pas als niets anders past.
      const recent = [...recenteGerechten(await laadKookgeschiedenis(), plan, new Date())];
      const verzoek = {
        opdracht: '',
        kooktijden: kooktijdNaarDb(keuzes.momenten, keuzes.kooktijden),
        stijlen: stijlNaarDb(keuzes.stijlen),
        vermijd: keuzes.vermijd.filter((v): v is Vermijd => (VERMIJDBAAR as readonly string[]).includes(v)),
        enkelVegetarisch: keuzes.enkelVegetarisch,
        aantalDagen: keuzes.aantalDagen,
        datums: gekozenDatums,
        momenten: keuzes.momenten,
        profiel,
        taal,
        frigo,
        recent,
      };
      // Databank onbereikbaar: melden en stoppen, want zonder recepten is er geen plan.
      const recepten = await laadDbRecepten().catch(() => null);
      if (!recepten) {
        setMelding({ tekst: t('planning.geenVerbinding') });
        return;
      }
      const nieuw = planUitDatabase(verzoek, maakDbPool(recepten, taal, profiel));
      if (!nieuw) {
        setMelding({ tekst: t('planning.geenRecepten') });
        return;
      }
      // Pas tonen als het bewaard is: een ander gezinslid kan het plan intussen hebben overgenomen.
      if (!(await bewaarPlan(nieuw))) {
        setMelding({ tekst: beheerTekst });
        return;
      }
      if (resetLijst && plan) {
        const oud = plan;
        await wijzigLijst((items) => voegPlanToe(items, [], taal, undefined, planSleutel(oud)));
      }
      setPlan(nieuw);
      setFase('plan');
    } finally {
      setBezig(false);
    }
  };

  const vraagNieuwPlan = () => {
    const blokkade = blokkadeNieuwPlan(plan, gezinIngesteld);
    // WEEK-249/261: zonder ingesteld gezin geen recepten; eerst het gezin invullen.
    if (blokkade === 'gezin') return router.navigate('/profiel');
    // WEEK-262: nog bevestigde recepten die niet gekookt zijn: eerst koken (infomelding, geen nieuw menu).
    if (blokkade === 'nietGekookt') return setEerstKoken(true);
    setEerstKoken(false);
    return maakPlan(false);
  };

  // Enkel die ene dag krijgt een nieuw recept; de rest van de week blijft staan.
  // WEEK-184: het recept dat er nu op staat, komt de rest van de week niet meer terug.
  const herdoeDag = async (index: number) => {
    if (!plan || !profiel || bezigDag !== null || !mag || !magDagWijzigen(plan.dagen[index])) return;
    if (!isProfielIngesteld(profiel)) return router.navigate('/profiel');
    setMelding(null);
    setBezigDag(index);
    try {
      const verwacht = { gemaaktOp: plan.gemaaktOp, receptNaam: plan.dagen[index]?.recept.naam ?? '' };
      const oudId = plan.dagen[index]?.recept.id;
      const basis = voegAfgewezenToe(plan, oudId);
      // WEEK-116/WEEK-208: een dag wordt altijd uit de databank vervangen; is die onbereikbaar, dan melden we dat.
      const recepten = await laadDbRecepten().catch(() => null);
      if (!recepten) {
        setMelding({ tekst: t('planning.geenVerbinding'), index });
        return;
      }
      // WEEK-340: ook bij een ander gerecht gaat wat In huis ligt voor.
      const frigo = await laadFrigo().catch(() => []);
      // WEEK-354: ook hier komt wat de laatste 4 weken gekookt werd pas als niets anders past.
      const recent = recenteGerechten(await laadKookgeschiedenis(), plan, new Date());
      const nieuw: Weekplan = vervangDbDag(basis, index, maakDbPool(recepten, taal, profiel), Date.now(), frigo, recent);
      // Geen enkel recept meer over: de gebruiker kiest zelf (WEEK-184).
      if (nieuw === basis) {
        setMelding({ tekst: t('planning.allesGezienTekst'), index, zelfKiezen: true });
        return;
      }
      // Enkel die ene dag in het nieuwste plan vervangen: wat intussen veranderde, blijft (WEEK-28).
      const nieuweDag = nieuw.dagen[index];
      const bewaard = nieuweDag
        ? await wijzigPlan((huidig) => {
            const vervangen = vervangDag(huidig, index, verwacht, nieuweDag);
            return vervangen === huidig ? huidig : voegAfgewezenToe(vervangen, oudId);
          })
        : null;
      if (bewaard) setPlan(bewaard);
    } finally {
      setBezigDag(null);
    }
  };

  // Bevestigen (WEEK-71): het recept ligt vast en de ingrediënten van bevestigde dagen komen op de lijst.
  const bevestigDagKnop = async (index: number) => {
    const dag = plan?.dagen[index];
    if (!plan || !dag || !mag || dag.bevestigd || dag.gedaan) return;
    const receptNaam = dag.recept.naam;
    const bewaard = await wijzigPlan((huidig) =>
      huidig.dagen[index]?.recept.naam === receptNaam ? bevestigPlanDag(huidig, index) : huidig
    );
    if (!bewaard) return;
    setPlan(bewaard);
    await zetLijstBijPlan(bewaard);
  };

  // WEEK-134: de lijst bevat enkel de ingrediënten van bevestigde recepten die nog niet gekookt zijn.
  const zetLijstBijPlan = (p: Weekplan) => zetLijstBijPlanOpslag(p, taal);

  // Gekookt (WEEK-19): de ingrediënten gaan uit de frigo; nog eens tikken zet alles terug.
  // Plan en frigo samen in één stap op de nieuwste versie; de knop is uitgeschakeld tot het klaar is (WEEK-28).
  const wisselGedaanKnop = async (index: number) => {
    // WEEK-387: elk gezinslid mag een gerecht op Gekookt zetten, niet enkel de beheerder van het weekmenu.
    if (!plan || bezigGedaan !== null) return;
    setBezigGedaan(index);
    try {
      const verwacht = { gemaaktOp: plan.gemaaktOp, receptNaam: plan.dagen[index]?.recept.naam ?? '' };
      const nieuw = await wijzigPlanEnFrigo((huidig, frigo) => wisselGedaan(huidig, frigo, index, verwacht));
      if (nieuw) {
        setPlan(nieuw);
        // WEEK-392: de voorraad is net veranderd (ingrediënten uit of terug in huis); ook "Al in huis" op de andere kaarten bijwerken.
        laadFrigo().then(setInHuis).catch(() => {});
        // WEEK-316: net gekookt (niet bij terugzetten): vraag hoe het was, enkel voor gerechten van de app.
        // Vragen tot er een score is: na "Later" opnieuw bij een volgende keer koken, na een score niet meer.
        // WEEK-333: dezelfde regel als na Gekookt in de bereiding (sterrenNaKoken).
        const dag = nieuw.dagen[index];
        const receptId = sterrenNaKoken(dag);
        if (dag && receptId !== undefined) setSterrenVoor({ receptId, naam: inTaal(dag.recept, taal).naam });
        // WEEK-134: een gekookt recept verdwijnt van de lijst.
        await zetLijstBijPlan(nieuw);
      }
      // WEEK-125: is het laatste bevestigde recept gekookt, dan toont de planner weer de periode-kalender.
      if (nieuw && alleDagenAfgerond(nieuw)) setFase('periode');
    } finally {
      setBezigGedaan(null);
    }
  };

  // WEEK-284: de dag van het weekmenu halen.
  // WEEK-319: ook een bevestigd gerecht; dan wordt de boodschappenlijst opnieuw uitgerekend (wat al gekocht is, blijft bij In huis).
  const verwijderDagKnop = async (index: number) => {
    setVerwijderVraag(null);
    const dag = plan?.dagen[index];
    if (!plan || !dag || !mag || !magDagVerwijderen(dag)) return;
    const verwacht = { gemaaktOp: plan.gemaaktOp, receptNaam: dag.recept.naam };
    const bewaard = await wijzigPlan((huidig) => (magDagVerwijderen(huidig.dagen[index]) ? verwijderDag(huidig, index, verwacht) : huidig));
    if (!bewaard) return;
    setPlan(bewaard);
    if (dag.bevestigd) await zetLijstBijPlan(bewaard);
    // Is alles wat overblijft gekookt (of niets meer), dan kan meteen een nieuw weekmenu gepland worden.
    if (bewaard.dagen.every((d) => d.gedaan)) setFase('periode');
  };

  // Zelf kiezen (WEEK-44): een ander gerecht uit de databank of de eigen recepten voor deze dag.
  const kiesZelf = (index: number) => {
    const dag = plan?.dagen[index];
    if (!plan || !dag || !mag || !magZelfKiezen(dag)) return;
    router.push(
      `/kies?moment=${dag.moment ?? 'avond'}&index=${index}&gemaaktOp=${encodeURIComponent(plan.gemaaktOp)}&naam=${encodeURIComponent(dag.recept.naam)}`
    );
  };

  const meldVoorkeur = ontbrekendeVoorkeur(fase, keuzes);

  // WEEK-105: bij het binnenkomen van de stap Stijl staat niets geselecteerd.
  const gaVerder = () => {
    const volgende = volgendeFase(fase);
    if (!volgende || !kanVerder(fase, keuzes)) return;
    const nieuw = naarStap(volgende, keuzes);
    if (nieuw !== keuzes) pasKeuzesAan(nieuw);
    setFase(volgende);
  };
  const gaTerug = () => {
    const vorige = vorigeFase(fase);
    if (!vorige) return;
    const nieuw = naarStap(vorige, keuzes);
    if (nieuw !== keuzes) pasKeuzesAan(nieuw);
    setFase(vorige);
  };

  const huidigeStap = FASEN.indexOf(fase);
  // WEEK-221: met "alleen vegetarische gerechten" staan varkensvlees, schaaldieren en vis er niet meer bij.
  const vermijdOpties = vermijdKeuzesVoor(vermijdVoorMomenten(keuzes.momenten).map((o) => o.id as Vermijd), keuzes.enkelVegetarisch);
  const stijlOpties = stijlVoorMomenten(keuzes.momenten);
  // WEEK-244: de stijlfoto's uit Supabase (één vraag per sessie; de foto's zelf blijven op het toestel).
  const stijlFotos = useStijlFotos();
  const kooktijdOpties = kooktijdVoorMomenten(keuzes.momenten);

  const kopStap = (sleutel: 'planning.kies.periode' | 'planning.kies.kooktijd' | 'planning.kies.stijl' | 'planning.kies.vermijd' | 'planning.kies.plan') => (
    <Text style={s.kop}>{t(sleutel)}</Text>
  );

  return (
    <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      {profiel && (
        <Pressable onPress={() => router.navigate('/profiel')}>
          <Text style={s.profiel}>{t('menu.voorPersonen', { personen: tn('algemeen.personen', aantalPersonen(profiel)) })}</Text>
        </Pressable>
      )}

      <View style={s.stappen} accessibilityLabel={t('planning.stap', { n: huidigeStap + 1, m: FASEN.length })}>
        {FASEN.map((f, i) => (
          <View key={f} style={[s.stap, i <= huidigeStap && s.stapAan]} />
        ))}
      </View>
      <View style={s.stapNamen}>
        {FASEN.map((f, i) => (
          <Text key={f} style={[s.stapNaam, i === huidigeStap && s.stapNaamAan]}>{t(`stap.${f}`)}</Text>
        ))}
      </View>

      {fase === 'periode' && (
        <View style={s.blok}>
          <View style={s.kopRij}>
            <View style={s.kalender} accessibilityRole="image" accessibilityLabel={t('planning.kalender')}>
              <Ionicons name="calendar-outline" size={22} color={PETROL} />
              <Text style={s.kalenderDag}>{new Date().getDate()}</Text>
            </View>
            {kopStap('planning.kies.periode')}
          </View>
          <Pressable style={s.kalenderKnop} onPress={() => setKalenderOpen(true)} accessibilityRole="button">
            <Text style={s.kalenderKnopTekst}>{t('planning.kalenderKnop')}</Text>
          </Pressable>
          {periodeVan && periodeTot && (
            <Text style={s.hint}>{t('planning.periodeSamenvatting', { van: kortDatum(periodeVan, taal), tot: kortDatum(periodeTot, taal) })}</Text>
          )}
          {/* WEEK-369: kant-en-klare maaltijden in huis: het gezin kiest zelf of het een avond minder kookt. */}
          {kantEnKlaar.length > 0 && <Text style={s.melding}>{t('planning.kantEnKlaar', { namen: kantEnKlaar.join(', ') })}</Text>}
          {keuzes.datums.length > 0 && (
            <>
              <Text style={s.hint}>{t('planning.periodeHint')}</Text>
              <Chips
                opties={keuzes.datums}
                gekozen={gekozenDatums}
                label={(iso) => kortDatum(iso, taal)}
                onWissel={wisselDatum}
              />
            </>
          )}
          {kalenderOpen && (
            <Kalender
              vandaag={vandaagIso()}
              begin={gekozenDatums.length ? { van: gekozenDatums[0], tot: gekozenDatums[gekozenDatums.length - 1] } : undefined}
              onBevestig={bevestigKalender}
              onSluit={() => setKalenderOpen(false)}
            />
          )}
        </View>
      )}

      {fase === 'kooktijd' && (
        <View style={s.blok}>
          {kopStap('planning.kies.kooktijd')}
          <Chips
            opties={kooktijdOpties.map((o) => o.id)}
            gekozen={keuzes.kooktijden}
            label={(id) => t(`kooktijd.${id as KooktijdCode}`, KOOKTIJD_BEREIK[id as KooktijdCode])}
            onWissel={wisselKooktijd}
          />
        </View>
      )}

      {fase === 'stijl' && (
        <View style={s.blok}>
          {kopStap('planning.kies.stijl')}
          <View style={s.tegels}>
            {stijlOpties.map((o) => {
              const aan = keuzes.stijlen.includes(o.id);
              return (
                <Pressable
                  key={o.id}
                  style={[s.tegel, aan && s.tegelAan]}
                  onPress={() => wisselStijl(o.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: aan }}
                >
                  {/* WEEK-244: een foto van een traditioneel gerecht met de vlag; hartig/zoet houden de illustratie. */}
                  {heeftStijlFoto(o.id) ? <GerechtFoto stijl={o.id} stijlFotos={stijlFotos} vol /> : <Stijlbeeld id={o.id} vol />}
                  <Text style={[s.tegelTekst, aan && s.tegelTekstAan]}>{t(STIJL_SLEUTEL[o.id as keyof typeof STIJL_SLEUTEL] ?? 'stijlOptie.hartig')}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {fase === 'vermijden' && (
        <View style={s.blok}>
          {kopStap('planning.kies.vermijd')}
          <Text style={s.hint}>{t('planning.vermijdOptioneel')}</Text>
          {/* WEEK-221: een eetwijze, geen ingrediënt: aparte schakelaar bovenaan. */}
          <Pressable
            style={s.schakelRij}
            onPress={() => zetVegetarisch(!keuzes.enkelVegetarisch)}
            accessibilityRole="switch"
            accessibilityState={{ checked: !!keuzes.enkelVegetarisch }}
          >
            <Text style={s.schakelTekst}>{t('planning.enkelVegetarisch')}</Text>
            <Switch
              value={!!keuzes.enkelVegetarisch}
              onValueChange={zetVegetarisch}
              trackColor={{ true: PETROL, false: PALET.randDonker }}
              thumbColor="#fff"
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>
          <Text style={s.subkop}>{t('planning.vermijdIngredienten')}</Text>
          <Chips opties={vermijdOpties} gekozen={keuzes.vermijd as Vermijd[]} label={(v) => t(`vermijd.${v}`)} onWissel={wisselVermijdKeuze} />
        </View>
      )}

      {fase === 'plan' && (
        <View style={s.blok}>
          {/* WEEK-264: infoknop rechts van de titel die de icoontjes op de kaarten uitlegt. */}
          <View style={s.kopRijInfo}>
            {kopStap('planning.kies.plan')}
            {kaarten && <IconenUitleg t={(k) => t(k as never)} kleur={PETROL} />}
          </View>
          {profiel && !gezinIngesteld && <Text style={s.melding}>{t('planning.geenGezin')}</Text>}
          {gezinIngesteld && planZonderHoeveelheden(plan) && (
            <Text style={s.melding}>{t('planning.zonderHoeveelheden')}</Text>
          )}
          {/* WEEK-268: zonder ingesteld gezin is de knop uitgegrijsd; het gezinsicoon rechtsboven licht op. */}
          <Pressable
            style={[s.knop, (bezig || !gezinIngesteld) && s.uit]}
            onPress={vraagNieuwPlan}
            disabled={bezig || !profiel || !mag || !gezinIngesteld}
            accessibilityState={{ disabled: bezig || !profiel || !mag || !gezinIngesteld }}
          >
            {bezig ? <ActivityIndicator color="#fff" /> : <Text style={s.knopTekst}>{t('planning.plan')}</Text>}
          </Pressable>
          {melding && melding.index === undefined && (
            <View style={s.infoVak} accessibilityRole="alert">
              <Ionicons name="information-circle" size={20} color={PETROL} />
              <Text style={s.infoTekst}>{melding.tekst}</Text>
              {melding.zelfKiezen && melding.index !== undefined && (
                <Pressable style={s.kleineKnop} onPress={() => { const i = melding.index as number; setMelding(null); kiesZelf(i); }} accessibilityRole="button">
                  <Text style={s.kleineKnopTekst}>{t('planning.zelfKiezen')}</Text>
                </Pressable>
              )}
            </View>
          )}
          {toonEerstKoken && (
            <View style={s.infoVak} accessibilityRole="alert">
              <Ionicons name="information-circle" size={20} color={PETROL} />
              <Text style={s.infoTekst}>{t('planning.eerstKoken')}</Text>
            </View>
          )}
          {!kaarten && !bezig && gezinIngesteld && <Text style={s.leeg}>{t('planning.leeg')}</Text>}
          {plan && !mag && <Text style={s.melding}>{beheerTekst}</Text>}

          {kaarten && (
            <>
              {kaarten.kort && <Text style={s.melding}>{t('planning.kort', { n: kaarten.dagen.length })}</Text>}
              {kaarten.herhaald && <Text style={s.melding}>{t('planning.herhaald')}</Text>}
              {kaarten.versoepeld && <Text style={s.melding}>{t('planning.versoepeld')}</Text>}
              {kaarten.dagen.map(({ dag, datum, moment, recept, gedaan, bevestigd, ontbreekt }, index) => {
                // WEEK-366: berekend uit wat nu in huis ligt (het bewaarde veld uitFrigo werd niet meer ingevuld).
                const uitFrigo = gedaan ? [] : alInHuisNamen(recept.ingredienten, inHuis, taal);
                const wijzigbaar = magDagWijzigen(kaarten.dagen[index]);
                // Het boekje verschijnt bij elk gerecht, ook vóór bevestigen (WEEK-81, WEEK-113, WEEK-236).
                const heeftBereiding = toonBereidingsIcoon(bevestigd);
                return (
                  <View key={`${index}-${dag}`} style={[s.kaart, bevestigd && s.kaartBevestigd, gedaan && s.kaartGedaan]}>
                    {/* WEEK-390: links de foto met daaronder de knoppen (zoals vóór WEEK-390), rechts de gegevens. */}
                    <View style={s.kaartRij}>
                    <View style={s.kaartLinks}>
                      {/* WEEK-244: foto van keuken en soort gerecht, met de vlag van de keuken. */}
                      <GerechtFoto pad={recept.foto} stijl={recept.stijlen[0]} stijlFotos={stijlFotos} />
                      {/* WEEK-284: vóór bevestigen de vier keuzes onder de foto, twee per rij. */}
                      {wijzigbaar ? (
                        <View style={s.actieRij}>
                          <ActieIcoon
                            naam="checkmark-circle-outline"
                            label={t('planning.bevestigDeze')}
                            onPress={() => (mag ? bevestigDagKnop(index) : toonBeheer(index))}
                          />
                          <ActieIcoon
                            naam="refresh-outline"
                            label={t('planning.reset', { dag: t(dagSleutel(dag)) })}
                            bezig={bezigDag === index}
                            onPress={() => (mag ? herdoeDag(index) : toonBeheer(index))}
                          />
                          {magZelfKiezen(kaarten.dagen[index]) && (
                            <ActieIcoon
                              naam="create-outline"
                              label={t('planning.zelfKiezen')}
                              onPress={() => (mag ? kiesZelf(index) : toonBeheer(index))}
                            />
                          )}
                          {magDagVerwijderen(kaarten.dagen[index]) && (
                            <ActieIcoon
                              naam="trash-outline"
                              label={t('planning.verwijderLabel', { dag: t(dagSleutel(dag)) })}
                              onPress={() => (mag ? setVerwijderVraag(index) : toonBeheer(index))}
                            />
                          )}
                      
                        </View>
                      ) : bevestigd ? (
                        // WEEK-390: na bevestigen een fijne knop Gekookt onder de foto, voor elk gezinslid (WEEK-389).
                        <Pressable
                                                  style={({ pressed }) => [s.gekooktKnop, gedaan && s.gekooktKnopAan, pressed && { opacity: 0.85 }]}
                                                  onPress={() => wisselGedaanKnop(index)}
                                                  disabled={bezigGedaan !== null}
                                                  accessibilityRole="checkbox"
                                                  accessibilityState={{ checked: !!gedaan }}
                                                  accessibilityLabel={t('planning.gedaanLabel', { recept: inTaal(recept, taal).naam })}
                                                >
                                                  {bezigGedaan === index ? (
                                                    <ActivityIndicator size="small" color={gedaan ? '#fff' : PETROL} />
                                                  ) : (
                                                    <Ionicons name={gedaan ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={gedaan ? '#fff' : PETROL} />
                                                  )}
                                                  <Text style={[s.gekooktTekst, gedaan && s.gekooktTekstAan]} numberOfLines={1}>{t('planning.gekookt')}</Text>
                                                </Pressable>
                      ) : null}
                    </View>
                    <View
                      style={s.kaartInhoud}
                      // WEEK-391: breed genoeg? Dan staat de naam naast de icoontjes, anders eronder in de volle breedte.
                      onLayout={(e) => { const breed = naamNaastIcoontjes(e.nativeEvent.layout.width); if (breed !== inhoudBreed) setInhoudBreed(breed); }}
                    >
                    {/* WEEK-391: op een smalle kaart staat de datum mooi midden naast de icoontjes. */}
                    <View style={[s.kaartKopRij, !inhoudBreed && { alignItems: 'center' }]}>
                    <View style={s.kaartKopTekst}>
                    <View style={s.kaartKop}>
                      <Text style={s.dag}>{(datum ? kortDatum(datum, taal) : '') || t(dagSleutel(dag))}{moment && moment !== 'avond' ? ` · ${t(`moment.${moment}`)}` : ''}</Text>
                      {/* WEEK-390: één statuslabel; na koken staat de status in de actiebalk (✓ Gekookt), niet dubbel. */}
                      {!gedaan && (
                        <Text style={bevestigd ? s.statusAan : s.statusWacht}>{t(bevestigd ? 'planning.bevestigd' : 'planning.nogTeBevestigen')}</Text>
                      )}
                    </View>
                    {/* WEEK-391: op een brede kaart de naam meteen onder de datum, naast de icoontjes (hoogstens 3 regels). */}
                    {inhoudBreed && <Text style={s.naam} numberOfLines={3}>{inTaal(recept, taal).naam}</Text>}
                    </View>
                    {/* WEEK-284/391: vuilbakje en boekje rechtsboven op de kaart. */}
                    <View style={s.kopIcoontjes}>
                    {!wijzigbaar && bevestigd && !gedaan && magDagVerwijderen(kaarten.dagen[index]) && (
                      <ActieIcoon
                        klein
                        naam="trash-outline"
                        label={t('planning.verwijderLabel', { dag: t(dagSleutel(dag)) })}
                        onPress={() => (mag ? setVerwijderVraag(index) : toonBeheer(index))}
                      />
                    )}
                    {heeftBereiding && (
                      <ActieIcoon
                        klein
                        naam="book-outline"
                        label={t('bereiding.icoon')}
                        // WEEK-327: de dag gaat mee, zodat de bereiding net dit gerecht op "gekookt" kan zetten.
                        onPress={() => router.push({ pathname: '/bereiding', params: { id: recept.id, naam: inTaal(recept, taal).naam, minuten: String(recept.minuten), dag: String(index) } })}
                      />
                    )}
                    </View>
                    </View>
                    {/* WEEK-391: op een smalle kaart (telefoon) de naam in de volle breedte onder datum en icoontjes. */}
                    {!inhoudBreed && <Text style={s.naam} numberOfLines={3}>{inTaal(recept, taal).naam}</Text>}
                    {!gedaan && uitFrigo && uitFrigo.length > 0 && (
                      <Text style={s.uitFrigo} numberOfLines={1}>{t('planning.uitFrigo', { namen: uitFrigo.join(', ') })}</Text>
                    )}
                    <View style={s.rij}>
                      <Text style={[s.badge, { backgroundColor: SOORT_KLEUR[recept.soort] }]}>{t(`soort.${recept.soort}`)}</Text>
                      <Text style={s.min}>{t('algemeen.minuten', { n: recept.minuten })}</Text>
                      {/* WEEK-387: de sterren van het gezin achter de kooktijd; enkel tonen, geen knop. */}
                      {(() => {
                        const sterren = sterrenOpKaart(recept.id, beoordelingen);
                        if (sterren === undefined) return null;
                        return (
                          <View style={s.sterren} accessible accessibilityLabel={t('planning.sterrenLabel', { recept: inTaal(recept, taal).naam, sterren })}>
                            <Ionicons name="star" size={13} color={GOUD} />
                            <Text style={s.sterrenTekst}>{sterren}</Text>
                          </View>
                        );
                      })()}
                    </View>
                    </View>
                    </View>
                    {receptStatus(kaarten.dagen[index]) === 'ontbreekt' ? (
                      <View style={s.ontbreekt}>
                        <Text style={s.ontbreektTekst}>{t('status.ontbreekt', { namen: (ontbreekt ?? []).join(', ') })}</Text>
                        <View style={s.ontbreektKnoppen}>
                          {wijzigbaar && (
                            <Pressable style={s.kleineKnop} onPress={() => herdoeDag(index)} disabled={bezigDag !== null || !mag}>
                              <Text style={s.kleineKnopTekst}>{t('planning.anderGerecht')}</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    ) : (
                      null
                    )}
                    {melding && melding.index === index && (
                      <View style={[s.infoVak, s.infoInKaart]} accessibilityRole="alert">
                        <Ionicons name="information-circle" size={20} color={PETROL} />
                        <Text style={s.infoTekst}>{melding.tekst}</Text>
                        {melding.zelfKiezen && melding.index !== undefined && (
                          <Pressable style={s.kleineKnop} onPress={() => { const i = melding.index as number; setMelding(null); kiesZelf(i); }} accessibilityRole="button">
                            <Text style={s.kleineKnopTekst}>{t('planning.zelfKiezen')}</Text>
                          </Pressable>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </>
          )}

        </View>
      )}

      {/* WEEK-284: de vraag bij het vuilbakje in een venster in het midden van het scherm (een React-venster: werkt ook op het web). */}
      <Modal visible={verwijderVraag !== null} transparent animationType="fade" onRequestClose={() => setVerwijderVraag(null)}>
        <Pressable style={s.vensterAchtergrond} onPress={() => setVerwijderVraag(null)}>
          <Pressable style={s.venster} onPress={() => undefined} accessibilityRole="alert">
            <Text style={s.vensterTitel}>{t('planning.verwijderVraag')}</Text>
            {verwijderVraag !== null && plan?.dagen[verwijderVraag] && (
              <Text style={s.vensterTekst}>
                {t('lijst.receptTitel', { dag: t(dagSleutel(plan.dagen[verwijderVraag].dag)), recept: inTaal(plan.dagen[verwijderVraag].recept, taal).naam })}
              </Text>
            )}
            {/* WEEK-319: bij een bevestigd gerecht staan de ingrediënten op de boodschappenlijst. */}
            {verwijderVraag !== null && plan?.dagen[verwijderVraag]?.bevestigd && (
              <Text style={s.vensterTekst}>{t('planning.verwijderLijst')}</Text>
            )}
            <View style={s.vensterKnoppen}>
              <Pressable style={[s.vensterKnop, s.verwijderNee]} onPress={() => setVerwijderVraag(null)} accessibilityRole="button">
                <Text style={s.verwijderNeeTekst}>{t('frigo.bewerkAnnuleer')}</Text>
              </Pressable>
              <Pressable style={[s.vensterKnop, s.verwijderJa]} onPress={() => verwijderVraag !== null && verwijderDagKnop(verwijderVraag)} accessibilityRole="button">
                <Text style={s.verwijderJaTekst}>{t('planning.verwijderJa')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <SterrenVraag
        naam={sterrenVoor?.naam}
        beoordeling={beoordelingen.find((b) => b.receptId === sterrenVoor?.receptId)}
        t={(k, w) => t(k as Sleutel, w)}
        onSterren={(n) => sterrenVoor && void bewaarSterren(sterrenVoor.receptId, n).then(setBeoordelingen)}
        onSluit={() => setSterrenVoor(null)}
      />

      {meldVoorkeur && <Text style={s.melding}>{t(meldVoorkeur)}</Text>}

      <View style={s.navigatie}>
        {vorigeFase(fase) && (
          <Pressable style={[s.tweedeKnop, s.navKnop]} onPress={gaTerug} accessibilityRole="button">
            <Text style={s.tweedeKnopTekst}>{t('planning.terug')}</Text>
          </Pressable>
        )}
        {volgendeFase(fase) && (
          <Pressable
            style={[s.knop, s.navKnop, !kanVerder(fase, keuzes) && s.uit]}
            onPress={gaVerder}
            disabled={!kanVerder(fase, keuzes)}
            accessibilityRole="button"
          >
            <Text style={s.knopTekst}>{t('planning.volgende')}</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 40, backgroundColor: PAPIER },
  profiel: { color: PETROL, fontWeight: '600' },
  stappen: { flexDirection: 'row', gap: 6 },
  stap: { flex: 1, height: 6, borderRadius: 3, backgroundColor: LIJN },
  stapAan: { backgroundColor: PETROL },
  stapNamen: { flexDirection: 'row', gap: 6 },
  stapNaam: { flex: 1, textAlign: 'center', color: MUTED, fontSize: 11, fontWeight: '600' },
  stapNaamAan: { color: PETROL, fontWeight: '800' },
  blok: { gap: 12, backgroundColor: '#fff', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: LIJN },
  kopRij: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kop: { fontSize: 18, fontWeight: '800', color: INKT, flexShrink: 1 },
  kopRijInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  subkop: { fontWeight: '700', color: MUTED, marginTop: 4 },
  hint: { color: MUTED, fontSize: 13 },
  kalender: { width: 48, height: 48, borderRadius: 12, backgroundColor: PETROL_ZACHT, alignItems: 'center', justifyContent: 'center' },
  kalenderDag: { fontSize: 12, fontWeight: '800', color: PETROL, marginTop: -2 },
  kalenderKnop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: PETROL, borderRadius: 14, paddingVertical: 12 },
  kalenderKnopTekst: { color: PETROL, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderColor: PETROL, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6, minHeight: 36, justifyContent: 'center' },
  chipAan: { backgroundColor: PETROL },
  chipTekst: { color: PETROL, fontWeight: '600', fontSize: 13 },
  chipTekstAan: { color: '#fff' },
  schakelRij: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: PETROL_ZACHT, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  schakelTekst: { flex: 1, fontSize: 15, fontWeight: '700', color: PETROL },
  tegels: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tegel: { width: '48%', borderWidth: 1.5, borderColor: LIJN, borderRadius: 14, overflow: 'hidden', backgroundColor: '#fff' },
  tegelAan: { borderColor: PETROL, borderWidth: 2.5 },
  tegelTekst: { padding: 10, fontWeight: '700', color: INKT },
  tegelTekstAan: { color: PETROL },
  melding: { backgroundColor: ORANJE_ZACHT, color: PALET.oranjeTekst, borderRadius: 10, padding: 10, fontSize: 13 },
  leeg: { color: MUTED, textAlign: 'center', marginTop: 8 },
  // WEEK-261/262
  infoVak: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: PALET.petrolZacht, borderRadius: 10, padding: 10 },
  infoTekst: { flex: 1, color: PETROL, fontSize: 13, lineHeight: 18 },
  kaart: { backgroundColor: '#fff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: LIJN },
  kaartBevestigd: { borderColor: PETROL, borderWidth: 1.5 },
  statusAan: { color: PETROL, fontSize: 12, fontWeight: '700' },
  statusWacht: { color: PALET.oranjeTekst, fontSize: 12, fontWeight: '700' },
  kaartRij: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  kaartInhoud: { flex: 1, minWidth: 0, gap: 4 },
  kaartGedaan: { backgroundColor: PALET.papier, borderColor: PALET.rand },
  dag: { fontSize: 13, color: MUTED, fontWeight: '600' },
  // WEEK-106: dag en status onder elkaar, zodat de status niet tegen de dagnaam aan staat.
  kaartKopTekst: { flex: 1, minWidth: 0 },
  kaartKop: { minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2 },
  naam: { fontSize: 17, fontWeight: '700', marginTop: 2, color: INKT },
  bevestigdTekst: { color: PETROL, fontWeight: '700', fontSize: 13, marginTop: 4 },
  rij: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-start', gap: 8, marginTop: 4 },
  gedaanRij: { flexDirection: 'row', justifyContent: 'flex-start', marginTop: 6 },
  badge: { color: '#fff', fontSize: 12, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },
  min: { color: MUTED, fontSize: 13 },
  gepland: { color: MUTED, fontSize: 12, marginTop: 2 },
  uitFrigo: { color: PETROL, fontSize: 12, marginTop: 2, fontWeight: '600' },
  ontbreekt: { backgroundColor: ORANJE_ZACHT, borderRadius: 10, padding: 10, marginTop: 8, gap: 8 },
  ontbreektTekst: { color: PALET.oranjeTekst, fontSize: 13, fontWeight: '600' },
  ontbreektKnoppen: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  kleineKnop: { borderWidth: 1.5, borderColor: ORANJE, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  kleineKnopTekst: { color: PALET.oranjeTekst, fontSize: 12, fontWeight: '700' },
  // WEEK-106: links uitgelijnd en binnen de kaart; bij weinig breedte schuiven ze naar de volgende regel.
  // WEEK-390: links de foto met daaronder de knoppen, twee per rij (zoals vóór WEEK-390).
  kaartLinks: { width: 96, gap: 8 },
  actieRij: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  kopIcoontjes: { flexDirection: 'row', gap: 8 },
  // Gekookt: een fijne pil onder de foto; zacht vlak, na koken gevuld.
  gekooktKnop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 36, width: 96, borderRadius: 18, backgroundColor: PALET.petrolZacht },
  gekooktKnopAan: { backgroundColor: PETROL },
  gekooktTekst: { color: PETROL, fontSize: 13, fontWeight: '700' },
  gekooktTekstAan: { color: '#fff' },
  infoInKaart: { marginTop: 10 },
  actieIcoon: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: PETROL, alignItems: 'center', justifyContent: 'center' },
  actieIcoonAan: { backgroundColor: PETROL },
  // WEEK-284
  actieIcoonKlein: { width: 32, height: 32, borderRadius: 16 },
  kaartKopRij: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  // WEEK-387: sterren van het gezin achter de kooktijd, zonder achtergrond.
  sterren: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sterrenTekst: { color: PALET.sterTekst, fontSize: 13, fontWeight: '700' },
  vensterAchtergrond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  venster: { width: '100%', maxWidth: 400, backgroundColor: '#fff', borderRadius: 16, padding: 18, gap: 10 },
  vensterTitel: { fontSize: 17, fontWeight: '800', color: INKT },
  vensterTekst: { fontSize: 14, color: MUTED },
  vensterKnoppen: { flexDirection: 'row', gap: 10, marginTop: 6 },
  vensterKnop: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  verwijderNee: { borderColor: PALET.randDonker, backgroundColor: '#fff' },
  verwijderNeeTekst: { color: PALET.inkt, fontSize: 15, fontWeight: '700' },
  verwijderJa: { borderColor: PALET.fout, backgroundColor: PALET.fout },
  verwijderJaTekst: { color: '#fff', fontSize: 15, fontWeight: '700' },
  tweedeKnop: { borderWidth: 1.5, borderColor: PETROL, borderRadius: 14, padding: 12, alignItems: 'center' },
  tweedeKnopTekst: { color: PETROL, fontWeight: '700', fontSize: 15 },
  knop: { backgroundColor: PETROL, borderRadius: 14, padding: 14, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
  uit: { opacity: 0.5 },
  knopTekst: { color: '#fff', fontWeight: '700', fontSize: 16 },
  navigatie: { flexDirection: 'row', gap: 10, marginTop: 4 },
  navKnop: { flex: 1 },
});
