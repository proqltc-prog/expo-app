// WEEK-384: de uitleg achter (i) als venster in het midden van het scherm, net als de andere meldingen in de app.
// Bovenaan titel en één zin; daaronder per knop één regel: links het icoon zoals op het scherm (zelfde vorm en kleur),
// rechts een korte titel en één korte zin. Groepen staan in een zacht vlak, zodat je in één oogopslag ziet wat bij elkaar hoort.
// Sluiten: Begrepen, het kruisje, naast het venster tikken of de terugknop.
import { PALET } from '@/lib/thema';
import { ComponentProps, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KLEUREN } from '@/lib/voorraadBeeld';
import type { InfoBeeld, InfoRegelBeeld } from '@/lib/infoVensters';
import { SchuifMetMeer } from '@/ui/schuifMetMeer';

type IonNaam = ComponentProps<typeof Ionicons>['name'];
const NATIEF = Platform.OS !== 'web';
const INKT = PALET.inkt;
const MUTED = PALET.grijs;
const VLAK = PALET.mist;
const KOLOM = 68;

/** Het icoon van een regel, in de vorm zoals op het scherm. */
function RegelIcoon({ r, kleur }: { r: InfoRegelBeeld; kleur: string }) {
  const k = r.kleur ?? kleur;
  const icoon = (grootte: number, c: string) => (r.icoon ? <Ionicons name={r.icoon as IonNaam} size={grootte} color={c} /> : null);
  switch (r.vorm) {
    case 'rond':
      return (
        <View style={[s.rond, { borderColor: k }]}>
          {icoon(19, k)}
          {/* Zoals de knop Nieuw gerecht: een klein plusje rechtsboven. */}
          {r.plusje ? (
            <View style={[s.plusje, { backgroundColor: k }]}>
              <Ionicons name="add" size={11} color="#fff" />
            </View>
          ) : null}
        </View>
      );
    case 'knop':
      return <View style={[s.rond, { backgroundColor: k, borderColor: k }]}>{icoon(19, '#fff')}</View>;
    case 'vak':
      return <View style={[s.vak, { backgroundColor: `${k}1A` }]}>{icoon(21, k)}</View>;
    case 'tegel':
      return <View style={[s.vak, { backgroundColor: r.zacht ?? `${k}1A` }]}>{icoon(20, k)}</View>;
    case 'vink':
      return <View style={[s.vink, { borderColor: PALET.grijsLicht }]} />;
    case 'pil':
      return (
        <View style={[s.pil, { borderColor: k }]}>
          {icoon(14, k)}
          {r.pil ? (
            <Text style={[s.pilTekst, { color: k }]} numberOfLines={1}>
              {r.pil}
            </Text>
          ) : null}
        </View>
      );
    default:
      return icoon(25, k);
  }
}

