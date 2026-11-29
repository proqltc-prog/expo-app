-- WEEK-351: gerechten met dezelfde naam.
-- 1. Echte dubbel weg: recept 383 is hetzelfde Allerhande-recept (R-R1200422, ah.be) als 275 (ah.nl), met dezelfde
--    ingrediënten. 275 blijft (stijl italiaans). Vertalingen, ingrediënten en stappen gaan mee (on delete cascade).
--    Geen enkel gezin verwees naar 383 (gezin_items en gezin_documenten nagekeken), 0 beoordelingen.
-- 2. Verschillende recepten met dezelfde naam krijgen een naam die het verschil toont, in 4 talen:
--    312 (AH, zelfgemaakte currypasta), 638 (Delhaize, snel, peultjes), 688 (Colruyt, aubergine), 334 (Japans recept).
-- 3. data_versie recepten +1, zodat de app de recepten opnieuw ophaalt.
-- Reservekopie: backup.week351_* (recept 383 met alles wat erbij hoort, en de oude titels).
-- Terugdraaien: rijen uit backup.week351_* terugzetten (eerst recepten, dan de rest), titels uit
-- backup.week351_recept_vertalingen terugzetten, en data_versie recepten opnieuw +1.

delete from public.recepten where id = 383;

update public.recept_vertalingen v set titel = n.titel
from (values
  (312, 'nl', 'Thaise groene curry met kip en zelfgemaakte currypasta'),
  (312, 'en', 'Thai green chicken curry with homemade curry paste'),
  (312, 'fr', 'Curry vert thaï au poulet et pâte de curry maison'),
  (312, 'de', 'Grünes Thai-Curry mit Hähnchen und selbstgemachter Currypaste'),
  (638, 'nl', 'Snelle Thaise groene curry met kip en peultjes'),
  (638, 'en', 'Quick Thai green chicken curry with mangetout'),
  (638, 'fr', 'Curry vert thaï express au poulet et pois mange-tout'),
  (638, 'de', 'Schnelles grünes Thai-Curry mit Hähnchen und Zuckerschoten'),
  (688, 'nl', 'Thaise groene curry met kip en aubergine'),
  (688, 'en', 'Thai green chicken curry with aubergine'),
  (688, 'fr', 'Curry vert thaï au poulet et aubergine'),
  (688, 'de', 'Grünes Thai-Curry mit Hähnchen und Aubergine'),
  (334, 'nl', 'Japanse kip teriyaki'),
  (334, 'en', 'Japanese chicken teriyaki'),
  (334, 'fr', 'Poulet teriyaki japonais'),
  (334, 'de', 'Japanisches Hähnchen-Teriyaki')
) as n(recept_id, taal, titel)
where v.recept_id = n.recept_id and v.taal = n.taal;

update public.data_versie set versie = versie + 1 where naam = 'recepten';
