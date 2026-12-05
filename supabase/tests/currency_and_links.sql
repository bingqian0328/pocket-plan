-- Rollback-only integration checks after migrations 001 and 002.
begin;
insert into auth.users (id, email) values
('00000000-0000-4000-8000-000000000101', 'currency-test-a@example.invalid'),
('00000000-0000-4000-8000-000000000102', 'currency-test-b@example.invalid');
insert into public.assets (id, user_id, name, type, value, currency) values
('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000101', 'Own USD test', 'Cash & savings', 10001, 'USD'),
('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000102', 'Other USD test', 'Cash & savings', 10001, 'USD');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000101', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000101","role":"authenticated"}', true);
do $$ begin
  insert into public.assets (id, name, type, value) values (gen_random_uuid(), 'Legacy MYR test', 'Other', 100);
  if exists (select 1 from public.assets where name = 'Legacy MYR test' and currency <> 'MYR') then raise exception 'Legacy currency default failed'; end if;
  insert into public.goals (id, name, target, saved, color, progress_source, linked_asset_ids)
  values ('00000000-0000-4000-8000-000000000105', 'Linked test', 100000, 0, '#FFC107', 'assets', array['00000000-0000-4000-8000-000000000103']::uuid[]);
  update public.goals set progress_source = 'net_worth', linked_asset_ids = '{}' where id = '00000000-0000-4000-8000-000000000105';
  begin
    update public.goals set progress_source = 'assets', linked_asset_ids = array['00000000-0000-4000-8000-000000000104']::uuid[] where id = '00000000-0000-4000-8000-000000000105';
    raise exception 'Cross-user asset link accepted';
  exception when check_violation then null; end;
  begin
    update public.goals set progress_source = 'assets', linked_asset_ids = '{}' where id = '00000000-0000-4000-8000-000000000105';
    raise exception 'Empty asset link accepted';
  exception when check_violation then null; end;
  begin
    update public.goals set progress_source = 'assets', linked_asset_ids = array['00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000103']::uuid[] where id = '00000000-0000-4000-8000-000000000105';
    raise exception 'Duplicate asset link accepted';
  exception when check_violation then null; end;
  begin
    update public.assets set currency = 'EUR' where id = '00000000-0000-4000-8000-000000000103';
    raise exception 'Unsupported currency accepted';
  exception when check_violation then null; end;
  if exists (select 1 from public.assets where user_id = '00000000-0000-4000-8000-000000000102') then raise exception 'Asset RLS failed'; end if;
end $$;
reset role;
rollback;
select 'PASS: USD, legacy MYR, goal links, ownership, RLS and constraints; fixtures rolled back' as result;
