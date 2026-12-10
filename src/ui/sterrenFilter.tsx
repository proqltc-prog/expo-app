// WEEK-377: sterrenfilter in Zelf kiezen. Een warm, goudkleurig paneel met vijf sterren.
// Standaard staat geen enkele ster aan (alle gerechten). Tik op ster n: gerechten met minstens n sterren; de sterren
// tot n veren één voor één op. Nog eens op dezelfde ster (of op het kruisje): filter uit.
import { PALET } from '@/lib/thema';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { gevuldTot, tikSter, type MinSterren } from '@/lib/sterrenFilter';

const GOUD = PALET.ster;
const GOUD_DONKER = PALET.sterTekst;
const ZACHT = PALET.sterZacht;
const RAND = PALET.sterRand;
const NATIEF = Platform.OS !== 'web';

type Props = {
  min: MinSterren;
  onWijzig: (min: MinSterren) => void;
  /** Hoeveel gerechten er nu in de lijst staan (enkel getoond als de filter aan staat). */
  aantal: number;
  /** Heeft de gebruiker al gerechten beoordeeld? Anders een korte uitleg. */
  heeftScores: boolean;
  t: (sleutel: string, waarden?: Record<string, string | number>) => string;
};

export function SterrenFilter({ min, onWijzig, aantal, heeftScores, t }: Props) {
  const schaal = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(1))).current;
  const [ingedrukt, setIngedrukt] = useState<number | undefined>(undefined);
  const gevuld = gevuldTot(min, ingedrukt);

  // Bij elke nieuwe keuze veren de gevulde sterren kort op, van links naar rechts.
  useEffect(() => {
    if (!min) return;
    Animated.stagger(
      45,
      schaal.slice(0, min).map((v) =>
        Animated.sequence([
          Animated.timing(v, { toValue: 1.35, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: NATIEF }),
          Animated.spring(v, { toValue: 1, friction: 4, tension: 160, useNativeDriver: NATIEF }),
        ]),
      ),
    ).start();
  }, [min]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = min ? t('kies.sterrenVanaf', { n: min }) : heeftScores ? t('kies.sterrenTik') : t('kies.sterrenNogGeen');

  return (
    <View style={[s.paneel, min > 0 && s.paneelAan]}>
      <View style={s.tekst}>
        <Text style={s.titel}>{t('kies.sterrenTitel')}</Text>
        <View style={s.statusRij}>
          <Text style={[s.status, min > 0 && s.statusAan]} numberOfLines={2} accessibilityLiveRegion="polite">
            {status}
          </Text>
          {min > 0 && (
            <View style={s.teller} accessibilityLabel={t('kies.sterrenAantal', { n: aantal })}>
              <Text style={s.tellerTekst}>{aantal}</Text>
            </View>
          )}
        </View>
      </View>
      <View style={s.sterren} accessibilityRole="radiogroup" accessibilityLabel={t('kies.sterrenTitel')}>
        {schaal.map((v, i) => {
          const n = i + 1;
          const aan = n <= gevuld;
          return (
            <Pressable
              key={n}
              onPress={() => onWijzig(tikSter(min, n))}
              onPressIn={() => setIngedrukt(n)}
              onPressOut={() => setIngedrukt(undefined)}
              hitSlop={{ top: 10, bottom: 10, left: 1, right: 1 }}
              style={s.ster}
              accessibilityRole="radio"
              accessibilityState={{ checked: min === n }}
              accessibilityLabel={min === n ? t('kies.sterrenUit') : t('kies.sterrenLabel', { n })}
            >
              <Animated.View style={{ transform: [{ scale: v }] }}>
                <Ionicons name={aan ? 'star' : 'star-outline'} size={27} color={aan ? GOUD : PALET.sterRand} />
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
      {min > 0 && (
        <Pressable style={s.wis} onPress={() => onWijzig(0)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('kies.sterrenUit')}>
          <Ionicons name="close" size={14} color={GOUD_DONKER} />
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  paneel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ZACHT,
    borderWidth: 1.5,
    borderColor: RAND,
    borderRadius: 16,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 10,
  },
  paneelAan: { borderColor: GOUD, backgroundColor: PALET.sterZacht },
  tekst: { flex: 1, minWidth: 0 },
  titel: { fontSize: 13, fontWeight: '800', color: GOUD_DONKER, letterSpacing: 0.2 },
  statusRij: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  status: { flexShrink: 1, fontSize: 12, color: PALET.sterTekst },
  statusAan: { color: GOUD_DONKER, fontWeight: '700' },
  teller: { minWidth: 22, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: GOUD, alignItems: 'center', justifyContent: 'center' },
  tellerTekst: { color: '#fff', fontSize: 12, fontWeight: '800' },
  sterren: { flexDirection: 'row', alignItems: 'center' },
  ster: { paddingHorizontal: 2, paddingVertical: 2 },
  wis: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: RAND, alignItems: 'center', justifyContent: 'center' },
});
