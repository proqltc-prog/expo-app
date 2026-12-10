// WEEK-368: een korte melding onder een hoeveelheid die niet logisch lijkt (bv. 400 stuks lasagnebladen).
import { PALET } from '@/lib/thema';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { eenheidNaam, hoeveelheidTekst } from '@/i18n';
import { twijfelHoeveelheid } from '@/lib/hoeveelheidControle';
import { useTaal } from '@/ui/taal';

const KLEUR = PALET.oranjeTekst;

/** Toont niets als de hoeveelheid logisch lijkt. Met onPress kan de gebruiker tikken om ze te wijzigen. */
export function TwijfelMelding({ hoeveelheid, eenheid, onPress }: { hoeveelheid: number | undefined; eenheid: string | undefined; onPress?: () => void }) {
  const { t, taal } = useTaal();
  const twijfel = twijfelHoeveelheid(hoeveelheid, eenheid);
  if (!twijfel || hoeveelheid === undefined) return null;
  // "400 stuks" in een zin, niet "400 ×" zoals in de lijst.
  const huidig = eenheid === 'stuk' ? `${hoeveelheidTekst(taal, hoeveelheid, 'stuk').replace(/\s*×$/u, '')} ${eenheidNaam(taal, 'stuk')}` : hoeveelheidTekst(taal, hoeveelheid, eenheid);
  const tekst =
    twijfel.soort === 'veelStuks'
      ? t('frigo.twijfelStuks', { tekst: huidig })
      : t('frigo.twijfelKilo', { tekst: huidig, voorstel: hoeveelheidTekst(taal, hoeveelheid, twijfel.voorstel) });
  return (
    <Pressable style={s.rij} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'} hitSlop={6}>
      <Ionicons name="help-circle" size={14} color={KLEUR} />
      <Text style={s.tekst}>{tekst}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  rij: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  tekst: { flex: 1, color: KLEUR, fontSize: 12, fontWeight: '600' },
});
