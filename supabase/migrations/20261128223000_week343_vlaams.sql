-- WEEK-343: Vlaams (winkel-Vlaams zoals Colruyt/Delhaize) in plaats van Nederlands in de Nederlandse teksten van de databank:
-- namen van ingrediënten, titels en bereidingsstappen van de gerechten. Eigen gerechten van gezinnen blijven ongemoeid.
-- Terugzetpunt: schema backup, tabellen week343_* (kopie vóór de wijziging).
-- Terugdraaien:
--   update public.ingredient_vertalingen v set naam = b.naam from backup.week343_ingredient_vertalingen b where v.ingredient_id = b.ingredient_id and v.taal = 'nl';
--   update public.recept_vertalingen v set titel = b.titel from backup.week343_recept_vertalingen b where v.recept_id = b.recept_id and v.taal = 'nl';
--   update public.recept_bereidingen v set stappen = b.stappen from backup.week343_recept_bereidingen b where v.recept_id = b.recept_id and v.taal = 'nl';
--   update public.bereidingsstap_vertalingen v set tekst = b.tekst from backup.week343_bereidingsstap_vertalingen b where v.recept_id = b.recept_id and v.volgnummer = b.volgnummer and v.taal = 'nl';

create schema if not exists backup;
revoke all on schema backup from anon, authenticated;
create table if not exists backup.week343_ingredient_vertalingen as select * from public.ingredient_vertalingen where taal = 'nl';
create table if not exists backup.week343_recept_vertalingen as select * from public.recept_vertalingen where taal = 'nl';
create table if not exists backup.week343_recept_bereidingen as select * from public.recept_bereidingen where taal = 'nl';
create table if not exists backup.week343_bereidingsstap_vertalingen as select * from public.bereidingsstap_vertalingen where taal = 'nl';

-- Eén functie met alle vervangingen, ook bruikbaar voor latere receptenbatches. Hoofdletter aan het begin blijft behouden.
create or replace function public.famenu_vlaams(t text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  paren text[][] := array[
    ['knoflook', 'look'],
    ['sperzieboontjes', 'boontjes'],
    ['sperziebonen', 'boontjes'],
    ['stamppotten', 'stoempen'],
    ['stamppot', 'stoemp'],
    ['taugé', 'sojascheuten'],
    ['doperwtjes', 'erwtjes'],
    ['doperwten', 'erwtjes'],
    ['kipdij', 'kippendij'],
    ['kipfilet', 'kippenfilet'],
    ['kipgehakt', 'kippengehakt'],
    ['hutspot', 'wortelstoemp'],
    ['witlof', 'witloof'],
    ['rundergehakt', 'rundsgehakt'],
    ['half-om-half gehakt', 'gemengd gehakt'],
    ['half-om-halfgehakt', 'gemengd gehakt'],
    ['winterpeen', 'wortelen'],
    ['koekenpan', 'pan'],
    ['hagelslag', 'chocoladekorrels'],
    ['zilvervliesrijst', 'volle rijst'],
    ['kun je', 'kan je']
  ];
  i int;
  van text; naar text;
begin
  if t is null then return null; end if;
  for i in 1 .. array_length(paren, 1) loop
    van := paren[i][1]; naar := paren[i][2];
    t := replace(t, van, naar);
    t := replace(t, upper(left(van, 1)) || substr(van, 2), upper(left(naar, 1)) || substr(naar, 2));
  end loop;
  -- Losse woorden (niet als deel van een ander woord).
  t := regexp_replace(t, '\mkwark\M', 'platte kaas', 'g');
  t := regexp_replace(t, '\mKwark\M', 'Platte kaas', 'g');
  t := regexp_replace(t, '\mpeen\M', 'wortel', 'g');
  t := regexp_replace(t, '\mPeen\M', 'Wortel', 'g');
  return t;
end $$;
revoke all on function public.famenu_vlaams(text) from public, anon, authenticated;

update public.ingredient_vertalingen set naam = public.famenu_vlaams(naam) where taal = 'nl' and naam is distinct from public.famenu_vlaams(naam);
update public.recept_vertalingen set titel = public.famenu_vlaams(titel) where taal = 'nl' and titel is distinct from public.famenu_vlaams(titel);
update public.recept_bereidingen set stappen = (select jsonb_agg(public.famenu_vlaams(s) order by n) from jsonb_array_elements_text(stappen) with ordinality as x(s, n))
  where taal = 'nl' and stappen::text is distinct from (select jsonb_agg(public.famenu_vlaams(s) order by n) from jsonb_array_elements_text(stappen) with ordinality as x(s, n))::text;
update public.bereidingsstap_vertalingen set tekst = public.famenu_vlaams(tekst) where taal = 'nl' and tekst is distinct from public.famenu_vlaams(tekst);

-- Het ingrediënt heet "groene boontjes" (niet "boontjes"): anders werden "sojaboontjes" als sperziebonen herkend.
update public.ingredient_vertalingen v set naam = 'groene boontjes' from public.ingredienten i where i.id = v.ingredient_id and i.code = 'sperziebonen' and v.taal = 'nl' and v.naam = 'boontjes';
