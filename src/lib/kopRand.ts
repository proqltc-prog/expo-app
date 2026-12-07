// WEEK-385: afstand van de ronde knoppen in een doorzichtige kop (over een foto) tot de rand van het scherm.
// Links de terugpijl, rechts de (i). Op het web ligt de schuifbalk van de pagina over de rechterrand van zo'n kop;
// dan komt die breedte erbij, zodat de (i) even ver van de zichtbare rand staat als de terugpijl links.

/** Afstand tot de rand van het scherm, links en rechts. */
export const KOP_RAND = 16;

/** De marge rechts: de vaste rand plus de breedte van een schuifbalk die over de kop ligt (0 op een telefoon). */
export function kopRandRechts(schuifbalk: number): number {
  return KOP_RAND + (Number.isFinite(schuifbalk) && schuifbalk > 0 ? Math.min(Math.round(schuifbalk), 40) : 0);
}
