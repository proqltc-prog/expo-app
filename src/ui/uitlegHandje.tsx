// WEEK-384: het (i)-icoon van de uitleg, met bij het eerste bezoek een handje dat ernaartoe schuift en tikt,
// en een zachte gloed in de kleur van de pagina. Het handje blokkeert niets (geen aanraking) en verdwijnt zodra je
// op (i) tikt of de pagina verlaat; daarna komt het op die pagina nooit meer (zie src/lib/uitlegHandje.ts).
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { handjeStap, type HandjeGebeurtenis, type HandjeToestand, type UitlegPagina } from '@/lib/uitlegHandje';
import { laadHandjeGezien, zetHandjeGezien } from '@/opslag/uitlegHandje';

const NATIEF = Platform.OS !== 'web';

/**
 * Of het handje nu op deze pagina moet staan. `beschikbaar`: het (i)-icoon staat op het scherm (bv. het weekmenu
 * toont het pas als er gerechten zijn). `opInfo` roept de pagina op bij een tik op (i).
 */
export function useUitlegHandje(pagina: UitlegPagina, beschikbaar = true) {
  const [focus, setFocus] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocus(true);
      return () => setFocus(false);
    }, []),
  );
  const zichtbaar = focus && beschikbaar;
  const zichtbaarRef = useRef(zichtbaar);
  zichtbaarRef.current = zichtbaar;

  const toestandRef = useRef<HandjeToestand>('laden');
  const [toestand, setToestand] = useState<HandjeToestand>('laden');
  const stuur = useCallback(
    (g: HandjeGebeurtenis) => {
      const stap = handjeStap(toestandRef.current, g);
      if (stap.bewaar) void zetHandjeGezien(pagina);
      if (stap.toestand === toestandRef.current) return;
      toestandRef.current = stap.toestand;
      setToestand(stap.toestand);
    },
    [pagina],
  );

  useEffect(() => {
    let gestopt = false;
    laadHandjeGezien().then((gezien) => {
      if (!gestopt) stuur({ soort: 'geladen', gezien: gezien.includes(pagina), zichtbaar: zichtbaarRef.current });
    });
    return () => {
      gestopt = true;
    };
  }, [pagina, stuur]);

  useEffect(() => {
    stuur({ soort: 'zichtbaar', zichtbaar });
  }, [zichtbaar, stuur]);

  // De pagina verdwijnt terwijl het handje staat (bv. terug naar het vorige scherm): ook dan gezien.
  useEffect(
    () => () => {
      if (handjeStap(toestandRef.current, { soort: 'weg' }).bewaar) void zetHandjeGezien(pagina);
    },
    [pagina],
  );

  const opInfo = useCallback(() => stuur({ soort: 'tik' }), [stuur]);
  return { hand: toestand === 'toont', opInfo };
}

/** "Minder animaties" in de instellingen van het toestel: dan staan handje en gloed stil. */
function useMinderBeweging(): boolean {
  const [minder, setMinder] = useState(false);
  useEffect(() => {
    let gestopt = false;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((aan) => {
        if (!gestopt) setMinder(!!aan);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (aan: boolean) => setMinder(!!aan));
    return () => {
      gestopt = true;
      sub?.remove?.();
    };
  }, []);
  return minder;
}

/** Handje en gloed rond het (i)-icoon. Herhaalt zacht: aanschuiven, tikken (gloed), even rusten. */
function Handje({ kleur, minder, opFoto }: { kleur: string; minder: boolean; opFoto: boolean }) {
  const x = useRef(new Animated.Value(minder ? 0 : -16)).current;
  const zicht = useRef(new Animated.Value(minder ? 1 : 0)).current;
  const druk = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (minder) {
      x.setValue(0);
      zicht.setValue(1);
      druk.setValue(1);
      return;
    }
    x.setValue(-16);
    zicht.setValue(0);
    const lus = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(x, { toValue: 0, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: NATIEF }),
          Animated.timing(zicht, { toValue: 1, duration: 250, useNativeDriver: NATIEF }),
        ]),
        Animated.timing(druk, { toValue: 0.82, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: NATIEF }),
        Animated.timing(druk, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: NATIEF }),
        Animated.delay(900),
        Animated.timing(zicht, { toValue: 0, duration: 250, useNativeDriver: NATIEF }),
        Animated.delay(350),
      ]),
    );
    lus.start();
    return () => lus.stop();
  }, [minder, x, zicht, druk]);
  return (
    <Animated.View pointerEvents="none" style={[s.hand, opFoto && s.handOpFoto, { opacity: zicht, transform: [{ translateX: x }, { scale: druk }] }]}>
      {/* Over een foto: in een wit rondje, zoals de (i)-knop zelf, zodat het op elke foto te zien is. */}
      <View style={opFoto ? s.handBel : undefined}>
        <MaterialCommunityIcons name="hand-pointing-right" size={opFoto ? 24 : 30} color={kleur} style={opFoto ? undefined : s.handSchaduw} />
      </View>
    </Animated.View>
  );
}

function Gloed({ kleur, minder }: { kleur: string; minder: boolean }) {
  const golf = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (minder) {
      golf.setValue(0.5);
      return;
    }
    golf.setValue(0);
    const lus = Animated.loop(
      Animated.sequence([
        Animated.delay(550),
        Animated.timing(golf, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIEF }),
        Animated.delay(1150),
      ]),
    );
    lus.start();
    return () => lus.stop();
  }, [minder, golf]);
  const opacity = minder ? 0.22 : golf.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.4, 0] });
  const scale = minder ? 1 : golf.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.25] });
  return (
    <View pointerEvents="none" style={s.gloedVak}>
      <Animated.View style={[s.gloed, { backgroundColor: kleur, opacity, transform: [{ scale }] }]} />
    </View>
  );
}

/** Het (i)-icoon met, als `hand`, het handje en de gloed. */
/** WEEK-385: grootte van het (i)-icoon rechtsboven (was 26). */
export const INFO_ICOON_GROOTTE = 30;

export function InfoKnop({
  kleur,
  label,
  onPress,
  hand,
  stijl,
  opFoto = false,
  grootte = INFO_ICOON_GROOTTE,
}: {
  kleur: string;
  label: string;
  onPress: () => void;
  hand: boolean;
  stijl?: StyleProp<ViewStyle>;
  /** De knop ligt over een foto (wit rondje): het handje krijgt dan ook een wit rondje. */
  opFoto?: boolean;
  grootte?: number;
}) {
  const minder = useMinderBeweging();
  return (
    <View style={s.rij} pointerEvents="box-none">
      {hand && <Handje kleur={kleur} minder={minder} opFoto={opFoto} />}
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={10} style={[s.knop, stijl]}>
        {hand && <Gloed kleur={kleur} minder={minder} />}
        <Ionicons name="information-circle-outline" size={grootte} color={kleur} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  rij: { flexDirection: 'row', alignItems: 'center' },
  knop: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  hand: { width: 34, height: 40, alignItems: 'flex-end', justifyContent: 'center', marginRight: -9 },
  handOpFoto: { width: 46, marginRight: 6 },
  handBel: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  handSchaduw: { textShadowColor: 'rgba(255,255,255,0.95)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } },
  gloedVak: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  gloed: { width: 42, height: 42, borderRadius: 21 },
});
