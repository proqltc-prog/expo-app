// WEEK-359: één uitleg over de anonieme prijsstatistieken, letterlijk dezelfde in het venster bij het eerste openen en in
// het profiel. Kort bovenaan; "Meer weten" toont wat we bewaren, wat nooit, voor wie en hoe lang (zoals Googles toestemmingsscherm).
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PRIVACY_URL } from '@/lib/privacy';
import type { Sleutel } from '@/i18n';
import { useTaal } from '@/ui/taal';

const KLEUR = '#0F6B66';
const INKT = '#17201A';
const MUTED = '#5E6B63';

const BEWAARD: Sleutel[] = ['statistiek.bewaard.winkel', 'statistiek.bewaard.dag', 'statistiek.bewaard.postcode', 'statistiek.bewaard.producten'];
const NOOIT: Sleutel[] = ['statistiek.nooit.jij', 'statistiek.nooit.ticket', 'statistiek.nooit.betalen', 'statistiek.nooit.foto'];

export function StatistiekUitleg({ standaardOpen = false }: { standaardOpen?: boolean }) {
  const { t } = useTaal();
  const [open, setOpen] = useState(standaardOpen);
  return (
    <View style={s.blok}>
      <Text style={s.kort}>{t('statistiek.kort')}</Text>
      <Pressable style={s.meer} onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={6}>
        <Text style={s.meerTekst}>{t('statistiek.meer')}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={KLEUR} />
      </Pressable>
      {open && (
        <View style={s.details}>
          <Text style={s.kop}>{t('statistiek.bewaardKop')}</Text>
          {BEWAARD.map((k) => (
            <View key={k} style={s.regel}>
              <Ionicons name="checkmark-circle" size={16} color={KLEUR} />
              <Text style={s.tekst}>{t(k)}</Text>
            </View>
          ))}
          <Text style={s.kop}>{t('statistiek.nooitKop')}</Text>
          {NOOIT.map((k) => (
            <View key={k} style={s.regel}>
              <Ionicons name="close-circle" size={16} color="#B54708" />
              <Text style={s.tekst}>{t(k)}</Text>
            </View>
          ))}
          <Text style={s.kop}>{t('statistiek.waaromKop')}</Text>
          <Text style={s.tekst}>{t('statistiek.waarom')}</Text>
          <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={6}>
            <Text style={s.link}>{t('statistiek.privacy')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  blok: { gap: 8 },
  kort: { fontSize: 15, color: INKT, lineHeight: 22 },
  meer: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  meerTekst: { color: KLEUR, fontWeight: '700', fontSize: 14 },
  details: { gap: 6, paddingTop: 2 },
  kop: { fontSize: 13, fontWeight: '800', color: INKT, marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.3 },
  regel: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  tekst: { flex: 1, fontSize: 14, color: MUTED, lineHeight: 20 },
  link: { color: KLEUR, fontWeight: '700', fontSize: 14, textDecorationLine: 'underline', marginTop: 6 },
});
