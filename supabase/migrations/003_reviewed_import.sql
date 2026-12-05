-- One reviewed import into an empty cloud workspace. Atomic and owner scoped.
begin;
create table public.import_receipts (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  imported_at timestamptz not null default now()
);
alter table public.import_receipts enable row level security;
create policy own_import_receipt on public.import_receipts for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.import_receipts from public, anon, authenticated;
grant select on public.import_receipts to authenticated;

-- SECURITY DEFINER is limited to a single auth.uid owner. All IDs are new and
-- INSERT-only: conflicts fail instead of overwriting records belonging to anyone.
create function public.import_pocket_backup(payload jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Sign in before importing'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  -- Serialize the empty check with ordinary app writes as well as other imports.
  lock table public.expenses, public.goals, public.assets, public.categories, public.settings in share row exclusive mode;
  if exists(select 1 from public.import_receipts where user_id = owner_id) then
    raise exception 'A backup has already been imported into this workspace';
  end if;
  if exists(select 1 from public.expenses where user_id = owner_id)
    or exists(select 1 from public.assets where user_id = owner_id)
    or exists(select 1 from public.goals where user_id = owner_id) then
    raise exception 'Import requires an empty cloud workspace';
  end if;
  if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text) > 6000000 then raise exception 'Invalid backup'; end if;
  if jsonb_typeof(payload->'categories') is distinct from 'array' or jsonb_array_length(payload->'categories') < 1
    or jsonb_typeof(payload->'expenses') is distinct from 'array'
    or jsonb_typeof(payload->'assets') is distinct from 'array'
    or jsonb_typeof(payload->'goals') is distinct from 'array'
    or jsonb_typeof(payload->'settings') is distinct from 'object' then raise exception 'Invalid backup'; end if;

  delete from public.categories where user_id = owner_id;
  insert into public.categories(id, user_id, name, color, icon, budget)
    select id, owner_id, name, color, icon, budget from jsonb_to_recordset(payload->'categories') as c(id uuid, name text, color text, icon text, budget bigint);
  insert into public.assets(id, user_id, name, type, value, currency)
    select id, owner_id, name, type, value, coalesce(currency, 'MYR') from jsonb_to_recordset(payload->'assets') as a(id uuid, name text, type text, value bigint, currency text);
  insert into public.expenses(id, user_id, category_id, amount, note, date, created_at)
    select id, owner_id, "categoryId", amount, note, date, "createdAt" from jsonb_to_recordset(payload->'expenses') as e(id uuid, "categoryId" uuid, amount bigint, note text, date date, "createdAt" timestamptz);
  insert into public.goals(id, user_id, name, target, saved, deadline, color, progress_source, linked_asset_ids)
    select (g->>'id')::uuid, owner_id, g->>'name', (g->>'target')::bigint, (g->>'saved')::bigint, nullif(g->>'deadline','')::date, g->>'color', coalesce(g->>'source','manual'),
      case when g->>'source' = 'assets' then array(select jsonb_array_elements_text(g->'assetIds')::uuid) else '{}'::uuid[] end
    from jsonb_array_elements(payload->'goals') as g;
  insert into public.settings(user_id, monthly_budget, monthly_income)
    values(owner_id, (payload->'settings'->>'monthlyBudget')::bigint, (payload->'settings'->>'monthlyIncome')::bigint)
    on conflict(user_id) do update set monthly_budget = excluded.monthly_budget, monthly_income = excluded.monthly_income;
  insert into public.import_receipts(user_id) values(owner_id);
  return true;
end;
$$;
revoke all on function public.import_pocket_backup(jsonb) from public, anon;
grant execute on function public.import_pocket_backup(jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
