-- WEEK-387: één sterrenscore per gezin. Nieuwe soort "beoordeling" in gezin_items (elk lid mag ze geven of wijzigen,
-- zoals lijst, frigo en gekookt; de bestaande RLS-regels gelden). Oudere app-versies slaan een onbekende soort over.
-- Terugdraaien: dezelfde check zonder 'beoordeling' (eerst de rijen met soort 'beoordeling' verwijderen).
alter table public.gezin_items drop constraint gezin_items_soort_check;
alter table public.gezin_items add constraint gezin_items_soort_check
  check (soort = any (array['lijst'::text, 'frigo'::text, 'favoriet'::text, 'eigenRecept'::text, 'gekookt'::text, 'beoordeling'::text]));
