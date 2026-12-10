// WEEK-356: een kasticket inlezen. Foto nemen of kiezen, Google Gemini leest het ticket (Supabase-functie kasticket),
// de gebruiker kijkt de lijst na en zet alles met één tik in In huis.
import { PALET } from '@/lib/thema';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hoeveelheidTekst, type Sleutel } from '@/i18n';
import { hoeveelheidVan, KASTICKETS_PER_DAG, ticketMistHoeveelheid, type TicketFout } from '@/lib/kasticket';
import { deelTicketIn, kiesGroep, type IngedeeldeRegel, type TicketGroep } from '@/lib/kasticketLijst';
import type { FrigoItem } from '@/lib/frigo';
import { leesKasticketUitFoto } from '@/opslag/kasticket';
import { kiesFoto, type FotoBron } from '@/opslag/receptFoto';
import { useTaal } from '@/ui/taal';

const KLEUR = PALET.petrol;
const ZACHT = PALET.petrolZacht;
const INKT = PALET.inkt;
const MUTED = PALET.grijs;
const ORANJE = PALET.oranjeTekst;

type Stand =
  | { soort: 'kies' }
  | { soort: 'bezig' }
  | { soort: 'fout'; fout: TicketFout | 'geenToestemming' }
  | { soort: 'nakijken'; regels: IngedeeldeRegel[]; dag: string; lijstOpen: boolean };

/** WEEK-373: wat al in huis ligt (om te zien wat op de dag van het ticket via de boodschappenlijst kwam). */
type Props = { zichtbaar: boolean; frigo: readonly FrigoItem[]; onSluit: () => void; onToevoegen: (regels: IngedeeldeRegel[], dag: string) => void };

