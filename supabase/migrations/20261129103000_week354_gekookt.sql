-- WEEK-354: kookgeschiedenis van het gezin. Nieuwe soort "gekookt" in gezin_items (elk lid mag ze aanvullen,
-- zoals lijst en frigo; de bestaande RLS-regels gelden). Oudere app-versies slaan een onbekende soort over.
alter table public.gezin_items drop constraint gezin_items_soort_check;
alter table public.gezin_items add constraint gezin_items_soort_check
  check (soort = any (array['lijst'::text, 'frigo'::text, 'favoriet'::text, 'eigenRecept'::text, 'gekookt'::text]));
