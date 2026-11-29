// WEEK-356: leest een kasticket met Google Gemini en geeft de gekochte producten terug (naam zoals op het ticket, een
// korte algemene productnaam in de taal van de app, aantal, gewicht of volume, en of het voeding is). De app toont ze
// in een nakijklijst; de gebruiker zet ze met één tik in In huis (src/lib/kasticket.ts).
// Beveiliging: zoals recept-foto. Enkel aangemelde gebruikers (ook anoniem), enkel JPEG/PNG/WebP tot ~2 MB, een
// tijdslimiet en een eigen limiet per gebruiker per dag (public.famenu_kasticket_tel). De foto wordt nergens bewaard.
// Instellen: hetzelfde geheim GEMINI_API_KEY (en eventueel GEMINI_MODEL) als recept-foto.
// WEEK-359: enkel met toestemming (body.statistiek) bewaart de functie anoniem winkel, dag, postcode van het gezin en
// producten met prijs (public.famenu_prijsstatistiek_bewaar). Nooit: gebruiker, gezin, uur, klantenkaart, betaalgegevens, foto.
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

const KETENS = ['Colruyt', 'Delhaize', 'Aldi', 'Lidl', 'Carrefour', 'Albert Heijn', 'Jumbo', 'Okay', 'Spar', 'Intermarché', 'Cora', 'Match', 'Bio-Planet', 'Kruidvat', 'Action'];
const TAALNAAM: Record<string, string> = { nl: 'Nederlands (Vlaams)', fr: 'Frans', de: 'Duits', en: 'Engels' };
const TALEN_NAAM = (taal: string) => TAALNAAM[taal] ?? TAALNAAM.nl;

