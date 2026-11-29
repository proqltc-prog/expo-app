// WEEK-356: leest een kasticket met Google Gemini en geeft de gekochte producten terug (naam zoals op het ticket, een
// korte algemene productnaam in de taal van de app, aantal, gewicht of volume, en of het voeding is). De app toont ze
// in een nakijklijst; de gebruiker zet ze met één tik in In huis (src/lib/kasticket.ts).
// Beveiliging: zoals recept-foto. Enkel aangemelde gebruikers (ook anoniem), enkel JPEG/PNG/WebP tot ~2 MB, een
// tijdslimiet en een eigen limiet per gebruiker per dag (public.famenu_kasticket_tel). De foto wordt nergens bewaard.
// Instellen: hetzelfde geheim GEMINI_API_KEY (en eventueel GEMINI_MODEL) als recept-foto.
const MAX_BASE64 = 2_800_000;
// Per poging; met de tweede poging blijft het geheel ruim onder de grens van een Supabase-functie.
const TIJDSLIMIET_MS = 25_000;
// gemini-2.5-flash is niet meer beschikbaar voor nieuwe projecten; Google raadt 3.5 Flash-Lite aan (snel en zuinig, genoeg om tekst te lezen).
const STANDAARD_MODEL = 'gemini-3.5-flash-lite';
// Tweede poging als het eerste model overbelast is (WEEK-251): het sterkere Flash-model, ook aangeraden door Google.
const RESERVE_MODEL = 'gemini-3.8-flash';
const MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const antwoord = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const TAALNAAM: Record<string, string> = { nl: 'Nederlands (Vlaams)', fr: 'Frans', de: 'Duits', en: 'Engels' };
const TALEN_NAAM = (taal: string) => TAALNAAM[taal] ?? TAALNAAM.nl;

const opdracht = (taal: string) => `Je krijgt een foto van een kasticket van een supermarkt of winkel.
Geef elk gekocht product van het ticket, in de volgorde van het ticket. Verzin niets.
Laat weg: totalen, subtotalen, kortingen, btw, betaling, wisselgeld, statiegeld/leeggoed, zakjes, klantenkaart, punten.
Per product:
- tekst: de regel precies zoals op het ticket (afkortingen mogen blijven).
- product: een korte algemene productnaam in het ${TALEN_NAAM(taal)}, zonder merk, zonder verpakking, enkelvoud of zoals in de winkel
  (bv. "melk", "kippenfilet", "bananen", "volkorenbrood", "wc-papier"). Weet je niet wat het is, neem dan de tekst van het ticket.
- aantal: hoeveel stuks, enkel als het op het ticket staat (bv. "2x" of "2 x 1,09"); anders null. Verzin geen aantal.
- hoeveelheid en eenheid: het gewicht of volume van één stuk, enkel als het op het ticket staat (bv. "MELK 1L 2x" wordt aantal 2, 1000 en "ml";
  gewogen "0,532 kg" wordt aantal 1, 532 en "g"); anders null.
- voeding: true voor eten en drinken, false voor al de rest (poetsmiddelen, verzorging, papier, huisdieren...).
- afdeling: de winkelafdeling, een van: groenten-fruit, vlees-vis, zuivel-eieren, brood, droge-voeding, conserven-sauzen,
  diepvries, dranken, overig (al wat geen voeding is, en wat in geen enkele afdeling past).
Is het geen kasticket of is het onleesbaar, zet dan gevonden op false.`;
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    gevonden: { type: 'BOOLEAN' },
    winkel: { type: 'STRING', nullable: true },
    producten: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          tekst: { type: 'STRING' },
          product: { type: 'STRING' },
          aantal: { type: 'INTEGER', nullable: true },
          hoeveelheid: { type: 'NUMBER', nullable: true },
          eenheid: { type: 'STRING', nullable: true },
          voeding: { type: 'BOOLEAN' },
          afdeling: {
            type: 'STRING',
            enum: ['groenten-fruit', 'vlees-vis', 'zuivel-eieren', 'brood', 'droge-voeding', 'conserven-sauzen', 'diepvries', 'dranken', 'overig'],
          },
        },
        required: ['tekst', 'product', 'aantal', 'hoeveelheid', 'eenheid', 'voeding', 'afdeling'],
        propertyOrdering: ['tekst', 'product', 'aantal', 'hoeveelheid', 'eenheid', 'voeding', 'afdeling'],
      },
    },
  },
  required: ['gevonden', 'winkel', 'producten'],
  propertyOrdering: ['gevonden', 'winkel', 'producten'],
};

