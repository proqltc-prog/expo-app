import { ComponentProps, useLayoutEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from 'expo-router';
import { alineas } from '@/lib/opmaak';
import { UITLEG_ICONEN, uitlegDelen, type UitlegIcoon } from '@/lib/uitlegIconen';
import type { UitlegPagina } from '@/lib/uitlegHandje';
import { InfoKnop, useUitlegHandje } from '@/ui/uitlegHandje';
import { SchuifMetMeer } from '@/ui/schuifMetMeer';
import { useTaal } from '@/ui/taal';

/**
 * Uitleg over een pagina (WEEK-177): een infoknop rechtsboven in de koptekst, die een popup opent die je kunt wegklikken.
 * Geen blok op de pagina zelf, zodat de inhoud de volle ruimte krijgt.
 * De teksten komen van het aanroepende scherm, dus al in de gekozen taal. Alinea's scheiden met een lege regel;
 * **vette delen** (bv. tabbladnamen) staan tussen dubbele sterretjes (WEEK-209).
 * WEEK-384: [[naam]] in de tekst toont het icoon zoals in de app (src/lib/uitlegIconen.ts); bij het eerste bezoek
 * wijst een handje naar de infoknop tot je erop tikt of de pagina verlaat.
 */
export function usePaginaInfo({
  pagina,
  tekst,
  kleur,
  infoLabel,
  sluitLabel,
  rond = false,
}: {
  /** WEEK-384: de pagina, om het handje maar één keer te tonen. */
  pagina: UitlegPagina;
  tekst: string;
  kleur: string;
  infoLabel: string;
  sluitLabel: string;
  /** WEEK-289: de infoknop in een wit rondje, voor een kop die over een foto ligt. */
  rond?: boolean;
}) {
  const navigation = useNavigation();
  const { t } = useTaal();
  const [open, setOpen] = useState(false);
  const { hand, opInfo } = useUitlegHandje(pagina);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <InfoKnop
          kleur={kleur}
          label={infoLabel}
          hand={hand}
          stijl={rond ? s.knopRond : s.knop}
          opFoto={rond}
          onPress={() => {
            opInfo();
            setOpen(true);
          }}
        />
      ),
    });
  }, [navigation, kleur, infoLabel, rond, hand, opInfo]);

  const alinea = alineas(tekst);
  const popup = (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <Pressable style={s.achtergrond} onPress={() => setOpen(false)} accessibilityLabel={sluitLabel}>
        {/* Tikken binnen het venster sluit niet; enkel de achtergrond en de knop sluiten. */}
        <Pressable style={s.venster} onPress={() => undefined}>
          {/* WEEK-339: lange uitleg (zeker met grote letters): een pijltje en een overgang tonen dat er nog tekst volgt. */}
          <SchuifMetMeer style={s.scroll} contentContainerStyle={s.inhoud} kleur={kleur} meerLabel={t('pagina.meer')}>
            {alinea.map((a, i) => (
              <UitlegAlinea key={i} alinea={a} kleur={kleur} />
            ))}
          </SchuifMetMeer>
          <Pressable style={[s.knopSluit, { backgroundColor: kleur }]} onPress={() => setOpen(false)} accessibilityRole="button">
            <Text style={s.knopSluitTekst}>{sluitLabel}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );

  return { popup };
}

/** Eén alinea van de uitleg: gewone en vette tekst, met de iconen van de app ertussen (WEEK-384). */
export function UitlegAlinea({ alinea, kleur }: { alinea: string; kleur: string }) {
  return (
    <Text style={s.tekst}>
      {uitlegDelen(alinea).map((d, n) =>
        'icoon' in d ? (
          <Ionicons
            key={n}
            name={UITLEG_ICONEN[d.icoon].naam as ComponentProps<typeof Ionicons>['name']}
            size={18}
            color={(UITLEG_ICONEN[d.icoon] as UitlegIcoon).kleur ?? kleur}
          />
        ) : (
          <Text key={n} style={d.vet ? s.vet : undefined}>
            {d.tekst}
          </Text>
        ),
      )}
    </Text>
  );
}

const s = StyleSheet.create({
  knop: { paddingHorizontal: 14 },
  knopRond: { marginRight: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  achtergrond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  venster: { width: '100%', maxWidth: 480, maxHeight: '80%', backgroundColor: '#fff', borderRadius: 16, padding: 18, gap: 14 },
  scroll: { flexShrink: 1 },
  inhoud: { gap: 12, paddingBottom: 8 },
  tekst: { color: '#1F2A24', fontSize: 15, lineHeight: 22 },
  vet: { fontWeight: '700' },
  knopSluit: { alignSelf: 'stretch', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  knopSluitTekst: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
