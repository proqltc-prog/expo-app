// WEEK-378: gedeelde bouwstenen voor Boodschappen en In huis: categorie-icoon, voortgangsbalk, geanimeerd vinkvak,
// groepkop met teller en statuslabel. De kleuren komen uit src/lib/voorraadBeeld.ts (oranje = nog kopen, petrol = in huis).
import { PALET } from '@/lib/thema';
import { ComponentProps, ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { KLEUREN, toonKleur, type AfdelingStijl, type InHuisToon, type Voortgang } from '@/lib/voorraadBeeld';

type McNaam = ComponentProps<typeof MaterialCommunityIcons>['name'];
type IonNaam = ComponentProps<typeof Ionicons>['name'];
const NATIEF = Platform.OS !== 'web';
const INKT = PALET.inkt;
const MUTED = PALET.grijs;

/** Rond-vierkant icoon in de kleur van de categorie. `ion`: een Ionicons-naam (lijstcategorieën); anders MaterialCommunityIcons. */
export function GroepIcoon({ stijl, ion, grootte = 30, achtergrond }: { stijl: AfdelingStijl; ion?: string; grootte?: number; achtergrond?: string }) {
  const icoon = Math.round(grootte * 0.6);
  return (
    <View style={[s.groepIcoon, { width: grootte, height: grootte, borderRadius: grootte * 0.32, backgroundColor: achtergrond ?? stijl.zacht }]}>
      {ion ? <Ionicons name={ion as IonNaam} size={icoon} color={stijl.kleur} /> : <MaterialCommunityIcons name={stijl.icoon as McNaam} size={icoon} color={stijl.kleur} />}
    </View>
  );
}

/** Voortgangsbalk "12 van 43 gekocht": groeit vloeiend mee; helemaal gekocht wordt hij petrol. */
export function VoortgangBalk({ v, tekst, klaarTekst, onder }: { v: Voortgang; tekst: string; klaarTekst: string; onder?: ReactNode }) {
  const breedte = useRef(new Animated.Value(v.fractie)).current;
  useEffect(() => {
    Animated.timing(breedte, { toValue: v.fractie, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v.fractie]); // eslint-disable-line react-hooks/exhaustive-deps
  const kleur = v.klaar ? KLEUREN.inHuis : KLEUREN.kopen;
  return (
    <View style={s.balkBlok} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: v.totaal, now: v.gekocht }} accessibilityLabel={v.klaar ? klaarTekst : tekst}>
      <View style={s.balkTekstRij}>
        {v.klaar && <Ionicons name="checkmark-circle" size={15} color={KLEUREN.inHuis} />}
        <Text style={[s.balkTekst, v.klaar && { color: KLEUREN.inHuisDonker }]} numberOfLines={1}>
          {v.klaar ? klaarTekst : tekst}
        </Text>
      </View>
      <View style={s.balkSpoor}>
        <Animated.View
          style={[s.balkVulling, { backgroundColor: kleur, width: breedte.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' }) }]}
        />
      </View>
      {onder}
    </View>
  );
}

/** Vinkvak: grijze rand = nog kopen; afgevinkt wordt het petrol (in huis) met een korte veer-animatie. */
export function VinkVak({ aan, grootte = 24 }: { aan: boolean; grootte?: number }) {
  const schaal = useRef(new Animated.Value(1)).current;
  const eerste = useRef(true);
  useEffect(() => {
    if (eerste.current) {
      eerste.current = false;
      return;
    }
    if (!aan) return;
    Animated.sequence([
      Animated.timing(schaal, { toValue: 1.25, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: NATIEF }),
      Animated.spring(schaal, { toValue: 1, friction: 4, tension: 180, useNativeDriver: NATIEF }),
    ]).start();
  }, [aan]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View
      style={[
        s.vink,
        { width: grootte, height: grootte, borderRadius: grootte * 0.28, transform: [{ scale: schaal }] },
        aan ? { backgroundColor: KLEUREN.inHuis, borderColor: KLEUREN.inHuis } : { borderColor: PALET.grijsLicht },
      ]}
    >
      {aan && <Ionicons name="checkmark" size={grootte * 0.72} color="#fff" />}
    </Animated.View>
  );
}

/**
 * Kop van een groep (categorie of gerecht): getint vlak met icoon, titel (hoogstens 2 regels), teller en pijltje.
 * `teller` is bv. "4/15" (lijst) of "3" (In huis). Het vlak houdt rechts plaats vrij, zodat niets buiten beeld valt.
 */
export function GroepKop({
  icoon,
  stijl,
  titel,
  teller,
  tellerKlaar,
  open,
  onPress,
  extra,
}: {
  icoon: ReactNode;
  stijl: AfdelingStijl;
  titel: string;
  teller: string;
  tellerKlaar?: boolean;
  open: boolean;
  onPress: () => void;
  extra?: ReactNode;
}) {
  return (
    <Pressable
      style={({ pressed }) => [s.kop, { backgroundColor: stijl.zacht }, pressed && { opacity: 0.85 }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${titel}, ${teller}`}
    >
      {icoon}
      <Text style={[s.kopTitel, { color: INKT }]} numberOfLines={3}>
        {titel}
      </Text>
      {extra}
      <View style={[s.kopTeller, { backgroundColor: tellerKlaar ? KLEUREN.inHuis : '#fff', borderColor: tellerKlaar ? KLEUREN.inHuis : stijl.kleur }]}>
        <Text style={[s.kopTellerTekst, { color: tellerKlaar ? '#fff' : stijl.kleur }]}>{teller}</Text>
      </View>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={stijl.kleur} />
    </Pressable>
  );
}

/** Een gekleurd label (bv. "vervalt vr", "voor di") met optioneel icoon; tikbaar als er een onPress is. */
export function StatusLabel({ toon, tekst, icoon, onPress, label }: { toon: InHuisToon; tekst: string; icoon?: IonNaam; onPress?: () => void; label?: string }) {
  const k = toonKleur(toon);
  const inhoud = (
    <>
      {icoon && <Ionicons name={icoon} size={12} color={k.tekst} />}
      <Text style={[s.labelTekst, { color: k.tekst }]} numberOfLines={2}>
        {tekst}
      </Text>
    </>
  );
  return onPress ? (
    <Pressable style={[s.label, { backgroundColor: k.zacht }]} onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label ?? tekst}>
      {inhoud}
    </Pressable>
  ) : (
    <View style={[s.label, { backgroundColor: k.zacht }]}>{inhoud}</View>
  );
}

/** Het bolletje vóór een product in huis, in de kleur van de dringendste status. */
export function Bolletje({ toon }: { toon: InHuisToon }) {
  return <View style={[s.bol, { backgroundColor: toonKleur(toon).kleur }]} />;
}

/**
 * Eén vakje in het overzicht bovenaan In huis: groot getal, korte tekst eronder. Met onPress is het een filter:
 * tik = enkel die producten (het vakje krijgt een rand), nog eens tikken = weer alles. Geen extra knoppen.
 */
export function OverzichtVak({ getal, tekst, kleur, zacht, icoon, aan, onPress }: { getal: number; tekst: string; kleur: string; zacht: string; icoon: IonNaam; aan?: boolean; onPress?: () => void }) {
  const inhoud = (
    <>
      <View style={s.vakRij}>
        <Ionicons name={icoon} size={15} color={kleur} />
        <Text style={[s.vakGetal, { color: kleur }]}>{getal}</Text>
      </View>
      <Text style={[s.vakTekst, { color: kleur }]} numberOfLines={2}>
        {tekst}
      </Text>
    </>
  );
  const stijl = [s.vak, { backgroundColor: zacht, borderColor: aan ? kleur : 'transparent' }];
  return onPress ? (
    <Pressable
      style={({ pressed }) => [...stijl, pressed && { opacity: 0.8 }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!aan }}
      accessibilityLabel={`${getal} ${tekst}`}
    >
      {inhoud}
    </Pressable>
  ) : (
    <View style={stijl} accessibilityLabel={`${getal} ${tekst}`}>
      {inhoud}
    </View>
  );
}

const s = StyleSheet.create({
  groepIcoon: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  balkBlok: { flex: 1, minWidth: 0, gap: 5 },
  balkTekstRij: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  balkTekst: { fontSize: 13, fontWeight: '700', color: INKT, flexShrink: 1 },
  balkSpoor: { height: 8, borderRadius: 4, backgroundColor: PALET.rand, overflow: 'hidden' },
  balkVulling: { height: 8, borderRadius: 4 },
  vink: { borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', flexShrink: 0 },
  kop: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 8, paddingRight: 10, borderRadius: 14 },
  kopTitel: { flex: 1, minWidth: 0, fontWeight: '700', fontSize: 15 },
  kopTeller: { minWidth: 34, height: 22, paddingHorizontal: 7, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  kopTellerTekst: { fontSize: 12, fontWeight: '800' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', paddingVertical: 2, paddingHorizontal: 7, borderRadius: 999, maxWidth: '100%' },
  labelTekst: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  bol: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  vak: { flex: 1, minWidth: 0, borderRadius: 14, borderWidth: 2, paddingVertical: 7, paddingHorizontal: 9, gap: 1 },
  vakRij: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  vakGetal: { fontSize: 20, fontWeight: '800' },
  vakTekst: { fontSize: 12, fontWeight: '600' },
});

export const MUTED_TEKST = MUTED;
