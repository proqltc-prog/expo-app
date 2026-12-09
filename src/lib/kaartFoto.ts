// WEEK-390: de foto links op de kaart van een gerecht in het weekmenu, in de echte verhouding 4:3 (nooit uitgerekt).
// Zo groot als de schermbreedte toelaat, maar de vier ronde knoppen moeten ernaast in de rechterkolom passen.

/** Breedte die de kaart niet zelf heeft: rand van de pagina, het witte vlak, de rand van de kaart en speling (schuifbalk op het web). */
export const KAART_MARGE = 72;
/** Binnenrand van de kaart (links en rechts) en de ruimte tussen foto en kolom. */
export const KAART_BINNEN = 12 * 3;
/** Wat de rij knoppen minstens nodig heeft: 4 knoppen van 38 en 3 tussenruimtes van 4. */
export const KNOPPEN_BREEDTE = 4 * 38 + 3 * 4;
export const FOTO_MIN = 84;
export const FOTO_MAX = 132;

export function kaartFotoMaat(schermBreedte: number): { breedte: number; hoogte: number } {
  const ruimte = Math.round(schermBreedte - KAART_MARGE - KAART_BINNEN - KNOPPEN_BREEDTE);
  const breedte = Math.max(FOTO_MIN, Math.min(FOTO_MAX, ruimte));
  return { breedte, hoogte: Math.round((breedte * 3) / 4) };
}
