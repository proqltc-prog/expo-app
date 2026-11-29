// Meervoud of enkelvoud maakt niet uit bij het zoeken en herkennen: "tomaten" ↔ "tomaat", "courgettes" ↔ "courgette".
// Pure logica (WEEK-342, uitgebreid in WEEK-353).

/** De stam van één woord (kleine letters, zonder accenten): uitgangen weg, dubbele klinkers tellen als één. */
export function stam(woord: string): string {
  const kort = woord.length >= 5 ? woord.replace(/(eren|en|es|s|n|e|x)$/u, '') : woord;
  return kort.replace(/([aeiou])\1/gu, '$1');
}

/** Kleine letters, zonder accenten, losse woorden. */
export function woorden(tekst: string): string[] {
  return tekst
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Een sleutel voor een hele naam: elk woord tot zijn stam, zodat "Courgettes" en "courgette" dezelfde sleutel krijgen. */
export function stamSleutel(tekst: string): string {
  return woorden(tekst).map(stam).join(' ');
}