const opdracht = (taal: string) => `Je krijgt een foto van een kasticket van een supermarkt of winkel.
Geef elk gekocht product van het ticket, in de volgorde van het ticket. Verzin niets.
Laat weg: totalen, subtotalen, kortingen, btw, betaling, wisselgeld, statiegeld/leeggoed, zakjes, klantenkaart, punten.
Geef NOOIT: kaartnummers, klantenkaartnummers, namen van personen, het uur, het ticketnummer.
Over de winkel:
- winkelketen: een van ${KETENS.join(', ')}; anders "andere".
- winkelGemeente: de gemeente van de winkel zoals op het ticket; anders null.
- winkelPostcode: de postcode van de winkel (4 cijfers) als die op het ticket staat; anders null.
- datum: de dag van aankoop als YYYY-MM-DD; anders null.
Per product:
- tekst: de regel precies zoals op het ticket (afkortingen mogen blijven).
- product: een korte algemene productnaam in het ${TALEN_NAAM(taal)}, zonder merk, zonder verpakking, enkelvoud of zoals in de winkel
  (bv. "melk", "kippenfilet", "bananen", "volkorenbrood", "wc-papier"). Weet je niet wat het is, neem dan de tekst van het ticket.
- aantal: hoeveel stuks, enkel als het op het ticket staat (bv. "2x" of "2 x 1,09"); anders null. Verzin geen aantal.
- hoeveelheid en eenheid: het gewicht of volume van één stuk, enkel als het op het ticket staat (bv. "MELK 1L 2x" wordt aantal 2, 1000 en "ml";
  gewogen "0,532 kg" wordt aantal 1, 532 en "g"); anders null.
- voeding: true voor eten en drinken, false voor al de rest (poetsmiddelen, verzorging, papier, huisdieren...).
- prijs: het bedrag van die regel in euro (wat je voor die regel betaalt, na een korting op diezelfde regel); anders null.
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
          prijs: { type: 'NUMBER', nullable: true },
          afdeling: {
            type: 'STRING',
            enum: ['groenten-fruit', 'vlees-vis', 'zuivel-eieren', 'brood', 'droge-voeding', 'conserven-sauzen', 'diepvries', 'dranken', 'overig'],
          },
        },
        required: ['tekst', 'product', 'aantal', 'hoeveelheid', 'eenheid', 'voeding', 'prijs', 'afdeling'],
        propertyOrdering: ['tekst', 'product', 'aantal', 'hoeveelheid', 'eenheid', 'voeding', 'prijs', 'afdeling'],
      },
    },
    winkelketen: { type: 'STRING', enum: [...KETENS, 'andere'] },
    winkelGemeente: { type: 'STRING', nullable: true },
    winkelPostcode: { type: 'STRING', nullable: true },
    datum: { type: 'STRING', nullable: true },
  },
  required: ['gevonden', 'winkel', 'producten', 'winkelketen', 'winkelGemeente', 'winkelPostcode', 'datum'],
  propertyOrdering: ['gevonden', 'winkel', 'winkelketen', 'winkelGemeente', 'winkelPostcode', 'datum', 'producten'],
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

/**
 * De gebruiker uit het aanmeldtoken. Supabase controleert de handtekening al vóór deze functie draait (verify_jwt),
 * dus het "sub"-veld is te vertrouwen. Undefined als het token onleesbaar is.
 */
function gebruikerVan(authorization: string): string | undefined {
  try {
    const deel = authorization.slice('Bearer '.length).split('.')[1] ?? '';
    const json = JSON.parse(atob(deel.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(deel.length / 4) * 4, '=')));
    return typeof json?.sub === 'string' && /^[0-9a-f-]{36}$/i.test(json.sub) ? json.sub : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Geeft een poging terug die mislukte door Google (overbelast of onbereikbaar): die telt niet voor de daglimiet.
 * WEEK-360: enkel deze functie mag dat (met de service-sleutel), zodat een gebruiker zijn limiet niet zelf kan terugzetten.
 */
async function geefTerug(authorization: string): Promise<void> {
  const sleutel = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const gebruiker = gebruikerVan(authorization);
  if (!sleutel || !gebruiker) return;
  await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/famenu_kasticket_terug`, {
    method: 'POST',
    headers: { apikey: sleutel, Authorization: `Bearer ${sleutel}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_gebruiker: gebruiker }),
  }).catch(() => undefined);
}

type Product = { product?: unknown; aantal?: unknown; hoeveelheid?: unknown; eenheid?: unknown; prijs?: unknown; afdeling?: unknown };
const getal = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
const FACTOR: Record<string, [number, 'g' | 'ml']> = { g: [1, 'g'], gr: [1, 'g'], kg: [1000, 'g'], ml: [1, 'ml'], cl: [10, 'ml'], l: [1000, 'ml'] };

/**
 * WEEK-359: bewaart het ticket anoniem voor de prijsstatistieken (enkel met toestemming). Neemt enkel toegelaten velden
 * over; de databankfunctie controleert en begrenst opnieuw. Een fout houdt het lezen van het ticket niet tegen.
 */
async function bewaarStatistiek(ticket: Record<string, unknown>, postcode: unknown): Promise<void> {
  const sleutel = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!sleutel || ticket.gevonden === false || !Array.isArray(ticket.producten)) return;
  const tekst = (x: unknown, max: number) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : undefined);
  const lijnen = (ticket.producten as Product[]).slice(0, 80).map((p) => {
    const aantal = getal(p.aantal);
    const f = typeof p.eenheid === 'string' ? FACTOR[p.eenheid.trim().toLowerCase()] : undefined;
    const perStuk = getal(p.hoeveelheid);
    return {
      product: tekst(p.product, 80),
      afdeling: tekst(p.afdeling, 30),
      aantal,
      ...(f && perStuk && perStuk > 0 ? { hoeveelheid: Math.round(perStuk * f[0] * (aantal ?? 1)), eenheid: f[1] } : {}),
      prijs: getal(p.prijs),
    };
  });
  const invoer = {
    dag: tekst(ticket.datum, 10),
    winkelketen: tekst(ticket.winkelketen, 40),
    winkel_gemeente: tekst(ticket.winkelGemeente, 60),
    winkel_postcode: tekst(ticket.winkelPostcode, 4),
    gezin_postcode: typeof postcode === 'string' && /^[1-9][0-9]{3}$/.test(postcode) ? postcode : undefined,
    lijnen,
  };
  await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/famenu_prijsstatistiek_bewaar`, {
    method: 'POST',
    headers: { apikey: sleutel, Authorization: `Bearer ${sleutel}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p: invoer }),
  })
    .then((r) => (r.ok ? undefined : console.error(`Prijsstatistiek niet bewaard: ${r.status}`)))
    .catch(() => console.error('Prijsstatistiek niet bewaard'));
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
  // WEEK-359: enkel aanwezig als de gebruiker toestemming gaf; bevat hoogstens de postcode van het gezin.
  let statistiek: { postcode?: unknown } | undefined;
  try {
    const body = await req.json();
    if (body?.statistiek && typeof body.statistiek === 'object') statistiek = body.statistiek;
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
    if (statistiek && ticket && typeof ticket === 'object') await bewaarStatistiek(ticket as Record<string, unknown>, statistiek.postcode);
    return antwoord({ ticket });
  } catch {
    await geefTerug(authorization);
    return antwoord({ fout: 'niet_bereikbaar' }, 504);
  }
});
