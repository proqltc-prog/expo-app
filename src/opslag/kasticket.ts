// WEEK-356: een kasticket laten lezen door de Supabase-functie kasticket (Google Gemini). Eén vraag per foto.
// De foto wordt niet bewaard: enkel in het geheugen verkleind en doorgestuurd.
import type { Taal } from '@/i18n';
import { alsTicketFout, leesKasticket, TICKET_MAX_ZIJDE, type TicketFout, type TicketRegel } from '@/lib/kasticket';
import { verklein, type Foto } from '@/opslag/receptFoto';
import { supabase, zorgVoorSessie } from '@/opslag/supabase';
import { statistiekVelden } from '@/lib/prijsstatistiek';
import { laadToestemming } from '@/opslag/prijsstatistiek';
import { ticketDag } from '@/lib/kasticketLijst';

export async function leesKasticketUitFoto(foto: Foto, taal: Taal): Promise<{ ok: true; regels: TicketRegel[]; dag: string } | { ok: false; fout: TicketFout }> {
  const sb = supabase();
  if (!sb) return { ok: false, fout: 'geen_verbinding' };
  let beeld: string | undefined;
  try {
    beeld = await verklein(foto, TICKET_MAX_ZIJDE);
  } catch {
    return { ok: false, fout: 'geen_foto' };
  }
  if (!beeld) return { ok: false, fout: 'geen_foto' };
  try {
    await zorgVoorSessie();
    // WEEK-359/361: enkel of de gebruiker toestemming gaf voor de anonieme prijsstatistieken; niets over het gezin.
    const extra = statistiekVelden(await laadToestemming());
    const { data, error } = await sb.functions.invoke<{ ticket?: unknown }>('kasticket', { body: { beeld, mime: 'image/jpeg', taal, ...extra } });
    if (error) {
      const ctx = (error as { context?: Response }).context;
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => undefined) : undefined;
      return { ok: false, fout: alsTicketFout((body as { fout?: unknown } | undefined)?.fout) };
    }
    const regels = leesKasticket(data?.ticket, taal);
    // WEEK-373: de dag van het ticket (of vandaag), om te zien wat die dag al via de boodschappenlijst in huis kwam.
    return regels ? { ok: true, regels, dag: ticketDag(data?.ticket, new Date()) } : { ok: false, fout: 'geen_ticket' };
  } catch {
    return { ok: false, fout: 'geen_verbinding' };
  }
}
