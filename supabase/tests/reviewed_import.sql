-- Run after migrations 001–003. Synthetic records only; every change rolls back.
begin;
insert into auth.users(id,email) values
('00000000-0000-4000-8000-000000000011','import-a@example.invalid'),
('00000000-0000-4000-8000-000000000012','import-b@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000011","role":"authenticated"}',true);
do $$
declare payload jsonb := '{"categories":[{"id":"00000000-0000-4000-8000-000000000013","name":"Test","color":"#FFC107","icon":"Gift","budget":123}],"assets":[{"id":"00000000-0000-4000-8000-000000000014","name":"USD","type":"Cash & savings","currency":"USD","value":12345}],"expenses":[{"id":"00000000-0000-4000-8000-000000000015","categoryId":"00000000-0000-4000-8000-000000000013","amount":123,"note":"Test","date":"2026-01-01","createdAt":"2026-01-01T12:00:00Z"}],"goals":[{"id":"00000000-0000-4000-8000-000000000016","name":"Test","target":10000,"saved":0,"deadline":"","color":"#FFC107","source":"assets","assetIds":["00000000-0000-4000-8000-000000000014"]}],"settings":{"monthlyBudget":12345,"monthlyIncome":67890}}';
begin
  -- A constraint failure must roll back categories, assets and the receipt too.
  begin
    perform public.import_pocket_backup(jsonb_set(payload,'{goals,0,assetIds,0}','"00000000-0000-4000-8000-000000000099"'));
    raise exception 'Broken asset link was accepted';
  exception when check_violation then null;
  end;
  if (select count(*) from public.categories) <> 7 or exists(select 1 from public.assets) or exists(select 1 from public.import_receipts) then raise exception 'Failed import was not atomic'; end if;
  perform public.import_pocket_backup(payload);
  if (select count(*) from public.expenses) <> 1 or (select value from public.assets limit 1) <> 12345 or (select currency from public.assets limit 1) <> 'USD' then raise exception 'Import lost original balances'; end if;
  if (select monthly_income from public.settings) <> 67890 then raise exception 'Monthly plan missing'; end if;
  if not exists(select 1 from public.import_receipts) then raise exception 'Receipt missing'; end if;
  begin
    perform public.import_pocket_backup(payload);
    raise exception 'Duplicate import was accepted';
  exception when raise_exception then
    if sqlerrm <> 'A backup has already been imported into this workspace' then raise; end if;
  end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000012","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.assets) or exists(select 1 from public.expenses) or exists(select 1 from public.import_receipts) then raise exception 'Cross-user import data exposed'; end if;
  if (select count(*) from public.categories) <> 7 then raise exception 'Import changed another account'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform public.import_pocket_backup('{}');
    raise exception 'Anonymous import allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
rollback;
