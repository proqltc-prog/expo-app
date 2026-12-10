// WEEK-359: één uitleg over de anonieme prijsgegevens, letterlijk dezelfde in het venster bij het eerste openen en in
// het blok Privacy van het profiel.
// WEEK-386: kort en algemeen: wat we bewaren, wat nooit, waarvoor (algemene doeleinden). Alle details staan in het
// privacybeleid (link onderaan). In het profiel ook dat deze gegevens blijven als je je account laat verwijderen.
import { PALET } from '@/lib/thema';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { PRIVACY_URL } from '@/lib/privacy';
import { useTaal } from '@/ui/taal';

const KLEUR = PALET.petrol;
const INKT = PALET.inkt;
const MUTED = PALET.grijs;

export function StatistiekUitleg({ metVerwijderen = false }: { metVerwijderen?: boolean }) {
  const { t } = useTaal();
  return (
    <View style={s.blok}>
      <Text style={s.kort}>{t('statistiek.kort')}</Text>
      <Text style={s.tekst}>{t('statistiek.doel')}</Text>
      {metVerwijderen && <Text style={s.tekst}>{t('statistiek.verwijderd')}</Text>}
      <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={6} style={s.linkVak}>
        <Text style={s.link}>{t('statistiek.privacy')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  blok: { gap: 8 },
  kort: { fontSize: 15, color: INKT, lineHeight: 22 },
  tekst: { fontSize: 14, color: MUTED, lineHeight: 20 },
  linkVak: { alignSelf: 'flex-start' },
  link: { color: KLEUR, fontWeight: '700', fontSize: 14, textDecorationLine: 'underline' },
});
