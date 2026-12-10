// WEEK-391: indeling van de gerechtkaart in het weekmenu.
// Rechts van de foto staan datum, naam en (rechtsboven) het vuilbakje en het boekje.
// Op een brede kaart past de naam naast die icoontjes, meteen onder de datum, zonder witruimte.
// Op een smalle kaart (telefoon) zou de naam daar te smal worden en afgekapt; dan komt ze eronder in de volle breedte.

/** Kleinste breedte (px) van de tekstkolom waarbij de naam naast de icoontjes rechtsboven mag staan. */
export const NAAM_NAAST_ICOONTJES_VANAF = 300;

export function naamNaastIcoontjes(breedteTekstkolom: number): boolean {
  return breedteTekstkolom >= NAAM_NAAST_ICOONTJES_VANAF;
}
