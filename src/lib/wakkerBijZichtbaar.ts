// WEEK-375: een browser laat de Wake Lock los zodra de pagina even niet in beeld is (melding, andere app,
// scherm kort uit). Daarom vragen we het scherm opnieuw aan telkens de pagina terug zichtbaar wordt.
// Pure logica zonder React Native, zodat ze testbaar is.

export interface ZichtbaarDocument {
  visibilityState: string;
  addEventListener(type: 'visibilitychange', luisteraar: () => void): void;
  removeEventListener(type: 'visibilitychange', luisteraar: () => void): void;
}

/** Roept `vraagAan` op telkens het document terug zichtbaar wordt. Geeft een functie terug om te stoppen. */
export function wakkerBijZichtbaar(doc: ZichtbaarDocument | undefined, vraagAan: () => void): () => void {
  if (!doc || typeof doc.addEventListener !== 'function') return () => undefined;
  const luisteraar = () => {
    if (doc.visibilityState === 'visible') vraagAan();
  };
  doc.addEventListener('visibilitychange', luisteraar);
  return () => doc.removeEventListener('visibilitychange', luisteraar);
}
