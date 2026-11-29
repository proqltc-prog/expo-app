-- WEEK-358: 101 courante producten (Vlaamse namen, 4 talen, categorie, eenheid, allergenen) en vier verbeterde vertalingen.
-- Verbeterd: pruimen (en) plums i.p.v. prunes; rijstpapier (fr) feuilles de riz i.p.v. galettes de riz;
-- scampi (de) Scampi i.p.v. Garnelen (dubbel met garnalen). Eerst een back-up van de vertalingen die wijzigen.
-- Bestaande recepten en eigen gerechten van gezinnen worden niet aangeraakt.

create table if not exists backup.week358_ingredient_vertalingen as
  select v.* from public.ingredient_vertalingen v join public.ingredienten i on i.id = v.ingredient_id
  where i.code in ('pruimen', 'rijstpapier', 'scampi');

update public.ingredient_vertalingen v set naam = 'plums'
  from public.ingredienten i where i.id = v.ingredient_id and i.code = 'pruimen' and v.taal = 'en';
update public.ingredient_vertalingen v set naam = 'feuilles de riz'
  from public.ingredienten i where i.id = v.ingredient_id and i.code = 'rijstpapier' and v.taal = 'fr';
update public.ingredient_vertalingen v set naam = 'Scampi'
  from public.ingredienten i where i.id = v.ingredient_id and i.code = 'scampi' and v.taal = 'de';

