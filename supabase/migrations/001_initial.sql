-- Run once in a new Supabase project's SQL editor.
-- Amounts are integer sen (MYR × 100), never floating point.
begin;

create table public.categories (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  icon text not null default 'ShoppingBag',
  budget bigint not null default 0 check (budget between 0 and 999999999999),
  unique (id, user_id)
);
create unique index categories_user_name_unique on public.categories (user_id, lower(name));

create table public.expenses (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  category_id uuid not null,
  amount bigint not null check (amount between 1 and 999999999999),
  note text not null check (char_length(trim(note)) between 1 and 160),
  date date not null check (date <= (now() at time zone 'Asia/Kuala_Lumpur')::date),
  created_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories(id, user_id) on delete restrict
);
create index expenses_user_date on public.expenses (user_id, date desc);

create table public.goals (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  target bigint not null check (target between 1 and 999999999999),
  saved bigint not null default 0 check (saved between 0 and 999999999999),
  deadline date,
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$')
);

create table public.assets (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  type text not null check (type in ('Cash & savings', 'Stocks & ETFs', 'Crypto', 'Other')),
  value bigint not null default 0 check (value between 0 and 999999999999)
);

create table public.settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  monthly_budget bigint not null default 500000 check (monthly_budget between 0 and 999999999999),
  monthly_income bigint not null default 0 check (monthly_income between 0 and 999999999999)
);

-- Browser keys are public. Every data operation is protected by a user policy.
alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.goals enable row level security;
alter table public.assets enable row level security;
alter table public.settings enable row level security;

create policy own_categories on public.categories for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_expenses on public.expenses for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_goals on public.goals for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_assets on public.assets for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_settings on public.settings for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.categories, public.expenses, public.goals, public.assets, public.settings from anon;
grant select, insert, update, delete on public.categories, public.expenses, public.goals, public.assets, public.settings to authenticated;

-- Initial categories are created transactionally at signup, with user-specific IDs.
create function public.initialize_pocket_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.categories (id, user_id, name, color, icon, budget) values
  (gen_random_uuid(), new.id, 'Monthly subscriptions', '#a09beb', 'Repeat', 25000),
  (gen_random_uuid(), new.id, 'Necessities', '#75a0cb', 'House', 180000),
  (gen_random_uuid(), new.id, 'Food and beverages', '#e7ac72', 'Utensils', 100000),
  (gen_random_uuid(), new.id, 'Petrol', '#7bbba9', 'Fuel', 35000),
  (gen_random_uuid(), new.id, 'Gifts/treats', '#d497ba', 'Gift', 30000),
  (gen_random_uuid(), new.id, 'Travels', '#83bacb', 'Plane', 60000),
  (gen_random_uuid(), new.id, 'Personal spendings (wants)', '#a9bb7b', 'ShoppingBag', 50000);
  insert into public.settings (user_id) values (new.id);
  return new;
end;
$$;
revoke execute on function public.initialize_pocket_user() from public, anon, authenticated;
create trigger on_pocket_user_created after insert on auth.users for each row execute procedure public.initialize_pocket_user();

commit;
