import { PALET } from '@/lib/thema';
import { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Sheet, sheetThema, SHEET_ICOON, toonSchakelaarIcoon } from '@/lib/frigoSheets';

type IoniconNaam = ComponentProps<typeof Ionicons>['name'];
const MUTED = PALET.grijs;
const INKT = PALET.inkt;

/**
 * De schakelaar Recepten | Losse producten, zoals op de frigo (WEEK-182). Gebruikt op frigo én lijst,
 * zodat beide schermen er hetzelfde uitzien.
 */
export function SheetSchakelaar({
  sheet,
  onKies,
  labels,
  aantallen,
  tellerKleur,
}: {
  sheet: Sheet;
  onKies: (s: Sheet) => void;
  labels: Record<Sheet, string>;
  aantallen: Record<Sheet, number>;
  /** WEEK-378: één kleurtaal: op de boodschappenlijst zijn de tellers van het actieve tabblad oranje (nog kopen). */
  tellerKleur?: string;
}) {
  // WEEK-239: op een smal scherm valt het icoon weg, zodat "Voor het menu" en "Andere producten" op hoogstens twee regels passen.
  const smal = toonSchakelaarIcoon(useWindowDimensions().width) === false;
  return (
    <View style={s.schakelaar} accessibilityRole="tablist">
      {(['planner', 'los'] as const).map((k) => {
        const aan = sheet === k;
        const kleur = sheetThema(k);
        return (
          <Pressable key={k} style={[s.keuze, smal && s.keuzeSmal, aan && s.keuzeAan]} onPress={() => onKies(k)} accessibilityRole="tab" accessibilityState={{ selected: aan }}>
            {!smal && (
              <View style={[s.ico, aan && { backgroundColor: kleur.accentZacht }]}>
                <Ionicons name={SHEET_ICOON[k] as IoniconNaam} size={18} color={aan ? kleur.accent : MUTED} />
              </View>
            )}
            <Text style={[s.keuzeTekst, aan && s.keuzeTekstAan]} numberOfLines={2}>
              {labels[k]}
            </Text>
            <View style={[s.tellerBlok, aan && { backgroundColor: tellerKleur ?? kleur.accent, borderColor: tellerKleur ?? kleur.accent }]}>
              <Text style={[s.tellerTekst, aan && { color: '#fff' }]}>{aantallen[k]}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  // WEEK-286: compacter, zodat de producten meer plaats krijgen.
  schakelaar: { flexDirection: 'row', backgroundColor: PALET.mist, borderRadius: 16, padding: 4, marginTop: 8 },
  keuze: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12 },
  keuzeSmal: { gap: 6, paddingHorizontal: 6 },
  keuzeAan: { backgroundColor: '#fff', shadowColor: INKT, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  ico: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  keuzeTekst: { color: MUTED, fontWeight: '700', fontSize: 14, flexShrink: 1 },
  keuzeTekstAan: { color: INKT },
  tellerBlok: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, borderWidth: 1, borderColor: PALET.rand, alignItems: 'center', justifyContent: 'center' },
  tellerTekst: { fontSize: 12, fontWeight: '700', color: MUTED },
});
