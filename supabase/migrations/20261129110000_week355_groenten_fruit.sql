-- WEEK-355: meer groenten en fruit (17 nieuw), en koolrabi met zijn juiste Vlaamse naam.
-- "koolraap" (code koolraap) is in de vertalingen en in recept 305 kohlrabi / chou-rave: de Nederlandse naam wordt
-- "koolrabi" (koolraap is een andere groente). De oude naam blijft in de app herkend (OUDE_NAMEN). Eigen gerechten van
-- gezinnen (gezin_items) worden niet aangeraakt. Eerst een back-up van alles wat wijzigt.

create table if not exists backup.week355_ingredient_vertalingen as
  select v.* from public.ingredient_vertalingen v join public.ingredienten i on i.id = v.ingredient_id where i.code = 'koolraap';
create table if not exists backup.week355_recept_vertalingen as
  select * from public.recept_vertalingen where recept_id = 305;
create table if not exists backup.week355_recept_bereidingen as
  select * from public.recept_bereidingen where recept_id = 305;
create table if not exists backup.week355_bereidingsstap_vertalingen as
  select * from public.bereidingsstap_vertalingen where recept_id = 305;

update public.ingredient_vertalingen v set naam = 'koolrabi'
  from public.ingredienten i where i.id = v.ingredient_id and i.code = 'koolraap' and v.taal = 'nl';
update public.recept_vertalingen set titel = replace(replace(titel, 'koolraap', 'koolrabi'), 'Koolraap', 'Koolrabi')
  where recept_id = 305 and taal = 'nl';
update public.recept_bereidingen set stappen = replace(replace(stappen::text, 'koolraap', 'koolrabi'), 'Koolraap', 'Koolrabi')::jsonb
  where recept_id = 305 and taal = 'nl';
update public.bereidingsstap_vertalingen set tekst = replace(replace(tekst, 'koolraap', 'koolrabi'), 'Koolraap', 'Koolrabi')
  where recept_id = 305 and taal = 'nl';

-- De nieuwe ingrediënten (beheer, nagekeken). Geen EU-allergenen (kokosnoot is geen noot volgens de EU-lijst).
with nieuw(code, categorie, eenheid, nl, fr, de, en) as (values
  ('clementine',       'fruit',   'stuk', 'clementine',       'clémentine',             'Clementine',              'clementine'),
  ('perzik',           'fruit',   'stuk', 'perzik',           'pêche',                  'Pfirsich',                'peach'),
  ('kaki',             'fruit',   'stuk', 'kaki',             'kaki',                   'Kaki',                    'persimmon'),
  ('verse_veenbessen', 'fruit',   'g',    'verse veenbessen', 'canneberges fraîches',   'frische Cranberrys',      'fresh cranberries'),
  ('kokosnoot',        'fruit',   'stuk', 'kokosnoot',        'noix de coco',           'Kokosnuss',               'coconut'),
  ('physalis',         'fruit',   'g',    'physalis',         'physalis',               'Physalis',                'physalis'),
  ('zwarte_bessen',    'fruit',   'g',    'zwarte bessen',    'cassis',                 'Schwarze Johannisbeeren', 'blackcurrants'),
  ('kruisbessen',      'fruit',   'g',    'kruisbessen',      'groseilles à maquereau', 'Stachelbeeren',           'gooseberries'),
  ('okra',             'groente', 'g',    'okra',             'gombo',                  'Okra',                    'okra'),
  ('postelein',        'groente', 'g',    'postelein',        'pourpier',               'Portulak',                'purslane'),
  ('topinamboer',      'groente', 'g',    'topinamboer',      'topinambour',            'Topinambur',              'Jerusalem artichoke'),
  ('snijbiet',         'groente', 'g',    'snijbiet',         'blettes',                'Mangold',                 'Swiss chard'),
  ('palmkool',         'groente', 'g',    'palmkool',         'chou noir',              'Schwarzkohl',             'cavolo nero'),
  ('minimais',         'groente', 'g',    'minimaïs',         'mini-maïs',              'Mini-Mais',               'baby corn'),
  ('sugarsnaps',       'groente', 'g',    'sugarsnaps',       'pois sugar snap',        'Zuckererbsen',            'sugar snap peas'),
  ('spaghettipompoen', 'groente', 'stuk', 'spaghettipompoen', 'courge spaghetti',       'Spaghettikürbis',         'spaghetti squash'),
  ('hopscheuten',      'groente', 'g',    'hopscheuten',      'jets de houblon',        'Hopfensprossen',          'hop shoots')
), ingevoegd as (
  insert into public.ingredienten (code, categorie, eenheid, soort, allergenen, herkomst, nagekeken)
  select code, categorie, eenheid, 'vegetarisch', '{}', 'beheer', true from nieuw
  on conflict (code) do nothing
  returning id, code
)
insert into public.ingredient_vertalingen (ingredient_id, taal, naam)
select g.id, t.taal, t.naam
from ingevoegd g join nieuw n on n.code = g.code
cross join lateral (values ('nl', n.nl), ('fr', n.fr), ('de', n.de), ('en', n.en)) as t(taal, naam);
