import { PALET } from '@/lib/thema';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import type { Toestemming } from '@/lib/prijsstatistiek';
import { laadToestemming, zetToestemming } from '@/opslag/prijsstatistiek';
import { StatistiekUitleg } from '@/ui/statistiekUitleg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { onthoudVertrekUitGezinsprofiel } from '@/lib/planner/startfase';
import {
  aantalPersonen,
  MAX_KINDEREN,
  MAX_VOLWASSENEN,
  Profiel,
  ProfielFout,
  profielNaSync,
  sectiesMetFouten,
  standaardProfiel,
  valideerProfiel,
} from '@/lib/profiel';
import { bewaarProfiel, laadProfiel } from '@/opslag/profiel';
import { bijWijziging, laadBeheerderId, laadGezin, ikId } from '@/opslag/sync';
import { magGezinsprofielWijzigen } from '@/lib/gezinbeheer';
import { zoekPlaats } from '@/opslag/winkels';
import { landInTaal } from '@/lib/land';
import { KEUZE_TALEN, Sleutel, vertaal } from '@/i18n';
import { useTaal } from '@/ui/taal';
import { GezinsRuimte } from '@/ui/gezinsruimte';
import { Inklapbaar } from '@/ui/inklapbaar';
import { gezinsruimteBeschikbaar } from '@/opslag/supabase';
import { aangemeldAls, meldAanMetGoogle, meldAf } from '@/opslag/aanmelden';
import { ROUTE_AANGEMELD, ROUTE_WELKOM } from '@/lib/welkom';
import { verwijderUrl } from '@/lib/privacy';
import { toestemmingKnopNodig, wijzigToestemming } from '@/opslag/advertentie';
import { wisselGroep } from '@/lib/groepen';
import { usePaginaInfo } from '@/ui/paginaInfo';
import { heroHoogte } from '@/lib/welkomFotos';
import { WELKOM_FOTO } from '@/ui/welkomFotos';
import { VELD } from '@/ui/invoerStijl';

// WEEK-289: zelfde huisstijl als de startpagina en Aan de slag (petrol, oranje accent, wit-groen).
const KLEUR = PALET.petrol;
const KLEUR_ZACHT = PALET.petrolZacht;
const ORANJE = PALET.oranje;
const PAPIER = PALET.papier;
const INKT = PALET.inkt;
const ZACHTE_RAND = PALET.rand;

const FOUT_MAX: Record<ProfielFout, number | undefined> = {
  volwassenen: MAX_VOLWASSENEN,
  kinderen: MAX_KINDEREN,
  postcodeLeeg: undefined,
  postcode: undefined,
  gemeente: undefined,
  land: undefined,
};

function Teller({ waarde, min, max, onChange, uit = false }: { waarde: number; min: number; max: number; onChange: (n: number) => void; uit?: boolean }) {
  return (
    <View style={s.teller}>
      <Pressable style={[s.tellerKnop, (waarde <= min || uit) && s.uit]} disabled={uit || waarde <= min} onPress={() => onChange(waarde - 1)}>
        <Text style={s.tellerTekst}>−</Text>
      </Pressable>
      <Text style={s.tellerWaarde}>{waarde}</Text>
      <Pressable style={[s.tellerKnop, (waarde >= max || uit) && s.uit]} disabled={uit || waarde >= max} onPress={() => onChange(waarde + 1)}>
        <Text style={s.tellerTekst}>+</Text>
      </Pressable>
    </View>
  );
}

