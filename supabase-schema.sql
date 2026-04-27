-- Run this in the Supabase SQL editor to set up the database schema

-- Meals
create table meals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  created_at timestamptz default now() not null
);

-- Meal ingredients
create table meal_ingredients (
  id uuid default gen_random_uuid() primary key,
  meal_id uuid references meals(id) on delete cascade not null,
  product_name text not null,
  amount text not null,
  sort_order int default 0 not null
);

-- Weekly plans
create table weekly_plans (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  week_start date not null,
  created_at timestamptz default now() not null,
  unique(user_id, week_start)
);

-- Plan meals (which meals are in a given week's plan)
create table plan_meals (
  id uuid default gen_random_uuid() primary key,
  plan_id uuid references weekly_plans(id) on delete cascade not null,
  meal_id uuid references meals(id) on delete set null,
  slot_type text not null check (slot_type in ('main', 'extra')),
  slot_index int not null
);

-- Buy list checked state
create table buylist_checked (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  week_start date not null,
  product_keys text[] not null default '{}',
  updated_at timestamptz default now() not null,
  unique(user_id, week_start)
);

-- Row Level Security
alter table meals enable row level security;
alter table meal_ingredients enable row level security;
alter table weekly_plans enable row level security;
alter table plan_meals enable row level security;

-- RLS Policies: users can only access their own data
create policy "meals_policy" on meals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "meal_ingredients_policy" on meal_ingredients
  for all using (meal_id in (select id from meals where user_id = auth.uid()))
  with check (meal_id in (select id from meals where user_id = auth.uid()));

create policy "weekly_plans_policy" on weekly_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "plan_meals_policy" on plan_meals
  for all using (plan_id in (select id from weekly_plans where user_id = auth.uid()))
  with check (plan_id in (select id from weekly_plans where user_id = auth.uid()));

alter table buylist_checked enable row level security;

create policy "buylist_checked_policy" on buylist_checked
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
