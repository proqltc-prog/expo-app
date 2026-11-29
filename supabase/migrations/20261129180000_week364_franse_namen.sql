-- WEEK-364: Franse, Engelse en korte namen herkennen, en een meervoud in elk woord ("cordons bleus" = cordon bleu),
-- zoals herkenIngredient() in de app. Voor de prijsstatistiek van de kastickets.
-- Terugdraaien: de rijen hieronder uit marktdata.winkelnaam verwijderen, ingredient_voor uit
-- 20261129150000_week360_limiet_herkenning.sql opnieuw aanmaken en ingredient_exact en ingredient_stam laten vallen.

insert into marktdata.winkelnaam (naam, code) values
  ('betterave', 'rode_biet'),
  ('betteraves', 'rode_biet'),
  ('ansjovis', 'ansjovis'),
  ('anchois', 'ansjovis'),
  ('frites', 'frieten_diepvries'),
  ('graines de potiron', 'pompoenpitten'),
  ('graines de courge ou potiron', 'pompoenpitten'),
  ('glace', 'roomijs'),
  ('glaces', 'roomijs'),
  ('ijs', 'roomijs'),
  ('fish stick', 'vissticks'),
  ('fish sticks', 'vissticks'),
  ('visstick', 'vissticks'),
  ('légumes asiatiques', 'wokgroenten'),
  ('légumes mexicains', 'mexicaanse_roerbakgroente'),
  ('vinaigre', 'wijnazijn'),
  ('azijn', 'wijnazijn'),
  ('oeufs', 'eieren'),
  ('oeuf', 'eieren'),
  ('champignons de paris', 'champignons')
on conflict (naam) do update set code = excluded.code;

-- Exacte naam: alle talen van de databank, dan winkel- en oude namen.
create or replace function marktdata.ingredient_exact(p_naam text) returns text
language sql stable set search_path = '' as $$
  select coalesce(
    (select i.code from public.ingredient_vertalingen v join public.ingredienten i on i.id = v.ingredient_id
       where lower(btrim(v.naam)) = p_naam order by i.code limit 1),
    (select w.code from marktdata.winkelnaam w where w.naam = p_naam))
$$;

-- Zelfde stam (enkel- of meervoud): alle talen van de databank, dan winkel- en oude namen.
create or replace function marktdata.ingredient_stam(p_sleutel text) returns text
language sql stable set search_path = '' as $$
  select case when coalesce(p_sleutel, '') = '' then null else coalesce(
    (select i.code from public.ingredient_vertalingen v join public.ingredienten i on i.id = v.ingredient_id
       where marktdata.stam_sleutel(v.naam) = p_sleutel order by i.code limit 1),
    (select w.code from marktdata.winkelnaam w where marktdata.stam_sleutel(w.naam) = p_sleutel order by w.naam limit 1)) end
$$;

-- Welk ingrediënt is dit? In dezelfde volgorde als herkenIngredient() in de app: exacte naam, stam, stam zonder -en
-- ("ajuinen" ↔ "ajuin", WEEK-360), en als laatste het meervoud in elk woord ("cordons bleus" = cordon bleu, WEEK-364).
create or replace function marktdata.ingredient_voor(p_naam text) returns text
language plpgsql stable set search_path = '' as $$
declare
  v_schoon text := lower(btrim(coalesce(p_naam, '')));
  v_enkelvoud text;
begin
  if v_schoon = '' then return null; end if;
  v_enkelvoud := regexp_replace(v_schoon, '([[:alpha:]]{3,})[sx]([^[:alnum:]]|$)', '\1\2', 'g');
  return coalesce(
    marktdata.ingredient_exact(v_schoon),
    marktdata.ingredient_stam(marktdata.stam_sleutel(v_schoon)),
    marktdata.ingredient_stam(marktdata.stam_sleutel(regexp_replace(v_schoon, 'en$', ''))),
    case when v_enkelvoud <> v_schoon then marktdata.ingredient_exact(v_enkelvoud) end,
    case when v_enkelvoud <> v_schoon then marktdata.ingredient_stam(marktdata.stam_sleutel(v_enkelvoud)) end);
end
$$;
