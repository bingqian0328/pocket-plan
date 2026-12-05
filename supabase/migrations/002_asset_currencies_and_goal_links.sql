-- Additive migration. Existing assets remain MYR; existing goals stay manual.
begin;

alter table public.assets add column if not exists currency text not null default 'MYR';
alter table public.assets add constraint assets_currency_supported check (currency in ('MYR', 'USD'));
comment on column public.assets.value is 'Integer minor units of currency: MYR sen or USD cents.';

alter table public.goals add column if not exists progress_source text not null default 'manual';
alter table public.goals add column if not exists linked_asset_ids uuid[] not null default '{}';
alter table public.goals add constraint goals_progress_source_valid check (
  progress_source in ('manual', 'net_worth', 'assets')
  and ((progress_source = 'assets' and cardinality(linked_asset_ids) between 1 and 100)
    or (progress_source <> 'assets' and cardinality(linked_asset_ids) = 0))
);

-- Invoker rights and explicit owner matching prevent links to another user's assets.
create or replace function public.validate_goal_asset_links() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.progress_source = 'assets' then
    if exists (
      select 1 from unnest(new.linked_asset_ids) as linked(id)
      where linked.id is null or not exists (
        select 1 from public.assets a where a.id = linked.id and a.user_id = new.user_id
      )
    ) or cardinality(new.linked_asset_ids) <> (select count(distinct id) from unnest(new.linked_asset_ids) as linked(id)) then
      raise exception 'Choose distinct assets owned by this goal owner' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.validate_goal_asset_links() from public, anon, authenticated;
create trigger goals_validate_asset_links before insert or update on public.goals
for each row execute function public.validate_goal_asset_links();

-- Keep the existing own_assets / own_goals policies from 001_initial.sql.
alter table public.assets enable row level security;
alter table public.goals enable row level security;
notify pgrst, 'reload schema';
commit;
