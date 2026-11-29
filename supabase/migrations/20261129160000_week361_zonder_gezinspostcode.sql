-- WEEK-361: de prijsstatistiek bewaart geen postcode van het gezin meer (dataminimalisatie, GDPR). De plaats van de winkel
-- (gemeente, postcode, provincie) staat op het kasticket; de woonplaats van de klant is voor prijsstatistieken niet nodig.
-- Bij het uitvoeren stonden er 0 kastickets in marktdata.kasticket: er gaan geen gegevens verloren.
-- Een gezin_postcode in de invoer (oudere versie van de functie kasticket) wordt genegeerd.
-- Terugdraaien: alter table marktdata.kasticket add column gezin_postcode text; en famenu_prijsstatistiek_bewaar uit
-- 20261129140000_week359_prijsstatistieken.sql opnieuw aanmaken.

create or replace function public.famenu_prijsstatistiek_bewaar(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  nieuw uuid;
  dag date;
  wp text := nullif(p ->> 'winkel_postcode', '');
  lijn jsonb;
  n int := 0;
  h numeric;
  e text;
  pr numeric;
begin
  begin
    dag := (p ->> 'dag')::date;
  exception when others then
    dag := null;
  end;
  if dag is null or dag > current_date or dag < current_date - 365 then dag := current_date; end if;
  if wp is not null and wp !~ '^[0-9]{4}$' then wp := null; end if;
  insert into marktdata.kasticket (dag, winkelketen, winkel_gemeente, winkel_postcode, winkel_provincie)
  values (dag, left(coalesce(nullif(p ->> 'winkelketen', ''), 'andere'), 40), left(nullif(p ->> 'winkel_gemeente', ''), 60), wp,
          marktdata.provincie(wp))
  returning id into nieuw;
  for lijn in select * from jsonb_array_elements(coalesce(p -> 'lijnen', '[]'::jsonb)) loop
    n := n + 1;
    exit when n > 80;
    h := case when jsonb_typeof(lijn -> 'hoeveelheid') = 'number' then (lijn ->> 'hoeveelheid')::numeric end;
    e := case when lijn ->> 'eenheid' in ('g', 'ml') then lijn ->> 'eenheid' end;
    pr := case when jsonb_typeof(lijn -> 'prijs') = 'number' and abs((lijn ->> 'prijs')::numeric) <= 1000 then round((lijn ->> 'prijs')::numeric, 2) end;
    if h is not null and (h <= 0 or h > 50000 or e is null) then h := null; e := null; end if;
    if coalesce(btrim(lijn ->> 'product'), '') = '' then continue; end if;
    insert into marktdata.kasticket_lijn (ticket_id, volgnummer, product, ingredient_code, afdeling, aantal, hoeveelheid, eenheid, prijs, prijs_per_kg_l)
    values (nieuw, n, left(btrim(lijn ->> 'product'), 80), left(nullif(lijn ->> 'ingredient_code', ''), 60), left(nullif(lijn ->> 'afdeling', ''), 30),
            case when jsonb_typeof(lijn -> 'aantal') = 'number' and (lijn ->> 'aantal')::numeric between 1 and 50 then (lijn ->> 'aantal')::numeric::int end,
            h, e, pr,
            case when h is not null and pr is not null and pr > 0 then round(pr / (h / 1000), 2) end);
  end loop;
  return nieuw;
end
$$;

alter table marktdata.kasticket drop column if exists gezin_postcode;
