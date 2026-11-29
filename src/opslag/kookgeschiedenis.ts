// WEEK-354: de kookgeschiedenis op het toestel, gedeeld met het gezin (gezin_items, soort "gekookt").
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Gekookt, normaliseerGeschiedenis, werkBij } from '@/lib/kookgeschiedenis';
import type { Weekplan } from '@/lib/planner/types';
import { SLEUTEL } from './sleutels';
import { registreerItems } from './sync';

export async function laadKookgeschiedenis(): Promise<Gekookt[]> {
  try {
    const ruw = await AsyncStorage.getItem(SLEUTEL.kookgeschiedenis);
    return normaliseerGeschiedenis(ruw ? JSON.parse(ruw) : null);
  } catch {
    return [];
  }
}

/**
 * Boekt wat er gekookt werd na een wijziging van het weekmenu (van `voor` naar `na`). Ook de gekookte dagen van `voor`
 * komen erin, zodat een nieuw weekmenu niets laat verdwijnen van wat vóór deze versie gekookt werd.
 * Moet binnen naElkaar() lopen (zoals het bewaren van het weekmenu zelf). Een fout houdt het weekmenu niet tegen.
 */
export async function boekGekookt(voor: Weekplan | null, na: Weekplan | null): Promise<void> {
  try {
    const huidig = await laadKookgeschiedenis();
    const nu = new Date();
    const nieuw = werkBij(werkBij(huidig, null, voor, nu), voor, na, nu);
    if (JSON.stringify(nieuw) === JSON.stringify(huidig)) return;
    await AsyncStorage.setItem(SLEUTEL.kookgeschiedenis, JSON.stringify(nieuw));
    await registreerItems('gekookt', nieuw);
  } catch {
    // De geschiedenis is een hulp bij het kiezen; zonder opslag werkt het weekmenu gewoon verder.
  }
}
