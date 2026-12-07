import AsyncStorage from '@react-native-async-storage/async-storage';
import { leesGezien, metGezien, UITLEG_PAGINAS, type UitlegPagina } from '@/lib/uitlegHandje';
import { SLEUTEL } from './sleutels';

// WEEK-384: op welke pagina's het handje naar de uitleg (i) al getoond werd. Enkel op dit toestel: elke gebruiker
// krijgt het handje één keer, ook in een gezinsruimte met meerdere toestellen.

export async function laadHandjeGezien(): Promise<UitlegPagina[]> {
  try {
    return leesGezien(await AsyncStorage.getItem(SLEUTEL.uitlegHandje));
  } catch {
    // Geen opslag: liever geen handje dan een handje dat bij elke opening terugkomt.
    return [...UITLEG_PAGINAS];
  }
}

export async function zetHandjeGezien(pagina: UitlegPagina): Promise<void> {
  try {
    const nu = leesGezien(await AsyncStorage.getItem(SLEUTEL.uitlegHandje));
    await AsyncStorage.setItem(SLEUTEL.uitlegHandje, JSON.stringify(metGezien(nu, pagina)));
  } catch {
    // Niet bewaard: het handje komt dan bij een volgend bezoek nog eens.
  }
}
