// WEEK-259: één terugpijl (←) voor de hele app, altijd linksboven: in de kop van de verborgen schermen (Kies een
// gerecht, Mijn recepten, Nieuw recept, Bereiding, Gezinsprofiel), op de camera van de scanner en in het aanmeldscherm.
// Met `pad` gaat ze naar een vast pad in de app (zie terugVoor), nooit met de geschiedenis van de browser (WEEK-218);
// met `onPress` doet ze wat het scherm zelf vraagt (bv. een stap terug in het welkomstscherm).
import { PALET } from '@/lib/thema';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { router, useGlobalSearchParams } from 'expo-router';
import { type SchermMetTerug, terugVoor } from '@/lib/terug';
import { terugBestemming } from '@/lib/terugknop';
import { KOP_RAND } from '@/lib/kopRand';
import { useTaal } from '@/ui/taal';

export const TERUG_ICOON = 'arrow-back' as const;

/** WEEK-289/385: het witte rondje voor een knop in een kop over een sfeerfoto. Links de terugpijl, rechts de (i): zelfde maat. */
export const ROND_KNOP = { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 } as const;
/** Grootte van een icoon in dat rondje. */
export const ROND_ICOON = 22;

export function TerugKnop({
  pad,
  onPress,
  kleur = PALET.inkt,
  style,
}: {
  pad?: string;
  onPress?: () => void;
  kleur?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTaal();
  const ga = onPress ?? (() => router.navigate((pad ?? '/') as never));
  return (
    <Pressable
      onPress={ga}
      accessibilityRole="button"
      accessibilityLabel={t('algemeen.terug')}
      hitSlop={10}
      style={style ?? { paddingHorizontal: 16, paddingVertical: 8 }}
    >
      <Ionicons name={TERUG_ICOON} size={ROND_ICOON} color={kleur} />
    </Pressable>
  );
}

/**
 * De terugpijl in de kop van een verborgen scherm: leest zelf het meegegeven `terug` van het scherm dat open staat.
 * (De opties van een verborgen tab moeten vast zijn; als functie verschijnt het scherm toch in de tabbalk.)
 */
export function KopTerug({ scherm }: { scherm: SchermMetTerug }) {
  const { terug } = useGlobalSearchParams<{ terug?: string }>();
  return <TerugKnop pad={terugVoor(scherm, terug)} />;
}

/**
 * WEEK-321: de terugpijl in de kop van de scanner, nu die geen eigen tab meer heeft: terug naar waar je scande
 * (Boodschappen of In huis), anders naar het weekmenu. Ook zichtbaar als de camera nog geen toestemming heeft.
 */
export function ScanKopTerug() {
  const { van } = useGlobalSearchParams<{ van?: string }>();
  return <TerugKnop pad={terugBestemming('/scan', typeof van === 'string' ? van : undefined)} />;
}

/** WEEK-289: dezelfde terugpijl, in een wit rondje, voor een kop die over een sfeerfoto ligt (gezinsprofiel). */
export function KopTerugRond({ scherm }: { scherm: SchermMetTerug }) {
  const { terug } = useGlobalSearchParams<{ terug?: string }>();
  return (
    <TerugKnop
      pad={terugVoor(scherm, terug)}
      style={{ ...ROND_KNOP, marginLeft: KOP_RAND }}
    />
  );
}
