// Sterren na Gekookt (WEEK-316): op het toestel bewaard en naar de tabel recept_beoordelingen gestuurd.
// WEEK-387: één score per gezin. De sterren worden gedeeld in de gezinsruimte (soort "beoordeling"), zodat elk
// gezinslid ze ziet en niemand nog gevraagd wordt wat een ander al beoordeelde. Naar recept_beoordelingen gaan enkel
// de eigen sterren (wie ze gaf), zodat een gezin één stem telt.
// Zonder verbinding of zonder sessie blijft een beoordeling op het toestel en gaat ze later mee.
// Er wordt hiervoor geen nieuwe (anonieme) sessie gemaakt.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Beoordeling,
  markeerVerstuurd,
  metDoor,
  moetVragen,
  sterrenNaKoken,
  naarRij,
  normaliseerBeoordelingen,
  normaliseerVerstuurd,
  teVersturen,
  zetSterren,
} from '@/lib/beoordeling';
import { SLEUTEL } from './sleutels';
import { supabase } from './supabase';
import { ikId, registreerItems } from './sync';
import { naElkaar } from './wachtrij';

export async function laadBeoordelingen(): Promise<Beoordeling[]> {
  try {
    const ruw = await AsyncStorage.getItem(SLEUTEL.beoordelingen);
    return normaliseerBeoordelingen(ruw ? JSON.parse(ruw) : null);
  } catch {
    return [];
  }
}

async function laadVerstuurd(): Promise<string[]> {
  try {
    const ruw = await AsyncStorage.getItem(SLEUTEL.beoordelingenVerstuurd);
    return normaliseerVerstuurd(ruw ? JSON.parse(ruw) : null);
  } catch {
    return [];
  }
}

/** Wijzigt de beoordelingen op het toestel en deelt de wijziging met het gezin (als er een gezinsruimte is). */
function wijzig(stap: (lijst: Beoordeling[], nu: string) => Beoordeling[]): Promise<Beoordeling[]> {
  return naElkaar(async () => {
    const huidig = await laadBeoordelingen();
    const nieuw = stap(huidig, new Date().toISOString());
    if (JSON.stringify(nieuw) !== JSON.stringify(huidig)) await AsyncStorage.setItem(SLEUTEL.beoordelingen, JSON.stringify(nieuw));
    await registreerItems('beoordeling', nieuw);
    return nieuw;
  });
}

/** Zet de sterren van een gerecht voor het hele gezin en probeert ze meteen te versturen. */
export async function bewaarSterren(receptId: number, sterren: number): Promise<Beoordeling[]> {
  const door = await ikId();
  const lijst = await wijzig((l, nu) => zetSterren(l, receptId, sterren, nu, door));
  void verstuurBeoordelingen();
  return lijst;
}

/**
 * WEEK-387: deelt de sterren die al op dit toestel stonden (van vóór het delen) met het gezin. Ze krijgen de naam van
 * wie dit toestel gebruikt; daardoor gaan ze één keer naar de gezinsruimte. Daarna doet dit niets meer.
 */
export async function deelBestaandeBeoordelingen(): Promise<void> {
  try {
    const mijnId = await ikId();
    await wijzig((l) => metDoor(l, mijnId));
  } catch {
    // zonder opslag of gezin: later opnieuw
  }
}

/** Moet de sterrenvraag voor dit gerecht open? Zolang het gezin geen score heeft: ja (ook na "Later"). */
export async function moetSterrenVragen(receptId: number): Promise<boolean> {
  return moetVragen(await laadBeoordelingen(), receptId);
}

/** WEEK-333: het gerecht waarvoor de sterrenvraag open moet na Gekookt (weekmenu én bereiding), of undefined. */
export async function sterrenVraagNaKoken(dag: Parameters<typeof sterrenNaKoken>[0]): Promise<number | undefined> {
  return sterrenNaKoken(dag, await laadBeoordelingen());
}

let bezig = false;

/** Stuurt de eigen, nog niet verstuurde beoordelingen naar de databank (één vraag). Fouten blijven stil: later opnieuw. */
export async function verstuurBeoordelingen(): Promise<void> {
  const sb = supabase();
  if (!sb || bezig) return;
  bezig = true;
  try {
    const { data } = await sb.auth.getSession();
    const gebruiker = data.session?.user.id;
    if (!gebruiker) return;
    const weg = teVersturen(await laadBeoordelingen(), await laadVerstuurd(), gebruiker);
    if (!weg.length) return;
    const rijen = weg.map((b) => ({ gebruiker_id: gebruiker, ...naarRij(b) }));
    const { error } = await sb.from('recept_beoordelingen').upsert(rijen, { onConflict: 'gebruiker_id,recept_id' });
    if (error) return;
    await naElkaar(async () => {
      await AsyncStorage.setItem(SLEUTEL.beoordelingenVerstuurd, JSON.stringify(markeerVerstuurd(await laadVerstuurd(), weg)));
    });
  } catch {
    // offline of geen databank: de volgende keer opnieuw
  } finally {
    bezig = false;
  }
}
