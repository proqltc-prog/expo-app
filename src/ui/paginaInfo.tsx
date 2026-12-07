import { useLayoutEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useNavigation } from 'expo-router';
import { infoBeeld, type InfoVensterNaam } from '@/lib/infoVensters';
import { InfoBlad } from '@/ui/infoBlad';
import { InfoKnop, useUitlegHandje } from '@/ui/uitlegHandje';
import { ROND_ICOON, ROND_KNOP } from '@/ui/terugKnop';
import { useTaal } from '@/ui/taal';
import { kopRandRechts } from '@/lib/kopRand';
import { schuifbalkBreedte } from '@/ui/schuifbalk';

/**
 * Uitleg over een pagina (WEEK-177): een infoknop rechtsboven in de koptekst.
 * WEEK-384: de uitleg is een venster in het midden met per knop één korte regel en het icoon zoals op het scherm
 * (inhoud in src/lib/infoVensters.ts); bij het eerste bezoek wijst een handje naar de infoknop tot je erop tikt
 * of de pagina verlaat.
 */
export function usePaginaInfo({
  pagina,
  kleur,
  infoLabel,
  sluitLabel,
  rond = false,
}: {
  /** De pagina: bepaalt de inhoud van de uitleg en onthoudt dat het handje getoond werd. */
  pagina: InfoVensterNaam;
  kleur: string;
  infoLabel: string;
  sluitLabel: string;
  /** WEEK-289: de infoknop in een wit rondje, voor een kop die over een foto ligt. */
  rond?: boolean;
}) {
  const navigation = useNavigation();
  const { t, taal } = useTaal();
  const [open, setOpen] = useState(false);
  const { hand, opInfo } = useUitlegHandje(pagina);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <InfoKnop
          kleur={kleur}
          label={infoLabel}
          hand={hand}
          stijl={rond ? [s.knopRond, { marginRight: kopRandRechts(schuifbalkBreedte()) }] : s.knop}
          opFoto={rond}
          grootte={rond ? ROND_ICOON : undefined}
          onPress={() => {
            opInfo();
            setOpen(true);
          }}
        />
      ),
    });
  }, [navigation, kleur, infoLabel, rond, hand, opInfo]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const beeld = useMemo(() => infoBeeld(pagina, (k) => t(k as never)), [pagina, taal]);
  const popup = (
    <InfoBlad
      beeld={beeld}
      kleur={kleur}
      open={open}
      onSluit={() => setOpen(false)}
      sluitLabel={sluitLabel}
      klaarLabel={t('info.begrepen')}
      meerLabel={t('pagina.meer')}
    />
  );

  return { popup };
}

const s = StyleSheet.create({
  knop: { paddingHorizontal: 10 },
  // WEEK-385: hetzelfde rondje als de terugpijl links (zelfde maat, afstand tot de rand en schaduw).
  // De marge rechts komt van kopRandRechts (16, plus de schuifbalk op het web).
  knopRond: { ...ROND_KNOP, minWidth: 0, minHeight: 0 },
});
