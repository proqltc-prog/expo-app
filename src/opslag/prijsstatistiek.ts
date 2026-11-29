// WEEK-359: de toestemming voor anonieme prijsstatistieken, enkel op dit toestel (per persoon, niet voor het hele gezin).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { leesToestemming, type Toestemming } from '@/lib/prijsstatistiek';
import { SLEUTEL } from './sleutels';

export async function laadToestemming(): Promise<Toestemming | undefined> {
  try {
    return leesToestemming(await AsyncStorage.getItem(SLEUTEL.prijsstatistiek));
  } catch {
    return undefined;
  }
}

export async function zetToestemming(t: Toestemming): Promise<void> {
  try {
    await AsyncStorage.setItem(SLEUTEL.prijsstatistiek, t);
  } catch {
    // Zonder opslag komt de vraag bij de volgende opening terug; er wordt intussen niets bewaard.
  }
}