export default function ProfielScherm() {
  const { t, tn, taal, voorkeur, zetVoorkeur } = useTaal();
  // WEEK-359: de toestemming voor anonieme prijsstatistieken (enkel op dit toestel).
  const [statistiek, setStatistiek] = useState<Toestemming | undefined>(undefined);
  useEffect(() => {
    laadToestemming().then(setStatistiek);
  }, []);
  const { height: schermHoogte } = useWindowDimensions();
  // Welke secties open staan (WEEK-126); standaard zijn ze allemaal ingeklapt.
  const [uitgeklapt, setUitgeklapt] = useState<Set<string>>(new Set());
  const wissel = (sleutel: string) => setUitgeklapt((o) => wisselGroep(o, sleutel));
  const [profiel, setProfiel] = useState<Profiel>(standaardProfiel());
  // WEEK-168: enkel de beheerder van het gezin past het gezinsprofiel aan. Tot het geladen is: niet wijzigen.
  const [mag, setMag] = useState(false);
  const [fouten, setFouten] = useState<ProfielFout[]>([]);
  const [plaatsFout, setPlaatsFout] = useState(false);
  // WEEK-314: met welk account dit toestel aangemeld is (undefined: anoniem of niet aangemeld; WEEK-323: dan Aanmelden met Google).
  const [account, setAccount] = useState<string | undefined>(undefined);
  const [afmeldVraag, setAfmeldVraag] = useState(false);
  const [afmeldBezig, setAfmeldBezig] = useState(false);
  const [afmeldFout, setAfmeldFout] = useState(false);
  // WEEK-323: zonder account (anoniem of geen sessie) kan dit toestel zich hier met Google aanmelden.
  const [aanmeldBezig, setAanmeldBezig] = useState(false);
  const [aanmeldFout, setAanmeldFout] = useState(false);
  // WEEK-325: knop om de toestemming voor reclame te wijzigen, enkel waar Google dat vereist (EER, VK, CH).
  const [toestemmingKnop, setToestemmingKnop] = useState(false);
  // Enkel het antwoord op de laatst ingevoerde postcode telt.
  const laatstePostcode = useRef('');
  // WEEK-193: "Hoe werkt het?" zit achter het info-icoon rechtsboven, niet meer bovenaan de pagina.
  const { popup } = usePaginaInfo({
    pagina: 'gezin',
    kleur: KLEUR,
    infoLabel: t('pagina.infoKnop'),
    sluitLabel: t('pagina.sluiten'),
    rond: true,
  });

  // WEEK-338: het laatst geladen profiel, om te weten of de gebruiker intussen zelf iets veranderde.
  const laatstGeladen = useRef<Profiel>(standaardProfiel());
  const laadMag = useCallback(() => {
    laadGezin()
      .then(async (gezin) => (gezin ? magGezinsprofielWijzigen(true, await laadBeheerderId(), await ikId()) : true))
      .catch(() => false)
      .then(setMag);
  }, []);

  // WEEK-338: na het aansluiten bij een gezinsruimte komt het gedeelde gezinsprofiel binnen terwijl dit scherm open is.
  // Toon het meteen (vroeger bleven de lege velden staan en vroeg de app opnieuw om adres en gezin).
  useEffect(() => {
    const stopProfiel = bijWijziging('profiel', () => {
      laadProfiel().then((binnen) => {
        setProfiel((opScherm) => profielNaSync(opScherm, laatstGeladen.current, binnen));
        laatstGeladen.current = binnen;
        setFouten([]);
      });
    });
    const stopGezin = bijWijziging('gezin', laadMag);
    const stopLeden = bijWijziging('leden', laadMag);
    return () => {
      stopProfiel();
      stopGezin();
      stopLeden();
    };
  }, [laadMag]);

  useFocusEffect(
    useCallback(() => {
      laadProfiel().then((p) => {
        laatstGeladen.current = p;
        setProfiel(p);
        setFouten([]);
      });
      laadMag();
      aangemeldAls().then(setAccount).catch(() => setAccount(undefined));
      toestemmingKnopNodig().then(setToestemmingKnop).catch(() => setToestemmingKnop(false));
      setAanmeldFout(false);
      setAanmeldBezig(false);
      setAfmeldVraag(false);
      setAfmeldFout(false);
      // WEEK-100: bij elk vertrek (knop, menu of bewaren) onthouden zodat de weekplanner opnieuw start.
      // WEEK-388: het scherm blijft bestaan na het verlaten; bij de volgende opening staat alles weer dicht.
      return () => {
        onthoudVertrekUitGezinsprofiel();
        setUitgeklapt(new Set());
      };
    }, [])
  );

  const wijzig = (deel: Partial<Profiel>) => setProfiel((p) => ({ ...p, ...deel }));
  const wijzigAdres = (deel: Partial<Profiel['adres']>) => setProfiel((p) => ({ ...p, adres: { ...p.adres, ...deel } }));

  // WEEK-69: bij een volledige Belgische postcode stellen we de gemeente en het land voor.
  // Het antwoord wordt enkel gebruikt als de postcode dan nog steeds dezelfde is.
  // WEEK-104: lukt het opzoeken niet (geen verbinding of geen plaats), dan krijgt de gebruiker een melding.
  const wijzigPostcode = (postcode: string) => {
    wijzigAdres({ postcode });
    const pc = postcode.trim();
    laatstePostcode.current = pc;
    setPlaatsFout(false);
    if (!/^\d{4}$/.test(pc)) return;
    zoekPlaats(pc)
      .then((plaats) => {
        if (laatstePostcode.current !== pc) return;
        if (!plaats) {
          setPlaatsFout(true);
          return;
        }
        setProfiel((p) =>
          p.adres.postcode.trim() === pc ? { ...p, adres: { ...p.adres, gemeente: plaats.gemeente, land: plaats.land } } : p,
        );
      })
      .catch(() => {
        if (laatstePostcode.current === pc) setPlaatsFout(true);
      });
  };

  // WEEK-323: aanmelden met Google vanuit het profiel. Google opent; de terugkeer gaat langs /aangemeld (zoals bij de start).
  const aanmelden = async () => {
    setAanmeldFout(false);
    setAanmeldBezig(true);
    try {
      await meldAanMetGoogle();
      if (Platform.OS !== 'web') router.replace(ROUTE_AANGEMELD);
    } catch {
      setAanmeldFout(true);
      setAanmeldBezig(false);
    }
  };

  // WEEK-314: afmelden op dit toestel; daarna het startscherm om (eventueel met een ander account) aan te melden.
  const afmelden = async () => {
    setAfmeldFout(false);
    setAfmeldBezig(true);
    try {
      await meldAf();
      router.replace(ROUTE_WELKOM);
    } catch {
      setAfmeldFout(true);
    } finally {
      setAfmeldBezig(false);
      setAfmeldVraag(false);
    }
  };

  const bewaar = async () => {
    const gevonden = valideerProfiel(profiel);
    setFouten(gevonden);
    if (gevonden.length) {
      // UAT 26/11: de secties met een fout klappen open, zodat de gebruiker ziet wat er nog ontbreekt.
      setUitgeklapt((open) => new Set([...open, ...sectiesMetFouten(gevonden)]));
      return;
    }
    await bewaarProfiel(profiel);
    laatstGeladen.current = profiel;
    // WEEK-100: na bewaren direct naar het menu.
    router.navigate('/');
  };

  return (
    <ScrollView style={s.scherm} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      {popup}
      {/* WEEK-289: sfeerfoto bovenaan (het gezin samen aan het werk) die zacht overloopt in de achtergrond; de kop ligt erover. */}
      <View style={[s.hero, { height: Math.round(heroHoogte(schermHoogte) * 0.75) }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image source={WELKOM_FOTO.huishouden} style={[s.vulFoto, s.heroRand]} resizeMode="cover" />
        <LinearGradient colors={['rgba(23,32,26,0.30)', 'rgba(23,32,26,0)', 'rgba(245,249,248,0)', PAPIER]} locations={[0, 0.35, 0.75, 0.98]} style={StyleSheet.absoluteFill} />
      </View>
      <View style={s.kopBlok}>
        <View style={s.badge}>
          <Ionicons name="people-outline" size={28} color={KLEUR} />
        </View>
        <Text style={s.titel} accessibilityRole="header">{t('tab.gezin.titel')}</Text>
        <View style={s.scheiding} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={s.scheidingLijn} />
          <Ionicons name="leaf" size={14} color={ORANJE} />
          <View style={s.scheidingLijn} />
        </View>
        <Text style={s.intro}>{t('profiel.intro')}</Text>
      </View>
      <View style={s.blokken}>

      {/* Taal (WEEK-126, WEEK-179): enkel de vier ondersteunde talen. Zonder keuze gebruikt de app de taal van het toestel. */}
      <Inklapbaar titel={t('profiel.taal')} icoon="language-outline" open={uitgeklapt.has('taal')} onWissel={() => wissel('taal')}>
        <View style={s.kaart}>
          <Text style={s.hint}>{t('profiel.taalHint')}</Text>
          {KEUZE_TALEN.map((code) => (
            <Pressable key={code} style={s.taalRij} onPress={() => zetVoorkeur(code)} accessibilityRole="radio" accessibilityState={{ selected: voorkeur === code }}>
              <Text style={s.label}>{vertaal(code, 'taal.naam')}</Text>
              {voorkeur === code && <Text style={s.vinkje}>✓</Text>}
            </Pressable>
          ))}
        </View>
      </Inklapbaar>

      {/* WEEK-294: Gezin en Gezinsruimte in één blok: wie er mee eet, en (optioneel) samen delen. */}
      <Inklapbaar titel={t('profiel.gezin')} icoon="people-outline" open={uitgeklapt.has('gezin')} onWissel={() => wissel('gezin')}>
      <Text style={s.deelKop}>{t('profiel.wieEet')}</Text>
      <View style={s.kaart}>
        {!mag && <Text style={s.hint}>{t('profiel.alleenBeheerder')}</Text>}
        <View style={s.rij}>
          <Text style={s.label}>{t('profiel.volwassenen')}</Text>
          <Teller waarde={profiel.volwassenen} min={1} max={MAX_VOLWASSENEN} uit={!mag} onChange={(n) => wijzig({ volwassenen: n })} />
        </View>
        <View style={s.rij}>
          <View>
            <Text style={s.label}>{t('profiel.kinderen')}</Text>
            <Text style={s.hint}>{t('profiel.kinderHint')}</Text>
          </View>
          <Teller waarde={profiel.kinderen} min={0} max={MAX_KINDEREN} uit={!mag} onChange={(n) => wijzig({ kinderen: n })} />
        </View>
        <Text style={s.totaal}>{t('profiel.samen', { personen: tn('algemeen.personen', aantalPersonen(profiel)) })}</Text>
      </View>
      {/* WEEK-250: de uitleg hoort bij het blok Gezin en klapt mee in, zoals de uitleg bij Adres. */}
      <View style={[s.waarom, s.waromInBlok]}>
        <Text style={s.waromKop}>{t('profiel.waarom.titel')}</Text>
        <Text style={s.hint}>{t('profiel.waarom.tekst')}</Text>
      </View>
      {gezinsruimteBeschikbaar() && (
        <>
          <View style={s.deelScheiding} />
          <Text style={s.deelKop}>{t('profiel.samenDelen')}</Text>
          <GezinsRuimte kopTonen={false} />
        </>
      )}
      </Inklapbaar>

      <Inklapbaar titel={t('profiel.adres')} icoon="location-outline" open={uitgeklapt.has('adres')} onWissel={() => wissel('adres')}>
      <View style={s.kaart}>
        {!mag && <Text style={s.hint}>{t('profiel.alleenBeheerder')}</Text>}
        <View style={s.info}>
          <Text style={s.waromKop}>{t('profiel.winkelsTitel')}</Text>
          <Text style={s.hint}>{t('profiel.winkelsTekst')}</Text>
        </View>
        <Text style={s.hint}>{t('profiel.plaatsVoorstel')}</Text>
        {plaatsFout && <Text style={s.fout}>{t('profiel.plaatsNietGevonden')}</Text>}
        <View style={s.rijVelden}>
          <View style={{ width: 100, gap: 4 }}>
            <Text style={s.label}>{t('profiel.postcode')}</Text>
            <TextInput style={s.veld} value={profiel.adres.postcode} onChangeText={wijzigPostcode} keyboardType="number-pad" editable={mag} accessibilityLabel={t('profiel.postcode')} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.label}>{t('profiel.gemeente')}</Text>
            <TextInput style={s.veld} value={profiel.adres.gemeente} onChangeText={(tekst) => wijzigAdres({ gemeente: tekst })} editable={mag} accessibilityLabel={t('profiel.gemeente')} />
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <Text style={s.label}>{t('profiel.land')}</Text>
          <TextInput style={s.veld} value={landInTaal(profiel.adres.land, taal)} onChangeText={(tekst) => wijzigAdres({ land: tekst })} editable={mag} accessibilityLabel={t('profiel.land')} />
        </View>
      </View>
      </Inklapbaar>

      {/* WEEK-323: Account staat er altijd. Zonder account: aanmelden met Google (dit toestel koppelen). */}
        <Inklapbaar titel={t('profiel.account')} icoon="person-circle-outline" open={uitgeklapt.has('account')} onWissel={() => wissel('account')}>
          <View style={s.kaart}>
            {account === undefined ? (
              <>
                <Text style={s.hint}>{t('account.zonder')}</Text>
                <Pressable style={s.afmeldKnop} onPress={aanmelden} disabled={aanmeldBezig} accessibilityRole="button">
                  <Ionicons name="logo-google" size={18} color={KLEUR} />
                  <Text style={s.chipTekst}>{t('welkom.accountGoogle')}</Text>
                </Pressable>
                {aanmeldFout && <Text style={s.fout}>{t('account.aanmeldFout')}</Text>}
              </>
            ) : (
            <>
            {!!account && <Text style={s.label}>{t('account.aangemeldAls', { email: account })}</Text>}
            {afmeldVraag ? (
              <View style={s.info}>
                <Text style={s.hint}>{t('account.afmeldVraag')}</Text>
                <View style={s.chips}>
                  <Pressable style={[s.chip, s.chipActief]} onPress={afmelden} disabled={afmeldBezig} accessibilityRole="button">
                    <Text style={[s.chipTekst, s.chipTekstActief]}>{t('account.jaAfmelden')}</Text>
                  </Pressable>
                  <Pressable style={s.chip} onPress={() => setAfmeldVraag(false)} disabled={afmeldBezig} accessibilityRole="button">
                    <Text style={s.chipTekst}>{t('aangemeld.annuleren')}</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable style={s.afmeldKnop} onPress={() => setAfmeldVraag(true)} accessibilityRole="button">
                <Ionicons name="log-out-outline" size={18} color={KLEUR} />
                <Text style={s.chipTekst}>{t('account.afmelden')}</Text>
              </Pressable>
            )}
            {afmeldFout && <Text style={s.fout}>{t('account.fout')}</Text>}
            </>
            )}
            {/* WEEK-324: Google Play eist een weg in de app om je account en gegevens te laten verwijderen. */}
            <Pressable onPress={() => void Linking.openURL(verwijderUrl(taal))} accessibilityRole="link" hitSlop={8}>
              <Text style={s.verwijderLink}>{t('account.verwijderen')}</Text>
            </Pressable>
            {/* WEEK-325: AdMob/GDPR – de gebruiker kan zijn keuze voor reclame altijd wijzigen of intrekken. */}
            {toestemmingKnop && (
              <Pressable onPress={() => void wijzigToestemming()} accessibilityRole="button" hitSlop={8}>
                <Text style={s.verwijderLink}>{t('account.toestemmingReclame')}</Text>
              </Pressable>
            )}
          </View>
        </Inklapbaar>

      {/* WEEK-359: de toestemming voor anonieme prijsgegevens intrekken of geven (wettelijk verplicht, één schakelaar).
          WEEK-386: als blok Privacy onderaan, na Account. */}
      <Inklapbaar titel={t('statistiek.profielTitel')} icoon="shield-checkmark-outline" open={uitgeklapt.has('privacy')} onWissel={() => wissel('privacy')}>
        <View style={s.kaart}>
          <View style={s.rij}>
            <Text style={[s.label, { flex: 1 }]}>{t('statistiek.profielSchakelaar')}</Text>
            <Switch
              value={statistiek === 'ja'}
              onValueChange={(aan) => {
                const nieuw = aan ? 'ja' : 'nee';
                setStatistiek(nieuw);
                void zetToestemming(nieuw);
              }}
              trackColor={{ true: PALET.petrol, false: PALET.randDonker }}
              thumbColor="#fff"
              accessibilityLabel={t('statistiek.profielSchakelaar')}
            />
          </View>
          {/* Dezelfde uitleg als in het venster bij het eerste openen, plus wat er gebeurt als je je account laat verwijderen. */}
          <StatistiekUitleg metVerwijderen />
        </View>
      </Inklapbaar>

      {fouten.map((f) => (
        <Text key={f} style={s.fout}>• {t(`fout.${f}` as Sleutel, { max: FOUT_MAX[f] ?? '' })}</Text>
      ))}

      <Pressable style={s.knop} onPress={bewaar} accessibilityRole="button">
        <Text style={s.knopTekst}>{t('profiel.bewaar')}</Text>
      </Pressable>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scherm: { backgroundColor: PAPIER },
  container: { paddingBottom: 40 },
  vulFoto: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  // WEEK-395: de foto stopt net voor de rand, zodat er onder het verloop geen dun lijntje overblijft.
  heroRand: { height: '99%' },
  hero: { width: '100%', overflow: 'hidden', backgroundColor: PAPIER },
  kopBlok: { alignItems: 'center', gap: 8, paddingHorizontal: 24, marginTop: -34 },
  badge: { width: 66, height: 66, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 6, shadowColor: PALET.inkt, shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  titel: { fontSize: 32, fontWeight: '900', color: INKT, textAlign: 'center', lineHeight: 37, letterSpacing: -0.8 },
  scheiding: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  scheidingLijn: { width: 44, height: 1.5, borderRadius: 1, backgroundColor: PALET.randDonker },
  intro: { fontSize: 17, color: PALET.grijs, textAlign: 'center', maxWidth: 340, lineHeight: 25, fontWeight: '500' },
  blokken: { paddingHorizontal: 16, gap: 12, marginTop: 24 },
  kop: { fontWeight: '700', fontSize: 15, color: PALET.inkt, marginTop: 10 },
  deelKop: { fontSize: 15, fontWeight: '800', color: INKT, paddingHorizontal: 4, marginTop: 2 },
  deelScheiding: { height: 1, backgroundColor: ZACHTE_RAND, marginVertical: 4 },
  kaart: { backgroundColor: '#fff', borderRadius: 14, padding: 4, gap: 12 },
  rij: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 16 },
  waarom: { backgroundColor: PALET.mist, borderRadius: 14, padding: 14, gap: 6 },
  waromInBlok: { marginTop: 12 },
  waromKop: { fontWeight: '700', fontSize: 15, color: PALET.inkt },
  totaal: { color: PALET.grijs, fontSize: 13 },
  taalRij: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  vinkje: { color: KLEUR, fontWeight: '800', fontSize: 16 },
  teller: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tellerKnop: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: KLEUR, alignItems: 'center', justifyContent: 'center' },
  uit: { opacity: 0.3 },
  tellerTekst: { color: KLEUR, fontSize: 20, fontWeight: '700' },
  tellerWaarde: { fontSize: 17, fontWeight: '600', minWidth: 24, textAlign: 'center' },
  // WEEK-329: het gewone invoerveld van de app (src/ui/invoerStijl).
  veld: { ...VELD },
  rijVelden: { flexDirection: 'row', gap: 8 },
  hint: { color: PALET.grijs, fontSize: 13 },
  info: { backgroundColor: PALET.mist, borderRadius: 12, padding: 12, gap: 4 },
  fout: { color: PALET.fout },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderColor: KLEUR, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6, minHeight: 36, justifyContent: 'center' },
  chipActief: { backgroundColor: KLEUR },
  chipTekst: { color: KLEUR, fontWeight: '600' },
  chipTekstActief: { color: '#fff' },
  afmeldKnop: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', borderWidth: 1.5, borderColor: KLEUR, borderRadius: 18, paddingHorizontal: 14, minHeight: 40 },
  verwijderLink: { color: PALET.grijs, fontSize: 13, textDecorationLine: 'underline', marginTop: 4 },
  knop: { backgroundColor: KLEUR, borderRadius: 16, paddingVertical: 17, alignItems: 'center', marginTop: 12 },
  knopTekst: { color: '#fff', fontWeight: '700', fontSize: 17 },
});
