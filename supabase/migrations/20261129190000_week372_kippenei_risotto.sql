-- WEEK-372: winkelnamen zoals op een kasticket ("marei het kippenei 6 st", "bosto risotto 1kg"), zoals in de app.
-- Terugdraaien: deze drie rijen uit marktdata.winkelnaam verwijderen.
insert into marktdata.winkelnaam (naam, code) values
  ('kippenei', 'eieren'),
  ('kippeneieren', 'eieren'),
  ('risotto', 'risottorijst')
on conflict (naam) do update set code = excluded.code;