export function KasticketVenster({ zichtbaar, frigo, onSluit, onToevoegen }: Props) {
  const { t, tn, taal } = useTaal();
  const [stand, setStand] = useState<Stand>({ soort: 'kies' });

  useEffect(() => {
    if (zichtbaar) setStand({ soort: 'kies' });
  }, [zichtbaar]);

  const lees = async (bron: FotoBron) => {
    const foto = await kiesFoto(bron).catch(() => undefined);
    if (foto === 'geen_toestemming') return setStand({ soort: 'fout', fout: 'geenToestemming' });
    if (!foto) return;
    setStand({ soort: 'bezig' });
    const uit = await leesKasticketUitFoto(foto, taal);
    if (!uit.ok) return setStand({ soort: 'fout', fout: uit.fout });
    const regels = deelTicketIn(uit.regels, frigo, uit.dag);
    // Zijn er ook extra's, dan staat "Al in huis" dicht; anders open.
    setStand({ soort: 'nakijken', regels, dag: uit.dag, lijstOpen: !regels.some((r) => r.groep === 'extra') });
  };

  const gekozen = stand.soort === 'nakijken' ? stand.regels.filter((r) => r.gekozen).length : 0;

  return (
    <Modal visible={zichtbaar} transparent animationType="fade" onRequestClose={onSluit}>
      <View style={s.achter}>
        <View style={s.kaart} accessibilityViewIsModal>
          <View style={s.kop}>
            <Ionicons name="receipt-outline" size={22} color={KLEUR} />
            <Text style={s.titel}>{t(stand.soort === 'nakijken' ? 'kasticket.nakijkTitel' : 'kasticket.titel')}</Text>
            <Pressable onPress={onSluit} accessibilityRole="button" accessibilityLabel={t('kasticket.annuleer')} hitSlop={10}>
              <Ionicons name="close" size={24} color={MUTED} />
            </Pressable>
          </View>

          {stand.soort === 'kies' && (
            <>
              <Text style={s.uitleg}>{t('kasticket.uitleg', { n: KASTICKETS_PER_DAG })}</Text>
              <View style={s.knoppen}>
                {/* Op de website opent "Foto nemen" op een gsm de camera, op een computer de bestandskeuze. */}
                <Pressable style={s.knop} onPress={() => lees('camera')} accessibilityRole="button">
                  <Ionicons name="camera-outline" size={20} color="#fff" />
                  <Text style={s.knopTekst}>{t('kasticket.camera')}</Text>
                </Pressable>
                <Pressable style={[s.knop, s.knopZacht]} onPress={() => lees('galerij')} accessibilityRole="button">
                  <Ionicons name="image-outline" size={20} color={KLEUR} />
                  <Text style={[s.knopTekst, { color: KLEUR }]}>{t('kasticket.galerij')}</Text>
                </Pressable>
              </View>
            </>
          )}

          {stand.soort === 'bezig' && (
            <View style={s.midden}>
              <ActivityIndicator size="large" color={KLEUR} />
              <Text style={s.uitleg}>{t('kasticket.bezig')}</Text>
            </View>
          )}

          {stand.soort === 'fout' && (
            <>
              <Text style={s.fout} accessibilityRole="alert">
                {t((stand.fout === 'geenToestemming' ? 'kasticket.geenToestemming' : `kasticket.fout.${stand.fout}`) as Sleutel, { n: KASTICKETS_PER_DAG })}
              </Text>
              {stand.fout !== 'limiet' && (
                <Pressable style={s.knop} onPress={() => setStand({ soort: 'kies' })} accessibilityRole="button">
                  <Text style={s.knopTekst}>{t('kasticket.opnieuw')}</Text>
                </Pressable>
              )}
            </>
          )}

          {stand.soort === 'nakijken' && (
            <>
              <Text style={s.uitleg}>{t('kasticket.nakijkUitleg')}</Text>
              <ScrollView style={s.lijst} contentContainerStyle={{ gap: 6 }}>
                {(() => {
                  const extra = stand.regels.filter((r) => r.groep === 'extra');
                  const lijst = stand.regels.filter((r) => r.groep === 'lijst');
                  // WEEK-373: twee groepen enkel als beide iets bevatten; anders één gewone lijst zoals vroeger.
                  const metGroepen = extra.length > 0 && lijst.length > 0;
                  const zet = (regels: IngedeeldeRegel[]) => setStand({ ...stand, regels });
                  const rij = (r: IngedeeldeRegel) => {
                    const h = hoeveelheidVan(r);
                    return (
                      <Pressable
                        key={r.id}
                        style={[s.rij, r.gekozen && s.rijAan]}
                        onPress={() => zet(stand.regels.map((x) => (x.id === r.id ? { ...x, gekozen: !x.gekozen } : x)))}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: r.gekozen }}
                        accessibilityLabel={r.naam}
                      >
                        <Ionicons name={r.gekozen ? 'checkbox' : 'square-outline'} size={22} color={r.gekozen ? KLEUR : MUTED} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={s.naam} numberOfLines={2}>{r.naam}</Text>
                          <Text style={s.tekst} numberOfLines={1}>
                            {r.tekst}
                            {r.code ? `  ·  ${t('kasticket.teltMee')}` : ''}
                          </Text>
                        </View>
                        {h.hoeveelheid !== undefined && <Text style={s.hoeveel}>{hoeveelheidTekst(taal, h.hoeveelheid, h.eenheid)}</Text>}
                        {/* WEEK-357: telt mee voor gerechten, maar het ticket vermeldt geen aantal of gewicht. */}
                        {ticketMistHoeveelheid(r) && <Text style={s.ontbreekt}>{t('frigo.hoeveelheidOntbreekt')}</Text>}
                      </Pressable>
                    );
                  };
                  const kop = (groep: TicketGroep, regels: IngedeeldeRegel[], open: boolean, wissel?: () => void) => {
                    const allesAan = regels.every((r) => r.gekozen);
                    return (
                      <View style={s.groepKop}>
                        <Pressable style={s.groepTitel} onPress={wissel} disabled={!wissel} accessibilityRole="button" accessibilityState={{ expanded: open }}>
                          <Text style={s.groepNaam}>{t(groep === 'extra' ? 'kasticket.groepExtra' : 'kasticket.groepLijst')}</Text>
                          <Text style={s.groepTeller}>{regels.length}</Text>
                          {wissel && <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={MUTED} />}
                        </Pressable>
                        <Pressable onPress={() => zet(kiesGroep(stand.regels, groep, !allesAan))} accessibilityRole="button" hitSlop={8}>
                          <Text style={s.alles}>{t(allesAan ? 'kasticket.allesUit' : 'kasticket.allesKiezen')}</Text>
                        </Pressable>
                      </View>
                    );
                  };
                  if (!metGroepen) {
                    const groep: TicketGroep = lijst.length ? 'lijst' : 'extra';
                    return (
                      <>
                        {lijst.length > 0 && <Text style={s.lijstUitleg}>{t('kasticket.lijstUitleg')}</Text>}
                        {kop(groep, stand.regels, true)}
                        {stand.regels.map(rij)}
                      </>
                    );
                  }
                  return (
                    <>
                      {kop('extra', extra, true)}
                      {extra.map(rij)}
                      {kop('lijst', lijst, stand.lijstOpen, () => setStand({ ...stand, lijstOpen: !stand.lijstOpen }))}
                      {stand.lijstOpen && <Text style={s.lijstUitleg}>{t('kasticket.lijstUitleg')}</Text>}
                      {stand.lijstOpen && lijst.map(rij)}
                    </>
                  );
                })()}
              </ScrollView>
              <Pressable
                style={[s.knop, !gekozen && s.knopUit]}
                disabled={!gekozen}
                onPress={() => onToevoegen(stand.regels, stand.dag)}
                accessibilityRole="button"
                accessibilityState={{ disabled: !gekozen }}
              >
                <Ionicons name="add" size={22} color="#fff" />
                <Text style={s.knopTekst}>{tn('kasticket.toevoegen', gekozen)}</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  achter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 16 },
  kaart: { backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 12, maxWidth: 520, width: '100%', alignSelf: 'center', maxHeight: '92%' },
  kop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titel: { flex: 1, fontSize: 18, fontWeight: '800', color: INKT },
  uitleg: { color: MUTED, fontSize: 14 },
  fout: { color: ORANJE, fontSize: 15, fontWeight: '600' },
  midden: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  knoppen: { gap: 10 },
  knop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: KLEUR, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16 },
  knopZacht: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: KLEUR },
  knopUit: { opacity: 0.45 },
  knopTekst: { color: '#fff', fontWeight: '700', fontSize: 16, flexShrink: 1, textAlign: 'center' },
  lijst: { flexGrow: 0, flexShrink: 1 },
  rij: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: PALET.rand, borderRadius: 12, padding: 10, backgroundColor: '#fff' },
  rijAan: { borderColor: KLEUR, backgroundColor: ZACHT },
  naam: { fontSize: 15, fontWeight: '700', color: INKT },
  tekst: { fontSize: 12, color: MUTED, marginTop: 2 },
  hoeveel: { fontSize: 14, color: MUTED, flexShrink: 0 },
  groepKop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  groepTitel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  groepNaam: { fontSize: 15, fontWeight: '800', color: INKT, flexShrink: 1 },
  groepTeller: { fontSize: 13, fontWeight: '700', color: MUTED },
  alles: { fontSize: 13, fontWeight: '700', color: KLEUR },
  lijstUitleg: { fontSize: 12, color: MUTED },
  ontbreekt: { fontSize: 12, fontWeight: '700', color: ORANJE, flexShrink: 0, maxWidth: 110, textAlign: 'right' },
});
