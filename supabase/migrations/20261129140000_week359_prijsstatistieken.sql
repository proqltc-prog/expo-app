-- WEEK-359: anonieme prijsstatistieken uit kastickets (enkel met toestemming van de gebruiker).
-- Bewaard: winkelketen, gemeente en provincie van de winkel, postcode van het gezin, dag van aankoop, en per product
-- naam, ingrediëntcode, afdeling, aantal, gewicht/volume, prijs en prijs per kg of liter.
-- NOOIT bewaard: gebruiker, gezinsruimte, leden of een verwijzing ernaar; uur, ticketnummer, kassier, klantenkaart,
-- betaalgegevens, de foto. Elk ticket krijgt een willekeurig nummer, zonder koppeling met andere tickets.
-- Eigen schema, niet bereikbaar via de API; enkel de Supabase-functie kasticket schrijft (service_role).
-- Terugdraaien: drop function public.famenu_prijsstatistiek_bewaar(jsonb); drop schema marktdata cascade;

create schema if not exists marktdata;
revoke all on schema marktdata from public, anon, authenticated;

create table marktdata.kasticket (
  id uuid primary key default gen_random_uuid(),
  dag date not null,
  winkelketen text not null,
  winkel_gemeente text,
  winkel_postcode text check (winkel_postcode ~ '^[0-9]{4}$'),
  winkel_provincie text,
  gezin_postcode text check (gezin_postcode ~ '^[0-9]{4}$'),
  -- enkel de maand waarin het ticket bewaard werd (geen tijdstip), voor opruimen en controle
  bewaard_maand date not null default date_trunc('month', current_date)::date
);

create table marktdata.kasticket_lijn (
  ticket_id uuid not null references marktdata.kasticket (id) on delete cascade,
  volgnummer int not null,
  product text not null check (char_length(product) between 1 and 80),
  ingredient_code text,
  afdeling text,
  aantal int check (aantal between 1 and 50),
  hoeveelheid numeric check (hoeveelheid > 0 and hoeveelheid <= 50000),
  eenheid text check (eenheid in ('g', 'ml')),
  prijs numeric check (prijs >= -1000 and prijs <= 1000),
  prijs_per_kg_l numeric,
  primary key (ticket_id, volgnummer)
);

alter table marktdata.kasticket enable row level security;
alter table marktdata.kasticket_lijn enable row level security;
revoke all on all tables in schema marktdata from public, anon, authenticated;

-- Provincie uit een Belgische postcode.
create or replace function marktdata.provincie(p text) returns text
language sql immutable set search_path = '' as $$
  select case
    when p !~ '^[0-9]{4}$' then null
    when p::int between 1000 and 1299 then 'Brussel'
    when p::int between 1300 and 1499 then 'Waals-Brabant'
    when p::int between 1500 and 1999 then 'Vlaams-Brabant'
    when p::int between 2000 and 2999 then 'Antwerpen'
    when p::int between 3000 and 3499 then 'Vlaams-Brabant'
    when p::int between 3500 and 3999 then 'Limburg'
    when p::int between 4000 and 4999 then 'Luik'
    when p::int between 5000 and 5999 then 'Namen'
    when p::int between 6000 and 6599 then 'Henegouwen'
    when p::int between 6600 and 6999 then 'Luxemburg'
    when p::int between 7000 and 7999 then 'Henegouwen'
    when p::int between 8000 and 8999 then 'West-Vlaanderen'
    when p::int between 9000 and 9999 then 'Oost-Vlaanderen'
  end
$$;

-- Bewaart één ticket. Enkel voor de service_role (de Supabase-functie kasticket), nooit voor gebruikers.
-- Neemt enkel de toegelaten velden over; al de rest in de invoer wordt genegeerd.
create or replace function public.famenu_prijsstatistiek_bewaar(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  nieuw uuid;
  dag date;
  wp text := nullif(p ->> 'winkel_postcode', '');
  gp text := nullif(p ->> 'gezin_postcode', '');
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
  -- Een onmogelijke datum (toekomst of ouder dan een jaar): de dag van vandaag.
  if dag is null or dag > current_date or dag < current_date - 365 then dag := current_date; end if;
  if wp is not null and wp !~ '^[0-9]{4}$' then wp := null; end if;
  if gp is not null and gp !~ '^[0-9]{4}$' then gp := null; end if;
  insert into marktdata.kasticket (dag, winkelketen, winkel_gemeente, winkel_postcode, winkel_provincie, gezin_postcode)
  values (dag, left(coalesce(nullif(p ->> 'winkelketen', ''), 'andere'), 40), left(nullif(p ->> 'winkel_gemeente', ''), 60), wp,
          marktdata.provincie(coalesce(wp, gp)), gp)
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
revoke all on function public.famenu_prijsstatistiek_bewaar(jsonb) from public, anon, authenticated;
grant execute on function public.famenu_prijsstatistiek_bewaar(jsonb) to service_role;

-- De ingrediëntcode zoekt de databank zelf op de productnaam (exacte naam in een van de talen), zodat de app niets
-- hoeft mee te sturen en de functie enkel het antwoord van Gemini gebruikt.
-- (parameter p_naam: een parameter "naam" zou verward worden met de kolom v.naam)
create or replace function marktdata.ingredient_voor(p_naam text) returns text
language sql stable set search_path = '' as $$
  select i.code from public.ingredient_vertalingen v join public.ingredienten i on i.id = v.ingredient_id
  where lower(btrim(v.naam)) = lower(btrim(p_naam)) limit 1
$$;
create or replace function marktdata.vul_ingredient() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.ingredient_code is null then new.ingredient_code := marktdata.ingredient_voor(new.product); end if;
  return new;
end
$$;
create or replace trigger kasticket_lijn_ingredient
  before insert on marktdata.kasticket_lijn
  for each row execute function marktdata.vul_ingredient();

-- Bewaartermijn: 3 jaar (privacybeleid versie 7); oudere tickets worden bij elk nieuw ticket gewist.
create or replace function marktdata.ruim_op() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from marktdata.kasticket where bewaard_maand < (date_trunc('month', current_date) - interval '3 years')::date;
  return new;
end
$$;
create or replace trigger kasticket_bewaartermijn
  after insert on marktdata.kasticket
  for each statement execute function marktdata.ruim_op();
