-- Draft only. Apply after identifying the deployed books project's database
-- and verifying access controls in an isolated test.
begin;
create table public.book_market_interest_signals (
 id uuid primary key,
 experiment_key text not null check (experiment_key='books-pilot-20261205-v1'),
 offer_key text not null,
 price_cents integer not null,
 currency text not null check(currency='EUR'),
 source_channel text not null check(source_channel in ('books','zenecohomes','donaanna','pinosoecolife','other')),
 created_at timestamptz not null default now(),
 check ((offer_key in ('spain-guide','olive-guide','homestead-guide') and price_cents=999)
     or (offer_key in ('spain-toolkit','olive-workbook') and price_cents=2900)
     or (offer_key='homestead-workbook' and price_cents=3900))
);
comment on table public.book_market_interest_signals is 'Nonbinding stated interest events, not unique people, leads, orders, conversions or revenue.';
alter table public.book_market_interest_signals enable row level security;
revoke all on public.book_market_interest_signals from public,anon,authenticated,service_role;
grant select,insert on public.book_market_interest_signals to service_role;
create index book_market_interest_offer_idx on public.book_market_interest_signals(experiment_key,offer_key,source_channel,created_at);
create index book_market_interest_time_idx on public.book_market_interest_signals(experiment_key,created_at);
-- Service-only invoker RPC serializes the small pilot's admission budget.
-- This bounds storage abuse, but does not establish that a visitor is human.
create function public.record_book_market_interest(
  p_id uuid,p_offer text,p_source text
) returns text language plpgsql security invoker set search_path = pg_catalog, public as $$
declare
  prior public.book_market_interest_signals%rowtype;
  price integer;
  observed_at timestamptz;
begin
  price:=case p_offer when 'spain-guide' then 999 when 'olive-guide' then 999 when 'homestead-guide' then 999
       when 'spain-toolkit' then 2900 when 'olive-workbook' then 2900 when 'homestead-workbook' then 3900 else null end;
  if p_id is null or price is null or p_source is null or p_source not in ('books','zenecohomes','donaanna','pinosoecolife','other')
    then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('book-market-interest:books-pilot-20261205-v1',0));
  select * into prior from public.book_market_interest_signals where id=p_id;
  if found then
    if prior.experiment_key='books-pilot-20261205-v1' and prior.offer_key=p_offer and prior.source_channel=p_source and prior.price_cents=price and prior.currency='EUR'
      then return 'duplicate'; else return 'conflict'; end if;
  end if;
  observed_at:=clock_timestamp();
  if (select count(*) from public.book_market_interest_signals where experiment_key='books-pilot-20261205-v1' and created_at>=observed_at-interval '1 minute')>=15
     or (select count(*) from public.book_market_interest_signals where experiment_key='books-pilot-20261205-v1' and created_at>=observed_at-interval '24 hours')>=200
    then return 'rate_limited'; end if;
  insert into public.book_market_interest_signals(id,experiment_key,offer_key,price_cents,currency,source_channel,created_at)
  values(p_id,'books-pilot-20261205-v1',p_offer,price,'EUR',p_source,observed_at);
  return 'recorded';
end $$;
revoke all on function public.record_book_market_interest(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.record_book_market_interest(uuid,text,text) to service_role;
commit;
