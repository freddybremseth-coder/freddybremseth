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
commit;
