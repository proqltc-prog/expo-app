// WEEK-371: welk ingrediënt van de app is een gescand product? Zo telt een gescand pak spaghetti mee voor de gerechten
// (lijst, voorrang in het weekmenu, Gekookt), net zoals een product dat je zelf intikt. Gevonden in de testronde:
// "Barilla – Spaghetti Nº5" bleef een los product. Pure logica.
import type { Product } from '@/lib/openfoodfacts';
import { herkenIngredient } from '@/lib/frigo';

/** De woorden van de productnaam tot het eerste getal of teken ("Spaghetti Nº5" → ["Spaghetti"]). */
function naamWoorden(naam: string): string[] {
  const woorden: string[] = [];
  for (const w of naam.trim().split(/\s+/u)) {
    if (!/^[\p{L}'’-]+$/u.test(w)) break;
    woorden.push(w);
  }
  return woorden;
}

/** Een categorie van Open Food Facts als gewone woorden ("en:semi-skimmed-milks" → "semi skimmed milks"). */
function categorieNaam(c: string): string {
  return c.replace(/^[a-z]{2}:/u, '').replace(/-/gu, ' ').trim();
}

/**
 * Het ingrediënt van een gescand product: eerst de volledige naam, dan het begin van de naam (langste eerst, minstens
 * één woord van 4 letters), dan de meest specifieke categorie van Open Food Facts. Undefined als niets past: dan blijft
 * het een los product (bv. tandpasta, chips van een merk).
 */
export function ingredientVoorGescand(p: Pick<Product, 'naam' | 'categorieen'>): string | undefined {
  const naam = p.naam?.trim() ?? '';
  if (naam) {
    const volledig = herkenIngredient(naam);
    if (volledig) return volledig;
    const woorden = naamWoorden(naam);
    for (let n = woorden.length; n >= 1; n--) {
      const deel = woorden.slice(0, n).join(' ');
      if (deel.length < 4) continue;
      const code = herkenIngredient(deel);
      if (code) return code;
    }
  }
  for (const c of [...(p.categorieen ?? [])].reverse()) {
    const code = herkenIngredient(categorieNaam(c));
    if (code) return code;
  }
  return undefined;
}
