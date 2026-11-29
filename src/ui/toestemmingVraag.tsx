// WEEK-359: één vraag bij het eerste openen (na het welkomstscherm): mogen de kastickets anoniem meetellen voor
// prijsstatistieken? Twee even grote knoppen, niets vooraf gekozen. Zolang er geen antwoord is, wordt niets bewaard.
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { vraagToestemmingNu, type Toestemming } from '@/lib/prijsstatistiek';
import { laadToestemming, zetToestemming } from '@/opslag/prijsstatistiek';
import { laadWelkomGezien } from '@/opslag/welkom';
import { useTaal } from '@/ui/taal';

const KLEUR = '#0F6B66';
const INKT = '#17201A';
const MUTED = '#5E6B63';

export function ToestemmingVraag() {
  const { t } = useTaal();
  const pad = usePathname();
  const [tonen, setTonen] = useState(false);

  useEffect(() => {
    let actief = true;
    Promise.all([laadToestemming(), laadWelkomGezien()]).then(([toestemming, welkom]) => {
      if (actief) setTonen(vraagToestemmingNu(toestemming, pad, welkom));
    });
    return () => {
      actief = false;
    };
  }, [pad]);

  const kies = async (keuze: Toestemming) => {
    setTonen(false);
    await zetToestemming(keuze);
  };

  return (
    <Modal visible={tonen} transparent animationType="fade" onRequestClose={() => undefined}>
      <View style={s.achter}>
        <View style={s.kaart} accessibilityViewIsModal>
          <View style={s.icoon}>
            <Ionicons name="stats-chart-outline" size={24} color={KLEUR} />
          </View>
          <Text style={s.titel}>{t('statistiek.titel')}</Text>
          <ScrollView style={{ flexGrow: 0 }}>
            <Text style={s.tekst}>{t('statistiek.tekst')}</Text>
          </ScrollView>
          {/* Twee even grote knoppen: geen keuze wordt voorgetrokken. */}
          <View style={s.knoppen}>
            <Pressable style={s.knop} onPress={() => kies('nee')} accessibilityRole="button">
              <Text style={s.knopTekst}>{t('statistiek.nee')}</Text>
            </Pressable>
            <Pressable style={s.knop} onPress={() => kies('ja')} accessibilityRole="button">
              <Text style={s.knopTekst}>{t('statistiek.ja')}</Text>
            </Pressable>
          </View>
          <Text style={s.voet}>{t('statistiek.wijzigen')}</Text>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  achter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  kaart: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 12, maxWidth: 460, width: '100%', alignSelf: 'center', maxHeight: '90%' },
  icoon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#D5EDEA', alignItems: 'center', justifyContent: 'center' },
  titel: { fontSize: 19, fontWeight: '800', color: INKT },
  tekst: { fontSize: 15, color: INKT, lineHeight: 22 },
  knoppen: { flexDirection: 'row', gap: 10, marginTop: 4 },
  knop: { flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 1.5, borderColor: KLEUR, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  knopTekst: { color: KLEUR, fontWeight: '700', fontSize: 15, textAlign: 'center' },
  voet: { fontSize: 12, color: MUTED, textAlign: 'center' },
});
