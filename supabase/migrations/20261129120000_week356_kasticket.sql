-- WEEK-356: limiet voor het lezen van kastickets (Supabase-functie kasticket, Google Gemini).
-- Per gebruiker (ook anoniem) en per dag een teller; enkel deze functie schrijft erin. Foto's worden nergens bewaard.
-- 3 kastickets per gebruiker per dag, 100 per dag voor alle gebruikers samen (gratis plan van Gemini), los van de receptfoto's.
-- Enkel toevoegingen. Terugdraaien:
--   drop function public.famenu_kasticket_tel(); drop table public.kasticket_gebruik;
--   en de Supabase-functie kasticket verwijderen in het dashboard.

create table public.kasticket_gebruik (
  gebruiker uuid not null,
  dag date not null default current_date,
  aantal int not null default 0,
  primary key (gebruiker, dag)
);
-- RLS aan zonder beleid: niemand leest of schrijft rechtstreeks, enkel via de functie hieronder.
alter table public.kasticket_gebruik enable row level security;

create function public.famenu_kasticket_tel() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  n int;
  totaal int;
begin
  if auth.uid() is null then return false; end if;
  delete from public.kasticket_gebruik where dag < current_date - 7;
  select coalesce(sum(aantal), 0) into totaal from public.kasticket_gebruik where dag = current_date;
  if totaal >= 100 then return false; end if;
  insert into public.kasticket_gebruik as g (gebruiker, dag, aantal) values (auth.uid(), current_date, 1)
  on conflict (gebruiker, dag) do update set aantal = g.aantal + 1
  returning aantal into n;
  return n <= 3;
end
$$;
revoke all on function public.famenu_kasticket_tel() from public, anon;
grant execute on function public.famenu_kasticket_tel() to authenticated;

-- Een poging die mislukt doordat Google overbelast of onbereikbaar is, telt niet mee: de functie geeft ze terug.
create function public.famenu_kasticket_terug() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  update public.kasticket_gebruik set aantal = greatest(aantal - 1, 0)
  where gebruiker = auth.uid() and dag = current_date;
end
$$;
revoke all on function public.famenu_kasticket_terug() from public, anon;
grant execute on function public.famenu_kasticket_terug() to authenticated;
