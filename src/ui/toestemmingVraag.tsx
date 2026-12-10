// WEEK-359: één vraag bij het eerste openen (na het welkomstscherm): mogen de kastickets anoniem meetellen voor
// prijsstatistieken? Opgebouwd zoals het toestemmingsscherm van Google: logo en naam, een korte uitleg, "Meer weten",
// en twee even grote knoppen; niets vooraf gekozen. Zolang er geen antwoord is, wordt niets bewaard.
import { PALET } from '@/lib/thema';
import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePathname } from 'expo-router';
import { vraagToestemmingNu, type Toestemming } from '@/lib/prijsstatistiek';
import { laadToestemming, zetToestemming } from '@/opslag/prijsstatistiek';
import { laadWelkomGezien } from '@/opslag/welkom';
import { StatistiekUitleg } from '@/ui/statistiekUitleg';
import { useTaal } from '@/ui/taal';

const KLEUR = PALET.petrol;
const INKT = PALET.inkt;
const MUTED = PALET.grijs;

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
          <ScrollView contentContainerStyle={s.inhoud} style={{ flexGrow: 0 }}>
            <View style={s.merk}>
              <Image source={require('../../assets/icon.png')} style={s.logo} accessibilityIgnoresInvertColors />
              <Text style={s.merkNaam}>Famenu</Text>
            </View>
            <Text style={s.titel}>{t('statistiek.titel')}</Text>
            <StatistiekUitleg />
          </ScrollView>
          {/* Twee even grote knoppen onder elkaar, zoals bij Google: geen keuze wordt voorgetrokken. */}
          <View style={s.knoppen}>
            <Pressable style={s.knop} onPress={() => kies('ja')} accessibilityRole="button">
              <Text style={s.knopTekst}>{t('statistiek.ja')}</Text>
            </Pressable>
            <Pressable style={s.knop} onPress={() => kies('nee')} accessibilityRole="button">
              <Text style={s.knopTekst}>{t('statistiek.nee')}</Text>
            </Pressable>
          </View>
          <Text style={s.voet}>{t('statistiek.wijzigen')}</Text>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  achter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 16 },
  kaart: { backgroundColor: '#fff', borderRadius: 20, paddingTop: 20, paddingBottom: 14, paddingHorizontal: 20, maxWidth: 460, width: '100%', alignSelf: 'center', maxHeight: '92%', gap: 12 },
  inhoud: { gap: 12 },
  merk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 36, height: 36, borderRadius: 9 },
  merkNaam: { fontSize: 16, fontWeight: '800', color: INKT },
  titel: { fontSize: 20, fontWeight: '800', color: INKT, lineHeight: 26 },
  knoppen: { gap: 10 },
  knop: { minHeight: 48, borderRadius: 24, borderWidth: 1.5, borderColor: KLEUR, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  knopTekst: { color: KLEUR, fontWeight: '700', fontSize: 15, textAlign: 'center' },
  voet: { fontSize: 12, color: MUTED, textAlign: 'center' },
});