with nieuw(code, categorie, eenheid, allergenen, nl, fr, de, en) as (values
  ('halfvolle_melk', 'zuivel', 'ml', '{melk}'::text[], 'halfvolle melk', 'lait demi-écrémé', 'fettarme Milch', 'semi-skimmed milk'),
  ('magere_melk', 'zuivel', 'ml', '{melk}'::text[], 'magere melk', 'lait écrémé', 'Magermilch', 'skimmed milk'),
  ('chocomelk', 'zuivel', 'ml', '{melk}'::text[], 'chocomelk', 'lait chocolaté', 'Kakaomilch', 'chocolate milk'),
  ('sojadrink', 'eiwit', 'ml', '{soja}'::text[], 'sojadrink', 'boisson au soja', 'Sojadrink', 'soy drink'),
  ('rijstdrink', 'overig', 'ml', '{}'::text[], 'rijstdrink', 'boisson au riz', 'Reisdrink', 'rice drink'),
  ('drinkyoghurt', 'zuivel', 'ml', '{melk}'::text[], 'drinkyoghurt', 'yaourt à boire', 'Trinkjoghurt', 'drinking yoghurt'),
  ('fruityoghurt', 'zuivel', 'g', '{melk}'::text[], 'fruityoghurt', 'yaourt aux fruits', 'Fruchtjoghurt', 'fruit yoghurt'),
  ('vanillepudding', 'zuivel', 'g', '{melk}'::text[], 'vanillepudding', 'pudding à la vanille', 'Vanillepudding', 'vanilla pudding'),
  ('rijstpap', 'zuivel', 'g', '{melk}'::text[], 'rijstpap', 'riz au lait', 'Milchreis', 'rice pudding'),
  ('kaas_sneden', 'zuivel', 'g', '{melk}'::text[], 'kaas in sneden', 'fromage en tranches', 'Käsescheiben', 'sliced cheese'),
  ('smeerkaas', 'zuivel', 'g', '{melk}'::text[], 'smeerkaas', 'fromage à tartiner', 'Streichkäse', 'cheese spread'),
  ('halfoude_kaas', 'zuivel', 'g', '{melk}'::text[], 'halfoude kaas', 'fromage mi-vieux', 'mittelalter Gouda', 'semi-mature cheese'),
  ('varkenslapjes', 'vlees', 'g', '{}'::text[], 'varkenslapjes', 'escalopes de porc', 'Schweineschnitzel', 'pork escalopes'),
  ('gyrosvlees', 'vlees', 'g', '{}'::text[], 'gyrosvlees', 'viande à gyros', 'Gyrosfleisch', 'gyros meat'),
  ('shoarma', 'vlees', 'g', '{}'::text[], 'shoarma', 'viande à shawarma', 'Schawarma-Fleisch', 'shawarma meat'),
  ('cordon_bleu', 'vlees', 'stuk', '{melk,gluten}'::text[], 'cordon bleu', 'cordon bleu', 'Cordon bleu', 'cordon bleu'),
  ('kippennuggets', 'vlees', 'g', '{gluten}'::text[], 'kippennuggets', 'nuggets de poulet', 'Chicken Nuggets', 'chicken nuggets'),
  ('frikandellen', 'vlees', 'stuk', '{gluten}'::text[], 'frikandellen', 'fricadelles', 'Frikandellen', 'frikandel sausages'),
  ('boulets', 'vlees', 'stuk', '{gluten,ei}'::text[], 'boulets (Luikse balletjes)', 'boulets liégeois', 'Lütticher Fleischbällchen', 'Liège meatballs'),
  ('soepballetjes', 'vlees', 'g', '{}'::text[], 'soepballetjes', 'boulettes pour soupe', 'Suppenklößchen', 'soup meatballs'),
  ('vleesbrood', 'vlees', 'g', '{gluten,ei}'::text[], 'vleesbrood', 'pain de viande', 'Hackbraten', 'meatloaf'),
  ('americain', 'vlees', 'g', '{ei,mosterd}'::text[], 'américain préparé', 'américain préparé', 'Tatar (américain)', 'steak tartare spread'),
  ('filet_de_saxe', 'vlees', 'g', '{}'::text[], 'filet de saxe', 'filet de Saxe', 'Lachsschinken', 'smoked pork loin'),
  ('lamsbout', 'vlees', 'g', '{}'::text[], 'lamsbout', 'gigot d’agneau', 'Lammkeule', 'leg of lamb'),
  ('varkensgebraad', 'vlees', 'g', '{}'::text[], 'varkensgebraad', 'rôti de porc', 'Schweinebraten', 'pork roast'),
  ('kippenlevertjes', 'vlees', 'g', '{}'::text[], 'kippenlevertjes', 'foies de volaille', 'Hühnerleber', 'chicken livers'),
  ('eendenbout', 'vlees', 'stuk', '{}'::text[], 'eendenbout', 'cuisse de canard', 'Entenkeule', 'duck leg'),
  ('maatjes', 'vis', 'stuk', '{vis}'::text[], 'maatjesharing', 'maatjes (hareng)', 'Matjeshering', 'soused herring'),
  ('oesters', 'vis', 'stuk', '{weekdieren}'::text[], 'oesters', 'huîtres', 'Austern', 'oysters'),
  ('paling', 'vis', 'g', '{vis}'::text[], 'paling', 'anguille', 'Aal', 'eel'),
  ('gerookte_heilbot', 'vis', 'g', '{vis}'::text[], 'gerookte heilbot', 'flétan fumé', 'geräucherter Heilbutt', 'smoked halibut'),
  ('wit_brood', 'graan', 'g', '{gluten}'::text[], 'wit brood', 'pain blanc', 'Weißbrot', 'white bread'),
  ('bruin_brood', 'graan', 'g', '{gluten}'::text[], 'bruin brood', 'pain gris', 'Mischbrot', 'brown bread'),
  ('meergranenbrood', 'graan', 'g', '{gluten,sesam}'::text[], 'meergranenbrood', 'pain multicéréales', 'Mehrkornbrot', 'multigrain bread'),
  ('speltbrood', 'graan', 'g', '{gluten}'::text[], 'speltbrood', 'pain d’épeautre', 'Dinkelbrot', 'spelt bread'),
  ('toastbrood', 'graan', 'g', '{gluten}'::text[], 'toastbrood', 'pain de mie', 'Toastbrot', 'sandwich loaf'),
  ('rozijnenbrood', 'graan', 'g', '{gluten,melk}'::text[], 'rozijnenbrood', 'pain aux raisins', 'Rosinenbrot', 'raisin bread'),
  ('suikerbrood', 'graan', 'g', '{gluten,melk,ei}'::text[], 'suikerbrood', 'cramique au sucre', 'Zuckerbrot', 'sugar bread'),
  ('croissant', 'graan', 'stuk', '{gluten,melk,ei}'::text[], 'croissant', 'croissant', 'Croissant', 'croissant'),
  ('chocoladebroodje', 'graan', 'stuk', '{gluten,melk,ei,soja}'::text[], 'chocoladebroodje', 'pain au chocolat', 'Schokoladenbrötchen', 'chocolate croissant'),
  ('sandwiches', 'graan', 'stuk', '{gluten,melk}'::text[], 'sandwiches (zachte broodjes)', 'pistolets mous', 'weiche Brötchen', 'soft bread rolls'),
  ('pannenkoeken', 'graan', 'stuk', '{gluten,melk,ei}'::text[], 'pannenkoeken', 'crêpes', 'Pfannkuchen', 'pancakes'),
  ('luikse_wafels', 'zoet', 'stuk', '{gluten,melk,ei}'::text[], 'Luikse wafels', 'gaufres de Liège', 'Lütticher Waffeln', 'Liège waffles'),
  ('brusselse_wafels', 'zoet', 'stuk', '{gluten,melk,ei}'::text[], 'Brusselse wafels', 'gaufres de Bruxelles', 'Brüsseler Waffeln', 'Brussels waffles'),
  ('crackers', 'graan', 'g', '{gluten}'::text[], 'crackers', 'crackers', 'Cracker', 'crackers'),
  ('rijstwafels', 'graan', 'g', '{}'::text[], 'rijstwafels', 'galettes de riz soufflé', 'Reiswaffeln', 'rice cakes'),
  ('knackebrod', 'graan', 'g', '{gluten}'::text[], 'knäckebröd', 'pain suédois', 'Knäckebrot', 'crispbread'),
  ('vermicelli', 'graan', 'g', '{gluten}'::text[], 'vermicelli', 'vermicelles', 'Suppennudeln', 'vermicelli'),
  ('aardappelvlokken', 'overig', 'g', '{}'::text[], 'aardappelvlokken', 'flocons de pommes de terre', 'Kartoffelpüree-Flocken', 'instant mashed potato flakes'),
  ('cornflakes', 'graan', 'g', '{}'::text[], 'cornflakes', 'corn flakes', 'Cornflakes', 'cornflakes'),
  ('ontbijtgranen', 'graan', 'g', '{gluten}'::text[], 'ontbijtgranen', 'céréales du petit-déjeuner', 'Frühstücksflocken', 'breakfast cereal'),
  ('pannenkoekenmix', 'graan', 'g', '{gluten}'::text[], 'pannenkoekenmix', 'préparation pour crêpes', 'Pfannkuchenmischung', 'pancake mix'),
  ('koffie', 'overig', 'g', '{}'::text[], 'koffie', 'café', 'Kaffee', 'coffee'),
  ('thee', 'overig', 'stuk', '{}'::text[], 'thee', 'thé', 'Tee', 'tea'),
  ('speculoospasta', 'zoet', 'g', '{gluten,soja}'::text[], 'speculoospasta', 'pâte de spéculoos', 'Spekulatiuscreme', 'speculoos spread'),
  ('cocktailsaus', 'condiment', 'ml', '{ei,mosterd}'::text[], 'cocktailsaus', 'sauce cocktail', 'Cocktailsauce', 'cocktail sauce'),
  ('tartaarsaus', 'condiment', 'ml', '{ei,mosterd}'::text[], 'tartaarsaus', 'sauce tartare', 'Remoulade', 'tartar sauce'),
  ('samouraisaus', 'condiment', 'ml', '{ei,mosterd}'::text[], 'samouraisaus', 'sauce samouraï', 'Samurai-Sauce', 'samurai sauce'),
  ('vinaigrette', 'condiment', 'ml', '{mosterd}'::text[], 'vinaigrette', 'vinaigrette', 'Vinaigrette', 'vinaigrette'),
  ('aioli', 'condiment', 'ml', '{ei}'::text[], 'aïoli', 'aïoli', 'Aioli', 'aioli'),
  ('tabasco', 'condiment', 'ml', '{}'::text[], 'tabasco', 'tabasco', 'Tabasco', 'Tabasco sauce'),
  ('tomatensaus', 'condiment', 'ml', '{}'::text[], 'tomatensaus', 'sauce tomate', 'Tomatensauce', 'tomato sauce'),
  ('bolognesesaus', 'condiment', 'g', '{selderij}'::text[], 'bolognesesaus (bokaal)', 'sauce bolognaise (bocal)', 'Bolognesesauce (Glas)', 'bolognese sauce (jar)'),
  ('witte_bonen_tomatensaus', 'peulvrucht', 'g', '{}'::text[], 'witte bonen in tomatensaus', 'haricots blancs à la sauce tomate', 'weiße Bohnen in Tomatensauce', 'baked beans'),
  ('perziken_siroop', 'fruit', 'g', '{}'::text[], 'perziken op siroop', 'pêches au sirop', 'Pfirsiche in Sirup', 'peaches in syrup'),
  ('fruitcocktail', 'fruit', 'g', '{}'::text[], 'fruitcocktail (in blik)', 'cocktail de fruits (en boîte)', 'Fruchtcocktail (Dose)', 'fruit cocktail (tinned)'),
  ('tomatensoep', 'overig', 'ml', '{selderij}'::text[], 'tomatensoep', 'soupe aux tomates', 'Tomatensuppe', 'tomato soup'),
  ('groentesoep', 'overig', 'ml', '{selderij}'::text[], 'groentesoep', 'soupe aux légumes', 'Gemüsesuppe', 'vegetable soup'),
  ('chips', 'overig', 'g', '{}'::text[], 'chips', 'chips', 'Kartoffelchips', 'crisps'),
  ('popcorn', 'graan', 'g', '{}'::text[], 'popcorn', 'pop-corn', 'Popcorn', 'popcorn'),
  ('koekjes', 'zoet', 'g', '{gluten,melk,ei}'::text[], 'koekjes', 'biscuits', 'Kekse', 'biscuits'),
  ('pralines', 'zoet', 'g', '{melk,noten,soja}'::text[], 'pralines', 'pralines', 'Pralinen', 'pralines'),
  ('vloeibare_margarine', 'vet', 'ml', '{}'::text[], 'vloeibare margarine', 'margarine liquide', 'flüssige Margarine', 'liquid margarine'),
  ('diepvriespizza', 'overig', 'stuk', '{gluten,melk}'::text[], 'diepvriespizza', 'pizza surgelée', 'Tiefkühlpizza', 'frozen pizza'),
  ('frieten_diepvries', 'groente', 'g', '{}'::text[], 'frieten (diepvries)', 'frites surgelées', 'Tiefkühl-Pommes', 'frozen chips'),
  ('kroketten', 'groente', 'stuk', '{gluten,melk,ei}'::text[], 'kroketten', 'croquettes de pommes de terre', 'Kroketten', 'potato croquettes'),
  ('kaaskroketten', 'zuivel', 'stuk', '{gluten,melk,ei}'::text[], 'kaaskroketten', 'croquettes au fromage', 'Käsekroketten', 'cheese croquettes'),
  ('garnaalkroketten', 'vis', 'stuk', '{gluten,melk,ei,schaaldieren}'::text[], 'garnaalkroketten', 'croquettes aux crevettes', 'Garnelenkroketten', 'shrimp croquettes'),
  ('bitterballen', 'vlees', 'stuk', '{gluten,melk}'::text[], 'bitterballen', 'bitterballen', 'Bitterballen', 'bitterballen'),
  ('loempias', 'overig', 'stuk', '{gluten,soja}'::text[], 'loempia’s', 'loempias', 'Frühlingsrollen', 'spring rolls'),
  ('rosti', 'groente', 'stuk', '{}'::text[], 'rösti', 'röstis', 'Rösti', 'rösti'),
  ('roomijs', 'zuivel', 'ml', '{melk}'::text[], 'roomijs', 'crème glacée', 'Speiseeis', 'ice cream'),
  ('bladspinazie_diepvries', 'groente', 'g', '{}'::text[], 'bladspinazie (diepvries)', 'épinards en branches surgelés', 'Blattspinat (TK)', 'frozen leaf spinach'),
  ('spinazie_creme', 'groente', 'g', '{melk}'::text[], 'spinazie à la crème', 'épinards à la crème', 'Rahmspinat', 'creamed spinach'),
  ('lasagne_kant_en_klaar', 'overig', 'g', '{gluten,melk,selderij}'::text[], 'lasagne (kant-en-klaar)', 'lasagne (plat préparé)', 'Lasagne (Fertiggericht)', 'ready-made lasagne'),
  ('spuitwater', 'overig', 'ml', '{}'::text[], 'spuitwater', 'eau pétillante', 'Sprudelwasser', 'sparkling water'),
  ('cola', 'overig', 'ml', '{}'::text[], 'cola', 'cola', 'Cola', 'cola'),
  ('limonade', 'overig', 'ml', '{}'::text[], 'limonade', 'limonade', 'Limonade', 'lemonade'),
  ('appelsap', 'fruit', 'ml', '{}'::text[], 'appelsap', 'jus de pomme', 'Apfelsaft', 'apple juice'),
  ('multivitaminesap', 'fruit', 'ml', '{}'::text[], 'multivitaminesap', 'jus multivitaminé', 'Multivitaminsaft', 'multivitamin juice'),
  ('ijsthee', 'overig', 'ml', '{}'::text[], 'ijsthee', 'thé glacé', 'Eistee', 'iced tea'),
  ('rose', 'overig', 'ml', '{sulfiet}'::text[], 'rosé', 'vin rosé', 'Roséwein', 'rosé wine'),
  ('schuimwijn', 'overig', 'ml', '{sulfiet}'::text[], 'schuimwijn', 'vin mousseux', 'Schaumwein', 'sparkling wine'),
  ('tonic', 'overig', 'ml', '{}'::text[], 'tonic', 'tonic', 'Tonic Water', 'tonic water'),
  ('limonadesiroop', 'zoet', 'ml', '{}'::text[], 'limonadesiroop', 'sirop de limonade', 'Sirup (Getränk)', 'cordial'),
  ('energiedrank', 'overig', 'ml', '{}'::text[], 'energiedrank', 'boisson énergisante', 'Energydrink', 'energy drink'),
  ('groene_chili', 'groente', 'stuk', '{}'::text[], 'groene chili', 'piment vert', 'grüne Chili', 'green chilli'),
  ('kropsla', 'groente', 'stuk', '{}'::text[], 'kropsla', 'laitue pommée', 'Kopfsalat', 'butterhead lettuce'),
  ('tamme_kastanjes', 'noten', 'g', '{}'::text[], 'tamme kastanjes', 'châtaignes', 'Esskastanien', 'chestnuts'),
  ('gedroogde_pruimen', 'fruit', 'g', '{}'::text[], 'gedroogde pruimen', 'pruneaux', 'Trockenpflaumen', 'prunes'),
  ('gedroogde_vijgen', 'fruit', 'g', '{}'::text[], 'gedroogde vijgen', 'figues séchées', 'getrocknete Feigen', 'dried figs')
), ingevoegd as (
  insert into public.ingredienten (code, categorie, eenheid, soort, allergenen, herkomst, nagekeken)
  select code, categorie, eenheid,
         case when categorie in ('vlees') then 'vlees' when categorie = 'vis' then 'vis' else 'vegetarisch' end,
         allergenen, 'beheer', true
  from nieuw
  on conflict (code) do nothing
  returning id, code
)
insert into public.ingredient_vertalingen (ingredient_id, taal, naam)
select g.id, t.taal, t.naam
from ingevoegd g join nieuw n on n.code = g.code
cross join lateral (values ('nl', n.nl), ('fr', n.fr), ('de', n.de), ('en', n.en)) as t(taal, naam);

-- Gevonden door de vertaaltest (elke naam moet terug naar hetzelfde ingrediënt leiden):
-- gedroogde pruimen (en) "prunes" botste met pruimen (fr "prunes"). Paprika (en = het kruid, nl = de groente) blijft zoals het
-- is: Engelse recepten bedoelen met "paprika" het kruid; de taal van het recept beslist (WEEK-206).
update public.ingredient_vertalingen v set naam = 'dried plums' from public.ingredienten i where i.id = v.ingredient_id and i.code = 'gedroogde_pruimen' and v.taal = 'en';
