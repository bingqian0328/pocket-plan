-- Run in a disposable Supabase project AFTER 001_initial.sql.
-- All fixtures are rolled back. This checks real RLS behavior, not just SQL text.
begin;
insert into auth.users (id, email) values
('00000000-0000-4000-8000-000000000001', 'pocket-test-a@example.invalid'),
('00000000-0000-4000-8000-000000000002', 'pocket-test-b@example.invalid');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

do $$ begin
  if (select count(*) from public.categories) <> 7 then raise exception 'Owner must see exactly their own seven categories'; end if;
  if exists (select 1 from public.categories where user_id = '00000000-0000-4000-8000-000000000002') then raise exception 'Cross-user category read allowed'; end if;
  begin
    insert into public.assets (id, user_id, name, type, value) values
    (gen_random_uuid(), '00000000-0000-4000-8000-000000000002', 'Forbidden', 'Cash & savings', 100);
    raise exception 'Cross-user insert should have been rejected';
  exception when insufficient_privilege then null;
  end;
  insert into public.assets (id, user_id, name, type, value) values
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Own balance', 'Cash & savings', 100);
  update public.assets set value = 200 where id = '00000000-0000-4000-8000-000000000003';
  if (select value from public.assets where id = '00000000-0000-4000-8000-000000000003') <> 200 then raise exception 'Owner update failed'; end if;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.assets where id = '00000000-0000-4000-8000-000000000003') then raise exception 'Cross-user asset read allowed'; end if;
  delete from public.assets where id = '00000000-0000-4000-8000-000000000003';
  if found then raise exception 'Cross-user delete allowed'; end if;
  update public.assets set value = 999 where id = '00000000-0000-4000-8000-000000000003';
  if found then raise exception 'Cross-user update allowed'; end if;
end $$;
reset role;
rollback;