/** Telt de foto mee voor de gebruiker (met diens eigen sessie); false als de daglimiet bereikt is. */
async function binnenLimiet(authorization: string): Promise<boolean> {
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/famenu_kasticket_tel`, {
    method: 'POST',
    headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', Authorization: authorization, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return res.ok && (await res.json()) === true;
}

/** Geeft een poging terug die mislukte door Google (overbelast of onbereikbaar): die telt niet voor de daglimiet. */
async function geefTerug(authorization: string): Promise<void> {
  await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/famenu_kasticket_terug`, {
    method: 'POST',
    headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', Authorization: authorization, 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => undefined);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return antwoord({ fout: 'methode' }, 405);
  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return antwoord({ fout: 'aanmelden' }, 401);

  const sleutel = Deno.env.get('GEMINI_API_KEY');
  // Nog geen sleutel: melden zonder de limiet van de gebruiker te verbruiken.
  if (!sleutel) return antwoord({ fout: 'niet_ingesteld' }, 503);

  let beeld = '';
  let mime = '';
  let taal = 'nl';
  try {
    const body = await req.json();
    beeld = typeof body?.beeld === 'string' ? body.beeld : '';
    mime = typeof body?.mime === 'string' ? body.mime : '';
    if (typeof body?.taal === 'string' && body.taal in TAALNAAM) taal = body.taal;
  } catch {
    return antwoord({ fout: 'geen_foto' }, 400);
  }
  if (!beeld || !MIME.has(mime) || !/^[A-Za-z0-9+/=]+$/.test(beeld)) return antwoord({ fout: 'geen_foto' }, 400);
  if (beeld.length > MAX_BASE64) return antwoord({ fout: 'te_groot' }, 413);

  if (!(await binnenLimiet(authorization))) return antwoord({ fout: 'limiet' }, 429);

  const model = Deno.env.get('GEMINI_MODEL') || STANDAARD_MODEL;
  const vraag = async (m: string): Promise<Response> => {
    const stop = new AbortController();
    const klok = setTimeout(() => stop.abort(), TIJDSLIMIET_MS);
    try {
      return await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
        method: 'POST',
        signal: stop.signal,
        headers: { 'x-goog-api-key': sleutel, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ inline_data: { mime_type: mime, data: beeld } }, { text: opdracht(taal) }] }],
          generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: SCHEMA },
        }),
      });
    } finally {
      clearTimeout(klok);
    }
  };
  // Geen antwoord binnen de tijd (undefined), 429 (gratis limiet van Google) of 503 (overbelast): "druk".
  const probeer = async (m: string) => {
    const r = await vraag(m).catch(() => undefined);
    // Bij een fout de reden van Google loggen (enkel hun foutmelding, nooit de foto of de sleutel).
    if (r && !r.ok) console.error(`Gemini ${m} ${r.status}: ${(await r.clone().text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300)}`);
    return r;
  };
  const druk = (r: Response | undefined) => !r || r.status === 429 || r.status === 503;
  try {
    let res = await probeer(model);
    // Eén tweede poging met een ander model, enkel als het eerste overbelast is of te traag; daarna "probeer later".
    if (druk(res) && model !== RESERVE_MODEL) {
      console.error(`Gemini ${model} antwoordt ${res?.status ?? 'niet op tijd'}; tweede poging met ${RESERVE_MODEL}`);
      res = await probeer(RESERVE_MODEL);
    }
    if (!res || druk(res)) {
      await geefTerug(authorization);
      return antwoord({ fout: 'druk' }, 503);
    }
    if (!res.ok) {
      // Enkel de status loggen, nooit de foto of de sleutel.
      console.error(`Gemini antwoordt ${res.status}`);
      await geefTerug(authorization);
      return antwoord({ fout: res.status === 400 || res.status === 403 || res.status === 404 ? 'niet_ingesteld' : 'niet_bereikbaar' }, 502);
    }
    const data = await res.json();
    const tekst = data?.candidates?.[0]?.content?.parts?.find((p: { text?: string }) => typeof p?.text === 'string')?.text;
    if (typeof tekst !== 'string') return antwoord({ fout: 'geen_ticket' }, 422);
    let ticket: unknown;
    try {
      ticket = JSON.parse(tekst);
    } catch {
      return antwoord({ fout: 'geen_ticket' }, 422);
    }
    return antwoord({ ticket });
  } catch {
    await geefTerug(authorization);
    return antwoord({ fout: 'niet_bereikbaar' }, 504);
  }
});
