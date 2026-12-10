// WEEK-352: de cijfers van een streepjescode intypen, als de camera niet lukt of de streepjes beschadigd zijn.
import { PALET } from '@/lib/thema';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { controleerCode, type CodeFout } from '@/lib/streepjescode';
import { useTaal } from '@/ui/taal';
import type { Sleutel } from '@/i18n';

const KLEUR = PALET.petrol;
const INKT = PALET.inkt;
const MUTED = PALET.grijs;
const ORANJE = PALET.oranjeTekst;

const FOUT_TEKST: Record<CodeFout, Sleutel> = {
  leeg: 'scan.codeLeeg',
  cijfers: 'scan.codeCijfers',
  lengte: 'scan.codeLengte',
  controle: 'scan.codeControle',
};

type Props = { zichtbaar: boolean; onCode: (code: string) => void; onSluit: () => void };

export function CodeIntypen({ zichtbaar, onCode, onSluit }: Props) {
  const { t } = useTaal();
  const [tekst, setTekst] = useState('');
  const [fout, setFout] = useState<string | null>(null);

  const sluit = () => {
    setTekst('');
    setFout(null);
    onSluit();
  };

  const zoek = () => {
    const c = controleerCode(tekst);
    if (!c.ok) {
      setFout(t(FOUT_TEKST[c.reden], { n: c.lengte }));
      return;
    }
    setTekst('');
    setFout(null);
    onCode(c.code);
  };

  return (
    <Modal visible={zichtbaar} transparent animationType="fade" onRequestClose={sluit}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.achter}>
        <Pressable style={StyleSheet.absoluteFill} onPress={sluit} accessibilityLabel={t('scan.annuleer')} />
        <View style={s.kaart} accessibilityViewIsModal>
          <View style={s.kop}>
            <Ionicons name="keypad-outline" size={22} color={KLEUR} />
            <Text style={s.titel}>{t('scan.intypenTitel')}</Text>
          </View>
          <Text style={s.uitleg}>{t('scan.intypenUitleg')}</Text>
          <TextInput
            value={tekst}
            onChangeText={(v) => {
              setTekst(v);
              if (fout) setFout(null);
            }}
            onSubmitEditing={zoek}
            keyboardType="number-pad"
            inputMode="numeric"
            autoFocus
            maxLength={20}
            placeholder="5410000123456"
            placeholderTextColor={PALET.grijsLicht}
            style={[s.veld, fout ? s.veldFout : null]}
            accessibilityLabel={t('scan.intypenTitel')}
            returnKeyType="search"
          />
          {fout ? <Text style={s.fout} accessibilityRole="alert">{fout}</Text> : null}
          <View style={s.knoppen}>
            <Pressable style={[s.knop, s.knopZacht]} onPress={sluit} accessibilityRole="button">
              <Text style={[s.knopTekst, { color: KLEUR }]}>{t('scan.annuleer')}</Text>
            </Pressable>
            <Pressable style={s.knop} onPress={zoek} accessibilityRole="button">
              <Text style={s.knopTekst}>{t('scan.intypenZoek')}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  achter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  kaart: { backgroundColor: '#fff', borderRadius: 18, padding: 18, gap: 10, maxWidth: 460, width: '100%', alignSelf: 'center' },
  kop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titel: { fontSize: 18, fontWeight: '700', color: INKT, flex: 1 },
  uitleg: { color: MUTED, fontSize: 14 },
  veld: { borderWidth: 1.5, borderColor: PALET.randDonker, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, fontSize: 20, letterSpacing: 1, color: INKT },
  veldFout: { borderColor: ORANJE },
  fout: { color: ORANJE, fontSize: 14, fontWeight: '600' },
  knoppen: { flexDirection: 'row', gap: 10, marginTop: 4 },
  knop: { flex: 1, backgroundColor: KLEUR, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  knopZacht: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: KLEUR },
  knopTekst: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
