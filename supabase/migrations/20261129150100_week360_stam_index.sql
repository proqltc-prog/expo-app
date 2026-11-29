-- WEEK-360: snel opzoeken op stam (marktdata.ingredient_voor). Zonder index rekent elke kasticketlijn de stam van alle
-- ingrediëntnamen opnieuw uit (~0,3 s per onbekend product). Enkel indexen, geen gegevens gewijzigd.
-- Terugdraaien: drop index public.ingredient_vertalingen_stam_idx; drop index marktdata.winkelnaam_stam_idx;
create index if not exists ingredient_vertalingen_stam_idx on public.ingredient_vertalingen (marktdata.stam_sleutel(naam));
create index if not exists winkelnaam_stam_idx on marktdata.winkelnaam (marktdata.stam_sleutel(naam));
