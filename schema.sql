create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  kind text not null check (kind in ('income','expense','saving')),
  category text not null,
  description text not null default '',
  amount numeric(14,2) not null check (amount > 0)
);
create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null
);
alter table public.transactions enable row level security;
alter table public.settings enable row level security;
create policy own_tx on public.transactions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_settings on public.settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.transactions, public.settings to authenticated;
