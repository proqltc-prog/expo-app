// WEEK-353: één zoekveld in In huis met aanvulling: gekende ingrediënten (tellen mee voor de gerechten), wat het gezin
// eerder toevoegde, en "toevoegen als nieuw product". Een ingrediënt kies je met een hoeveelheid in zijn vaste eenheid.
import { PALET } from '@/lib/thema';
import { useDeferredValue, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { eenheidVan } from '@/data/ingredienten';
import { eenheidNaam } from '@/i18n';
import { leesHoeveelheid } from '@/lib/frigo';
import type { CatalogusItem } from '@/lib/frigoSheets';
import { inHuisVoorstellen, voorstelBijEnter, type InHuisVoorstel } from '@/lib/inHuisZoeken';
import type { LosVoorstel } from '@/lib/losVoorstellen';
import { TwijfelMelding } from '@/ui/twijfelMelding';
import { useTaal } from '@/ui/taal';
import { LEEG_VELD, PLACEHOLDER_KLEUR, VELD } from '@/ui/invoerStijl';

const INKT = PALET.inkt;
const MUTED = PALET.grijs;

type Props = {
  accent: string;
  accentZacht: string;
  eerder: readonly LosVoorstel[];
  /** Staat dit ingrediënt al in huis? Dan een vinkje; de hoeveelheid pas je aan met het potloodje bij het product. */
  ingredientInHuis: (code: string) => boolean;
  /** Staat dit eerdere product al in huis? */
  productInHuis: (naam: string) => boolean;
  onIngredient: (item: CatalogusItem, hoeveelheid: number | undefined) => void;
  /** Een eerder product of een nieuwe naam: de pagina opent de popup om het in te vullen. */
  onProduct: (naam: string, voorstel?: LosVoorstel) => void;
  /** WEEK-365: de zoekterm, zodat de pagina ook de producten in huis filtert. */
  onZoek?: (zoek: string) => void;
  /** WEEK-365: wat al in huis ligt (✓) wijzigen of verwijderen, vanuit de voorstellen. */
  onWijzigInHuis?: (v: { code: string } | { naam: string }) => void;
  onVerwijderInHuis?: (v: { code: string } | { naam: string }) => void;
  autoFocus?: boolean;
};

export function InHuisInvoer({ accent, accentZacht, eerder, ingredientInHuis, productInHuis, onIngredient, onProduct, onZoek, onWijzigInHuis, onVerwijderInHuis, autoFocus }: Props) {
  const { t, taal } = useTaal();
  const [zoek, setZoek] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [hoeveelheid, setHoeveelheid] = useState('');
  // WEEK-365: het veld volgt elke toets meteen; de voorstellen mogen een fractie later volgen (vlot typen op een smartphone).
  const uitgesteld = useDeferredValue(zoek);
  const voorstellen = useMemo(() => inHuisVoorstellen(uitgesteld, taal, eerder), [uitgesteld, taal, eerder]);

  const leeg = () => {
    setZoek('');
    onZoek?.('');
    setOpen(null);
    setHoeveelheid('');
  };

  const kies = (v: InHuisVoorstel | undefined) => {
    if (!v) return;
    if (v.soort === 'ingredient') {
      if (open === v.item.code) {
        onIngredient(v.item, leesHoeveelheid(hoeveelheid));
        leeg();
      } else {
        setOpen(v.item.code);
        setHoeveelheid('');
      }
      return;
    }
    onProduct(v.soort === 'eerder' ? v.voorstel.naam : v.naam, v.soort === 'eerder' ? v.voorstel : undefined);
    leeg();
  };

  return (
    <View style={s.blok}>
      <View style={s.invoer}>
        <TextInput
          style={[s.veld, s.veldFlex, !zoek && LEEG_VELD]}
          placeholderTextColor={PLACEHOLDER_KLEUR}
          placeholder={t('frigo.zoekOfVoegToe')}
          value={zoek}
          onChangeText={(v) => {
            setZoek(v);
            setOpen(null);
            onZoek?.(v);
          }}
          onSubmitEditing={() => kies(voorstelBijEnter(inHuisVoorstellen(zoek, taal, eerder), zoek, taal))}
          returnKeyType="done"
          autoFocus={autoFocus}
          accessibilityLabel={t('frigo.zoekOfVoegToe')}
        />
      </View>
      {voorstellen.length > 0 && (
        <ScrollView style={s.lijst} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {voorstellen.map((v) => {
            if (v.soort === 'ingredient') {
              const isOpen = open === v.item.code;
              const inHuis = ingredientInHuis(v.item.code);
              const eenheid = eenheidNaam(taal, eenheidVan(v.item.code));
              return (
                <View key={`i:${v.item.code}`} style={[s.rij, isOpen && { borderColor: accent, backgroundColor: accentZacht }]}>
                  <View style={s.rijKop}>
                    <Pressable style={s.rijKop1} onPress={() => (inHuis ? onWijzigInHuis?.({ code: v.item.code }) : kies(v))} accessibilityRole="button" accessibilityLabel={inHuis ? t('frigo.bewerkNaam', { naam: v.item.naam }) : `${v.item.naam}, ${eenheid}`} accessibilityState={{ expanded: isOpen }}>
                      <Ionicons name="restaurant-outline" size={16} color={accent} />
                      <Text style={[s.naam, inHuis && { color: accent }]} numberOfLines={2}>{`${inHuis ? '✓ ' : ''}${v.item.naam}`}</Text>
                      {!inHuis && !isOpen && <Text style={s.detail}>{eenheid}</Text>}
                    </Pressable>
                    {/* WEEK-370: een geopend resultaat sluit je met het kruisje. */}
                    {isOpen && (
                      <Pressable style={s.knop} onPress={() => setOpen(null)} accessibilityRole="button" accessibilityLabel={t('pagina.sluiten')} hitSlop={10}>
                        <Ionicons name="close" size={22} color={MUTED} />
                      </Pressable>
                    )}
                    {inHuis && <InHuisKnoppen naam={v.item.naam} kleur={accent} onWijzig={() => onWijzigInHuis?.({ code: v.item.code })} onVerwijder={() => onVerwijderInHuis?.({ code: v.item.code })} />}
                  </View>
                  {isOpen && (
                    <View style={s.hoeveelheidRij}>
                      <TextInput
                        style={[s.veld, s.getal, !hoeveelheid && LEEG_VELD]}
                        placeholderTextColor={PLACEHOLDER_KLEUR}
                        placeholder={t('frigo.hoeveelheid')}
                        value={hoeveelheid}
                        onChangeText={setHoeveelheid}
                        onSubmitEditing={() => kies(v)}
                        keyboardType="decimal-pad"
                        autoFocus
                        accessibilityLabel={t('frigo.hoeveelheid')}
                      />
                      <Text style={s.detail}>{eenheid}</Text>
                      <Pressable style={[s.toevoegKnop, { backgroundColor: accent }]} onPress={() => kies(v)} accessibilityRole="button" accessibilityLabel={t('frigo.toevoegenNaam', { naam: v.item.naam })}>
                        <Ionicons name="add" size={18} color="#fff" />
                        <Text style={s.toevoegTekst}>{t('frigo.toevoegKnop')}</Text>
                      </Pressable>
                    </View>
                  )}
                  {isOpen && <TwijfelMelding hoeveelheid={leesHoeveelheid(hoeveelheid)} eenheid={eenheidVan(v.item.code)} />}
                </View>
              );
            }
            if (v.soort === 'eerder') {
              const inHuis = productInHuis(v.voorstel.naam);
              const detail = [v.voorstel.hoeveelheid !== undefined ? String(v.voorstel.hoeveelheid) : '', v.voorstel.eenheid ?? ''].filter(Boolean).join(' ');
              return (
                <View key={`e:${v.voorstel.naam}`} style={[s.rij, s.rijKop]}>
                  <Pressable style={s.rijKop1} onPress={() => (inHuis ? onWijzigInHuis?.({ naam: v.voorstel.naam }) : kies(v))} accessibilityRole="button" accessibilityLabel={inHuis ? t('frigo.bewerkNaam', { naam: v.voorstel.naam }) : v.voorstel.naam}>
                    <Ionicons name="time-outline" size={16} color={MUTED} />
                    <Text style={[s.naam, inHuis && { color: accent }]} numberOfLines={2}>{`${inHuis ? '✓ ' : ''}${v.voorstel.naam}`}</Text>
                    {!!detail && !inHuis && <Text style={s.detail}>{detail}</Text>}
                  </Pressable>
                  {inHuis && <InHuisKnoppen naam={v.voorstel.naam} kleur={accent} onWijzig={() => onWijzigInHuis?.({ naam: v.voorstel.naam })} onVerwijder={() => onVerwijderInHuis?.({ naam: v.voorstel.naam })} />}
                </View>
              );
            }
            return (
              <Pressable key="nieuw" style={[s.rij, s.rijKop, { borderColor: accent, backgroundColor: accentZacht }]} onPress={() => kies(v)} accessibilityRole="button">
                <Text style={[s.naam, { color: accent }]} numberOfLines={2}>{t('los.nieuw', { naam: v.naam })}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

/** WEEK-365: wat al in huis ligt, wijzig of verwijder je meteen vanuit het zoeken. */
function InHuisKnoppen({ naam, kleur, onWijzig, onVerwijder }: { naam: string; kleur: string; onWijzig: () => void; onVerwijder: () => void }) {
  const { t } = useTaal();
  return (
    <View style={s.knoppen}>
      <Pressable style={s.knop} onPress={onWijzig} accessibilityRole="button" accessibilityLabel={t('frigo.bewerkNaam', { naam })} hitSlop={10}>
        <Ionicons name="create-outline" size={20} color={kleur} />
      </Pressable>
      <Pressable style={s.knop} onPress={onVerwijder} accessibilityRole="button" accessibilityLabel={t('frigo.verwijder', { naam })} hitSlop={10}>
        <Ionicons name="trash-outline" size={20} color={PALET.fout} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  blok: { gap: 8, marginTop: 6 },
  invoer: { flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'center' },
  veld: { ...VELD, minWidth: 0 },
  veldFlex: { flex: 1 },
  getal: { flex: 1, minWidth: 110, maxWidth: 170 },
  lijst: { maxHeight: 300, borderRadius: 10 },
  rij: { borderWidth: 1, borderColor: PALET.rand, borderRadius: 10, backgroundColor: '#fff', marginBottom: 6, padding: 10, gap: 8 },
  rijKop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rijKop1: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  knoppen: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  knop: { width: 36, height: 24, alignItems: 'center', justifyContent: 'center' },
  naam: { flex: 1, minWidth: 0, fontSize: 15, color: INKT, fontWeight: '600' },
  detail: { fontSize: 13, color: MUTED },
  hoeveelheidRij: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toevoegKnop: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingHorizontal: 14, borderRadius: 22, marginLeft: 'auto', flexShrink: 0 },
  toevoegTekst: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
