// Aanmelden met Google (WEEK-166, WEEK-185). Pure logica, zonder React Native of Supabase-imports.
// WEEK-362: aanmelden met e-mail, Apple of Facebook komt er niet; die code is weg.

/** De enige aanbieder: Google (WEEK-225, WEEK-362). */
export type Aanbieder = 'google';

/** De aanbieders op het aanmeldscherm: enkel Google. */
export const AANBIEDERS: readonly Aanbieder[] = ['google'];

/**
 * Een anoniem toestel koppelt zijn gegevens aan het nieuwe account, zodat ze bewaard blijven.
 * Een toestel zonder anonieme sessie logt in op een bestaand account.
 */
export type AanmeldWijze = 'koppelen' | 'inloggen';

export function aanmeldWijze(anoniem: boolean): AanmeldWijze {
  return anoniem ? 'koppelen' : 'inloggen';
}

/**
 * Het adres waarnaar de aanbieder terugkeert: de tussenpagina "aangemeld" (WEEK-231), die wacht op de aanmelding
 * en dan de juiste pagina kiest. In de app via het app-schema, op het web onder het basispad van de app
 * (bv. https://proqltc-prog.github.io/expo-app/aangemeld). Nooit de huidige pagina /welkom (WEEK-230).
 */
export function terugkeerAdres(platform: 'web' | 'native', origin?: string, basis?: string): string {
  if (platform !== 'web') return 'famenu://aangemeld';
  const pad = (basis ?? '').replace(/^\/*/, '/').replace(/\/*$/, '/');
  return `${origin ?? ''}${pad}aangemeld`;
}

/** Bevat het terugkeeradres een foutmelding van de aanbieder of van Supabase (bv. geannuleerd of al gekoppeld)? */
export function terugkeerMetFout(url: string): boolean {
  return /[?#&]error(_code|_description)?=/.test(url);
}

/**
 * Haalt de tokens uit het terugkeeradres van de aanbieder. Supabase zet ze in het fragment: `#access_token=...&refresh_token=...`.
 * Geeft null als er geen geldige tokens in staan (bv. een foutmelding of een gewone link).
 */
export function leesTokensUitUrl(url: string): { accessToken: string; refreshToken: string } | null {
  const i = url.indexOf('#');
  if (i < 0) return null;
  const params = new URLSearchParams(url.slice(i + 1));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken };
}

/**
 * WEEK-323: koppelen mislukte omdat dit Google-account al bij een andere gebruiker hoort (bv. het account waarmee je
 * vroeger aanmeldde, vóór een herinstallatie). Dan meldt de app gewoon aan met dat account. Supabase zet de fout in
 * de query of het fragment van het terugkeeradres: error_code=identity_already_exists.
 */
export function isAlGekoppeld(url: string): boolean {
  const delen = url.split(/[?#]/).slice(1);
  return delen.some((d) => new URLSearchParams(d).get('error_code') === 'identity_already_exists');
}
