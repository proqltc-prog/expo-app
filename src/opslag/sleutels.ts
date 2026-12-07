// Sleutels van de opslag op het toestel (AsyncStorage), op één plaats zodat de
// synchronisatie (src/opslag/sync.ts) dezelfde gegevens leest en schrijft als de schermen.
export const SLEUTEL = {
  lijst: 'boodschappenlijst:v1',
  lijstWeergave: 'lijstweergave:v1',
  frigo: 'frigo:v1',
  favorieten: 'favorieten:v1',
  /** Eigen gerechten (WEEK-45): gedeeld met de gezinsruimte (WEEK-192, WEEK-275); enkel de beheerder wijzigt ze (WEEK-276). */
  eigenRecepten: 'eigenrecepten:v1',
  /** Sterren na Gekookt (WEEK-316). WEEK-387: één score per gezin, gedeeld in de gezinsruimte (soort "beoordeling"). */
  beoordelingen: 'beoordelingen:v1',
  /** WEEK-387: welke versies van de eigen beoordelingen al in recept_beoordelingen staan (enkel op dit toestel). */
  beoordelingenVerstuurd: 'beoordelingen-verstuurd:v1',
  plan: 'weekplan:v1',
  keuzes: 'planningkeuzes:v1',
  profiel: 'gezinsprofiel:v1',
  /** Welkomstscherm gezien op dit toestel (WEEK-79): enkel lokaal, niet in de gezinssynchronisatie. */
  welkom: 'welkom:v1',
  /** Taal van de app op dit toestel (WEEK-80): niet in het gezin en niet op andere toestellen. */
  taal: 'taal:v1',
  /** Versie van de taalregel op dit toestel (WEEK-186): bij een nieuwe versie wordt de oude taalkeuze eenmalig losgelaten. */
  taalVersie: 'taalversie:v1',
  /** Voornaam van de gebruiker op dit toestel (WEEK-163): wordt bij aansluiten meegestuurd naar het gezin. */
  voornaam: 'voornaam:v1',
  gezin: 'gezin:v1',
  /** Aantal scans vandaag op dit toestel (WEEK-34). */
  scans: 'scans:v1',
  /** Winkels van eerdere zoekopdrachten per postcode (WEEK-148): enkel lokaal, niet in de gezinssynchronisatie. */
  winkelCache: 'winkelcache:v1',
  /** Synchronisatietoestand per soort/document (zie src/opslag/sync.ts). */
  sync: 'sync:v1',
  /** Ingrediënten uit de databank met hun versie (WEEK-252): enkel lokaal, een kopie van de databank. */
  ingredientenDb: 'ingredientendb:v1',
  /** Recepten uit de databank met hun versie (WEEK-253): enkel lokaal, een kopie van de databank. */
  receptenDb: 'receptendb:v1',
  /** Eerder ingevulde andere producten, voor de voorstellen bij het zoeken (WEEK-288): enkel lokaal. */
  losVoorstellen: 'losvoorstellen:v1',
  /** Gescande producten (WEEK-302): enkel lokaal, niet in de gezinssynchronisatie. */
  scanHistoriek: 'scanhistoriek:v1',
  /** Afgemeld op dit toestel (WEEK-314): bij de volgende aanmelding laat Google het account kiezen. Blijft bij afmelden. */
  afgemeld: 'afgemeld:v1',
  /** Tekstgrootte in de bereiding (WEEK-336): enkel op dit toestel. */
  bereidingTekst: 'bereidingtekst:v1',
  /** Gekozen webwinkel (WEEK-337, voorbereiding, nog niet zichtbaar): enkel op dit toestel. */
  webwinkel: 'webwinkel:v1',
  /** Kookgeschiedenis van het gezin (WEEK-354): gedeeld in de gezinsruimte (soort gekookt). */
  kookgeschiedenis: 'kookgeschiedenis:v1',
  /** Toestemming voor anonieme prijsstatistieken (WEEK-359): enkel op dit toestel, niet in de gezinssynchronisatie. */
  prijsstatistiek: 'prijsstatistiek:v1',
  /** Pagina's waar het handje naar de uitleg (i) al getoond werd (WEEK-384): enkel op dit toestel, niet in de gezinssynchronisatie. */
  uitlegHandje: 'uitleghandje:v1',
} as const;
