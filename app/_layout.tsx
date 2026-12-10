import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, Pressable, Text, View } from 'react-native';
import { router, Tabs, useGlobalSearchParams, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { TaalProvider, useTaal } from '@/ui/taal';
import { startSync } from '@/opslag/sync';
import { startIngredienten } from '@/opslag/gegevens';
import { KopTerug, KopTerugRond, ScanKopTerug } from '@/ui/terugKnop';
import { GezinKnop } from '@/ui/gezinKnop';
import { luisterNaarTerugkeer } from '@/opslag/aanmelden';
import { ToestemmingVraag } from '@/ui/toestemmingVraag';
import { laadWelkomGezien } from '@/opslag/welkom';
import { ROUTE_WELKOM, welkomNodig } from '@/lib/welkom';
import { gaatNaarMenu, sluitAppOp, terugBestemming } from '@/lib/terugknop';
import { IN_HUIS_ICOON } from '@/lib/frigoSheets';
import { KookwekkerAlarm } from '@/ui/kookwekker';
import { HOOFD, TAB_KLEUREN } from '@/lib/thema';

const KLEUR = HOOFD;

// WEEK-394: elk tabblad een eigen kleur: de kopbalk in een zachte tint, het actieve tabblad in de kleur zelf.
function tabKleur(naam: keyof typeof TAB_KLEUREN) {
  const { kleur, zacht } = TAB_KLEUREN[naam];
  return { headerStyle: { backgroundColor: zacht }, headerShadowVisible: false, tabBarActiveTintColor: kleur, tabBarActiveBackgroundColor: zacht };
}

/** Instellingen (WEEK-39): taal en gezinsruimte, bereikbaar via een icoon op het menu. Licht op zolang het gezin niet ingesteld is (WEEK-268). */
function InstellingenKnop() {
  const { t } = useTaal();
  return <GezinKnop kleur={KLEUR} label={t('tab.instellingen')} />;
}

function TabBladen({ startNaam }: { startNaam: 'index' | 'welkom' }) {
  const { t } = useTaal();
  // WEEK-128: de fysieke terugknop gaat op elk scherm van de app naar het weekmenu, nooit naar de taalkeuze.
  const pad = usePathname();
  const { van } = useGlobalSearchParams<{ van?: string }>();
  useEffect(() => {
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      // WEEK-142: op het weekmenu sluit de knop de app; anders stapelt Android terug naar de taalkeuze.
      if (sluitAppOp(pad)) {
        BackHandler.exitApp();
        return true;
      }
      if (!gaatNaarMenu(pad)) return false;
      // WEEK-321: vanuit de scanner terug naar Boodschappen of In huis; anders naar het weekmenu.
      router.navigate(terugBestemming(pad, typeof van === 'string' ? van : undefined) as never);
      return true;
    });
    return () => abonnement.remove();
  }, [pad, van]);
  // WEEK-91: het menu is altijd de eerste route; het welkomstscherm komt er bovenop en vervangt zichzelf.
  // Zo keert terugnavigeren (bv. vanuit de scanner) nooit naar de taalkeuze terug.
  useEffect(() => {
    if (startNaam === 'welkom') router.replace(ROUTE_WELKOM);
  }, [startNaam]);
  return (
    <Tabs
      initialRouteName="index"
      screenOptions={{
        tabBarActiveTintColor: KLEUR,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      {/* Welkomstscherm (WEEK-79): alleen bij de eerste opening, zonder tabbalk en koptekst. */}
      <Tabs.Screen name="welkom" options={{ headerShown: false, tabBarStyle: { display: 'none' }, href: null }} />
      {/* Tussenpagina na aanmelden met Google (WEEK-231): zonder tabbalk en koptekst. */}
      <Tabs.Screen name="aangemeld" options={{ headerShown: false, tabBarStyle: { display: 'none' }, href: null }} />
      <Tabs.Screen name="index" options={{ ...tabKleur('index'), tabBarIcon: ({ color, size }) => <Ionicons name="restaurant-outline" size={size} color={color} />, title: t('tab.menu.titel'), tabBarLabel: t('tab.menu'), headerRight: () => <InstellingenKnop /> }} />
      <Tabs.Screen name="lijst" options={{ ...tabKleur('lijst'), tabBarIcon: ({ color, size }) => <Ionicons name="cart-outline" size={size} color={color} />, title: t('tab.lijst.titel'), tabBarLabel: t('tab.lijst') }} />
      <Tabs.Screen name="frigo" options={{ ...tabKleur('frigo'), tabBarIcon: ({ color, size }) => <Ionicons name={IN_HUIS_ICOON} size={size} color={color} />, title: t('tab.frigo.titel'), tabBarLabel: t('tab.frigo') }} />
      {/* WEEK-321: de eigen gerechten hebben een eigen tab, in de plaats van Scan. */}
      <Tabs.Screen name="mijn-recepten" options={{ ...tabKleur('mijn-recepten'), tabBarIcon: ({ color, size }) => <Ionicons name="book-outline" size={size} color={color} />, title: t('mijn.titel'), tabBarLabel: t('tab.gerechten') }} />
      {/* WEEK-321: scannen gebeurt vanuit Boodschappen en In huis; het scanscherm heeft geen eigen tab meer. */}
      <Tabs.Screen name="scan" options={{ title: t('tab.scan.titel'), href: null, headerLeft: () => <ScanKopTerug /> }} />
      {/* Gezinsprofiel (WEEK-39): geen eigen tabblad meer, bereikbaar via het instellingen-icoon. */}
      <Tabs.Screen name="profiel" options={{ title: t('tab.gezin.titel'), href: null, headerTransparent: true, headerTitle: () => null, headerLeft: () => <KopTerugRond scherm="profiel" /> }} />
      {/* Zelf kiezen (WEEK-44): een gerecht uit de databank, vanuit het weekmenu. */}
      <Tabs.Screen name="kies" options={{ title: t('kies.titel'), href: null, headerLeft: () => <KopTerug scherm="kies" /> }} />
      {/* Eigen recept bewerken (WEEK-192): een nieuw of bestaand eigen recept. */}
      <Tabs.Screen name="eigen-recept" options={{ title: t('recept.titelNieuw'), href: null, headerLeft: () => <KopTerug scherm="eigen-recept" /> }} />
      {/* Bereiding (WEEK-81): de stappen van een bevestigd gerecht, vanuit het weekmenu. */}
      <Tabs.Screen name="bereiding" options={{ title: t('bereiding.titel'), href: null, headerLeft: () => <KopTerug scherm="bereiding" /> }} />
    </Tabs>
  );
}

export default function Layout() {
  // Aanmelden (WEEK-166): de terugkeer van Google verwerken.
  useEffect(() => luisterNaarTerugkeer(), []);

  // Gezinsruimte (WEEK-8): bijwerken bij het openen en telkens de app terug op de voorgrond komt.
  useEffect(() => {
    startSync();
    const sub = AppState.addEventListener('change', (staat) => {
      if (staat === 'active') startSync();
    });
    return () => sub.remove();
  }, []);

  // WEEK-252: de ingrediëntenlijst aanvullen met de databank (enkel ophalen als er iets gewijzigd is).
  useEffect(() => {
    void startIngredienten();
  }, []);

  // Eerste opening (WEEK-79): eerst het welkomstscherm met de taalkeuze, daarna de gezinsruimte.
  // Bij elke volgende opening het menu. Pas tonen als het vaststaat, zodat het menu niet even zichtbaar is.
  const [start, setStart] = useState<'index' | 'welkom' | undefined>(undefined);
  useEffect(() => {
    let actief = true;
    laadWelkomGezien().then((gezien) => {
      if (actief) setStart(welkomNodig(gezien) ? 'welkom' : 'index');
    });
    return () => {
      actief = false;
    };
  }, []);

  return (
    <TaalProvider>
      <StatusBar style="auto" />
      <View style={{ flex: 1 }}>
        {start ? <TabBladen startNaam={start} /> : null}
        {/* WEEK-334: een afgelopen kookwekker geeft op elk scherm een balk bovenaan met Stop. */}
        <KookwekkerAlarm />
        {/* WEEK-359: één keer de vraag over anonieme prijsstatistieken, na het welkomstscherm. */}
        {start ? <ToestemmingVraag /> : null}
      </View>
    </TaalProvider>
  );
}
