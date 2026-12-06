begin;
do $$
begin
  if has_table_privilege('anon','public.book_market_interest_signals','SELECT')
     or has_table_privilege('authenticated','public.book_market_interest_signals','INSERT')
     or has_function_privilege('anon','public.record_book_market_interest(uuid,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.record_book_market_interest(uuid,text,text)','EXECUTE')
     or has_function_privilege('anon','public.book_market_interest_summary()','EXECUTE')
     or has_function_privilege('authenticated','public.book_market_interest_summary()','EXECUTE')
     or not has_function_privilege('service_role','public.book_market_interest_summary()','EXECUTE')
     or has_table_privilege('service_role','public.book_market_interest_signals','UPDATE')
     or has_table_privilege('service_role','public.book_market_interest_signals','DELETE')
     or not has_function_privilege('service_role','public.record_book_market_interest(uuid,text,text)','EXECUTE')
     or not (select relrowsecurity from pg_class where oid='public.book_market_interest_signals'::regclass)
    then raise exception 'Unexpected pilot grants or RLS'; end if;
end $$;
set local role service_role;
do $$
declare
  first_id uuid := gen_random_uuid();
  actual text;
begin
  actual:=public.record_book_market_interest(first_id,'spain-guide','books');
  if actual is distinct from 'recorded' then raise exception 'Expected recorded, got %',actual; end if;
  if public.record_book_market_interest(first_id,'spain-guide','books') is distinct from 'duplicate' then raise exception 'Retry not idempotent'; end if;
  if public.record_book_market_interest(first_id,'olive-guide','books') is distinct from 'conflict' then raise exception 'Conflicting retry accepted'; end if;
  if public.record_book_market_interest(gen_random_uuid(),'unknown','books') is distinct from 'invalid' then raise exception 'Unknown offer accepted'; end if;
  for i in 1..14 loop
    if public.record_book_market_interest(gen_random_uuid(),'olive-workbook','donaanna') is distinct from 'recorded' then raise exception 'Valid signal rejected'; end if;
  end loop;
  if public.record_book_market_interest(gen_random_uuid(),'homestead-guide','pinosoecolife') is distinct from 'rate_limited' then raise exception 'Admission ceiling missing'; end if;
  if public.record_book_market_interest(first_id,'spain-guide','books') is distinct from 'duplicate' then raise exception 'Retry must remain idempotent at ceiling'; end if;
  if (select count(*) from public.book_market_interest_signals)<>15 then raise exception 'Unexpected row count'; end if;
  if (select sum(signals) from public.book_market_interest_summary())<>15 or (select sum(signals_7d) from public.book_market_interest_summary())<>15 then raise exception 'Aggregate counts mismatch'; end if;
  if (select price_cents from public.book_market_interest_signals where id=first_id)<>999 then raise exception 'Wrong price'; end if;
end $$;
reset role;
rollback;
