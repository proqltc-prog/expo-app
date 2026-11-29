-- WEEK-360: twee bugfixes in de databank.
--
-- 1. De daglimiet van de kastickets kon een gebruiker zelf terugzetten door famenu_kasticket_terug() rechtstreeks op te
--    roepen. Nu kan enkel de Supabase-functie kasticket (service role) een poging teruggeven, voor de gebruiker uit het
--    gecontroleerde aanmeldtoken.
-- 2. Prijsstatistiek: een kasticketlijn kreeg enkel een ingrediëntcode bij exact dezelfde naam. Nu ook bij enkel- of
--    meervoud (dezelfde stamregels als de app, src/lib/stam.ts) en bij de winkelnamen en oude namen van de app
--    (src/data/ingredienten.ts: OUDE_NAMEN en WINKELNAMEN; de test winkelnamen360 bewaakt dat ze hier ook staan).
--
-- Terugdraaien:
--   drop function public.famenu_kasticket_terug(uuid);
--   en de functie famenu_kasticket_terug() uit 20261129120000_week356_kasticket.sql opnieuw aanmaken;
--   drop function marktdata.ingredient_voor(text); drop function marktdata.stam_sleutel(text); drop function marktdata.stam(text);
--   drop table marktdata.winkelnaam; en ingredient_voor uit 20261129140000_week359_prijsstatistieken.sql opnieuw aanmaken.

-- 1. Teruggeven enkel via de functie.
drop function if exists public.famenu_kasticket_terug();
create function public.famenu_kasticket_terug(p_gebruiker uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_gebruiker is null then return; end if;
  update public.kasticket_gebruik set aantal = greatest(aantal - 1, 0)
  where gebruiker = p_gebruiker and dag = current_date;
end
$$;
revoke all on function public.famenu_kasticket_terug(uuid) from public, anon, authenticated;
grant execute on function public.famenu_kasticket_terug(uuid) to service_role;

-- 2. Herkenning zoals in de app.
create table if not exists marktdata.winkelnaam (
  naam text primary key,
  code text not null
);
alter table marktdata.winkelnaam enable row level security;
insert into marktdata.winkelnaam (naam, code) values
  ('knoflook', 'knoflook'),
  ('knoflookpoeder', 'knoflookpoeder'),
  ('zuivelspread knoflook en kruiden', 'zuivelspread_knoflook'),
  ('sperziebonen', 'sperziebonen'),
  ('doperwten', 'doperwten'),
  ('kipfilet', 'kipfilet'),
  ('gerookte kipfilet', 'gerookte_kip'),
  ('kipgehakt', 'kipgehakt'),
  ('kwark', 'kwark'),
  ('plantaardige kwark', 'kwark_plantaardig'),
  ('rundergehakt', 'rundergehakt'),
  ('taugé', 'tauge'),
  ('zilvervliesrijst', 'volkorenrijst'),
  ('witlof', 'witlof'),
  ('hagelslag', 'hagelslag'),
  ('koolraap', 'koolraap'),
  ('grapefruit', 'pompelmoes'),
  ('braambessen', 'braam'),
  ('knolselder', 'knolselderij'),
  ('raap', 'raapje'),
  ('butternut', 'butternut'),
  ('jalapeño', 'jalapeno'),
  ('appelsien', 'sinaasappel'),
  ('prinsessenbonen', 'sperziebonen'),
  ('cherrytomaatjes', 'kerstomaten'),
  ('cherrytomaten', 'kerstomaten'),
  ('aardpeer', 'topinamboer'),
  ('sharonfruit', 'kaki'),
  ('cranberry', 'verse_veenbessen'),
  ('cranberries', 'verse_veenbessen'),
  ('ajuin', 'ui'),
  ('patatten', 'aardappel'),
  ('selder', 'selderij'),
  ('blauwe bessen', 'bosbessen'),
  ('boontjes', 'sperziebonen'),
  ('kippenwit', 'kipfilet'),
  ('boerenboter', 'boter'),
  ('gemalen vlees', 'gehakt'),
  ('piccalilly', 'pickles'),
  ('rundsgebraad', 'rosbief'),
  ('kaas', 'kaas_geraspt'),
  ('geraspte kaas', 'kaas_geraspt'),
  ('boon', 'sperziebonen'),
  ('bonen', 'sperziebonen'),
  ('erwten', 'doperwten'),
  ('druif', 'druiven'),
  ('friet', 'frieten_diepvries'),
  ('frieten', 'frieten_diepvries'),
  ('frietjes', 'frieten_diepvries'),
  ('broodje', 'sandwiches'),
  ('broodjes', 'sandwiches'),
  ('kip', 'kipfilet'),
  ('kippen', 'kipfilet')
on conflict (naam) do update set code = excluded.code;

-- De stam van één woord: zoals stam() in src/lib/stam.ts.
create or replace function marktdata.stam(p_woord text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
    case when length(p_woord) >= 5 then regexp_replace(p_woord, '(eren|en|es|s|n|e|x)$', '') else p_woord end,
    '([aeiou])\1', '\1', 'g')
$$;

-- Een sleutel voor een hele naam: kleine letters, zonder accenten, elk woord tot zijn stam (zoals stamSleutel()).
create or replace function marktdata.stam_sleutel(p_tekst text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(string_agg(marktdata.stam(w), ' ' order by n), '')
  from regexp_split_to_table(
    translate(lower(coalesce(p_tekst, '')), 'àáâäãåèéêëìíîïòóôöõùúûüýÿñç', 'aaaaaaeeeeiiiiooooouuuuyync'),
    '[^[:alnum:]]+') with ordinality as t(w, n)
  where w <> ''
$$;

-- Welk ingrediënt is dit? Eerst de exacte naam (alle talen, dan winkel- en oude namen), dan enkel- of meervoud,
-- dan een meervoud op -en van een woord dat zelf op -n eindigt ("ajuinen" ↔ "ajuin"), zoals herkenIngredient().
create or replace function marktdata.ingredient_voor(p_naam text) returns text
language plpgsql stable set search_path = '' as $$
declare
  v_schoon text := lower(btrim(coalesce(p_naam, '')));
  v_sleutel text;
  v_code text;
begin
  if v_schoon = '' then return null; end if;
  select i.code into v_code from public.ingredient_vertalingen v join public.ingredienten i on i.id = v.ingredient_id
    where lower(btrim(v.naam)) = v_schoon order by i.code limit 1;
  if v_code is not null then return v_code; end if;
  select w.code into v_code from marktdata.winkelnaam w where w.naam = v_schoon;
  if v_code is not null then return v_code; end if;
  foreach v_sleutel in array array[marktdata.stam_sleutel(v_schoon), marktdata.stam_sleutel(regexp_replace(v_schoon, 'en$', ''))] loop
    if v_sleutel = '' then continue; end if;
    select i.code into v_code from public.ingredient_vertalingen v join public.ingredienten i on i.id = v.ingredient_id
      where marktdata.stam_sleutel(v.naam) = v_sleutel order by i.code limit 1;
    if v_code is not null then return v_code; end if;
    select w.code into v_code from marktdata.winkelnaam w where marktdata.stam_sleutel(w.naam) = v_sleutel order by w.naam limit 1;
    if v_code is not null then return v_code; end if;
  end loop;
  return null;
end
$$;