export function InfoBlad({ beeld, kleur, open, onSluit, sluitLabel, klaarLabel, meerLabel }: {
  beeld: InfoBeeld;
  kleur: string;
  open: boolean;
  onSluit: () => void;
  sluitLabel: string;
  klaarLabel: string;
  meerLabel: string;
}) {
  const rand = useSafeAreaInsets();
  // Het venster blijft zichtbaar tot het vervaagd is; pas dan gaat de Modal dicht.
  const [zichtbaar, setZichtbaar] = useState(open);
  const stand = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (open) {
      setZichtbaar(true);
      Animated.timing(stand, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: NATIEF }).start();
    } else if (zichtbaar) {
      Animated.timing(stand, { toValue: 0, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: NATIEF }).start(() => setZichtbaar(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const schaal = stand.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });

  return (
    <Modal visible={zichtbaar} transparent animationType="none" onRequestClose={onSluit} statusBarTranslucent>
      <View style={[s.scherm, { paddingTop: 20 + rand.top, paddingBottom: 20 + rand.bottom }]}>
        <Animated.View style={[StyleSheet.absoluteFill, s.achtergrond, { opacity: stand }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onSluit} accessibilityLabel={sluitLabel} />
        </Animated.View>
        <Animated.View style={[s.blad, { opacity: stand, transform: [{ scale: schaal }] }]} accessibilityViewIsModal>
          <View style={s.kop}>
            <Text style={s.titel} accessibilityRole="header">
              {beeld.titel}
            </Text>
            <Pressable onPress={onSluit} hitSlop={12} accessibilityRole="button" accessibilityLabel={sluitLabel} style={s.kruis}>
              <Ionicons name="close" size={20} color={MUTED} />
            </Pressable>
          </View>
          {beeld.intro ? <Text style={s.intro}>{beeld.intro}</Text> : null}
          <SchuifMetMeer style={s.schuif} contentContainerStyle={s.inhoud} kleur={kleur} meerLabel={meerLabel}>
            {beeld.groepen.map((g, gi) => (
              <View key={gi} style={s.groepBlok}>
                {g.kop ? <Text style={s.groepKop}>{g.kop}</Text> : null}
                <View style={s.groep}>
                  {g.regels.map((r, ri) => (
                    <View key={r.id} style={[s.regel, ri > 0 && s.regelLijn]} accessible accessibilityLabel={`${r.titel}. ${r.tekst}`}>
                      <View style={s.kolom}>
                        <RegelIcoon r={r} kleur={kleur} />
                      </View>
                      <View style={s.tekstVak}>
                        <Text style={s.regelTitel}>{r.titel}</Text>
                        <Text style={s.regelTekst}>{r.tekst}</Text>
                      </View>
                    </View>
                  ))}
                </View>
                {g.noot ? <Text style={s.noot}>{g.noot}</Text> : null}
              </View>
            ))}
            {beeld.voet ? (
              <View style={[s.voet, { backgroundColor: `${kleur}12` }]}>
                <Text style={s.voetTekst}>{beeld.voet}</Text>
              </View>
            ) : null}
          </SchuifMetMeer>
          <Pressable style={({ pressed }) => [s.klaar, { backgroundColor: kleur }, pressed && { opacity: 0.85 }]} onPress={onSluit} accessibilityRole="button">
            <Text style={s.klaarTekst}>{klaarLabel}</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scherm: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  achtergrond: { backgroundColor: 'rgba(16,24,20,0.5)' },
  blad: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '100%',
    backgroundColor: '#fff',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 16,
  },
  kop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  titel: { flex: 1, minWidth: 0, fontSize: 21, fontWeight: '800', color: INKT },
  kruis: { width: 32, height: 32, borderRadius: 16, backgroundColor: VLAK, alignItems: 'center', justifyContent: 'center' },
  intro: { marginTop: 4, fontSize: 15, lineHeight: 21, color: MUTED },
  schuif: { flexShrink: 1, marginTop: 6 },
  inhoud: { paddingBottom: 6 },
  groepBlok: { marginTop: 12 },
  groepKop: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: MUTED, marginBottom: 6, marginLeft: 4 },
  groep: { backgroundColor: VLAK, borderRadius: 18, paddingHorizontal: 4 },
  regel: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingRight: 10 },
  regelLijn: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: PALET.rand },
  kolom: { width: KOLOM, alignItems: 'center', justifyContent: 'center' },
  tekstVak: { flex: 1, minWidth: 0, gap: 1 },
  regelTitel: { fontSize: 15, fontWeight: '700', color: INKT },
  regelTekst: { fontSize: 14, lineHeight: 19, color: MUTED },
  noot: { fontSize: 13, color: MUTED, marginTop: 6, marginLeft: 4 },
  voet: { marginTop: 14, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  voetTekst: { fontSize: 13.5, lineHeight: 19, color: INKT },
  klaar: { marginTop: 12, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  klaarTekst: { color: '#fff', fontWeight: '800', fontSize: 16 },
  rond: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  vak: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  plusje: { position: 'absolute', top: -3, right: -3, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' },
  vink: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, backgroundColor: '#fff' },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 28, maxWidth: KOLOM - 2, paddingHorizontal: 6, borderRadius: 999, borderWidth: 1.5, backgroundColor: '#fff' },
  pilTekst: { fontSize: 11.5, fontWeight: '800', flexShrink: 1 },
});
