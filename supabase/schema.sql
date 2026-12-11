-- Nursely accounts + plan. Paste this whole file into Supabase -> SQL Editor -> New query -> Run.
-- Safe to run more than once.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  billing_cycle text check (billing_cycle in ('monthly', 'yearly')),
  stripe_customer_id text unique,
  stripe_subscription_id text,
  subscription_status text,            -- Stripe status: active, trialing, past_due, canceled, unpaid, ...
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  -- Monthly AI usage, enforced by the server (src/lib/account.ts). Resets each calendar month (UTC).
  usage_period text not null default to_char(now() at time zone 'utc', 'YYYY-MM'),
  lectures_used int not null default 0,
  tutor_messages_used int not null default 0,
  generations_used int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Students can read their own row. Nobody can write from the browser:
-- only the server (service role key) changes plan and usage.
alter table public.profiles enable row level security;
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select using (auth.uid() = id);

-- Explicit table permissions, so this works even when the project was created with
-- "Grant API access to new tables automatically" switched off.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;

-- Make a profile row for every new account.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts made before this script ran.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- Atomically use one unit of a monthly quota. Returns true if allowed.
create or replace function public.use_quota(p_user uuid, p_kind text, p_limit int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  cur text := to_char(now() at time zone 'utc', 'YYYY-MM');
  ok boolean;
begin
  update public.profiles
     set usage_period = cur, lectures_used = 0, tutor_messages_used = 0, generations_used = 0
   where id = p_user and usage_period <> cur;

  if p_kind = 'lecture' then
    update public.profiles set lectures_used = lectures_used + 1, updated_at = now()
     where id = p_user and lectures_used < p_limit returning true into ok;
  elsif p_kind = 'tutor' then
    update public.profiles set tutor_messages_used = tutor_messages_used + 1, updated_at = now()
     where id = p_user and tutor_messages_used < p_limit returning true into ok;
  elsif p_kind = 'generation' then
    update public.profiles set generations_used = generations_used + 1, updated_at = now()
     where id = p_user and generations_used < p_limit returning true into ok;
  else
    raise exception 'unknown quota kind %', p_kind;
  end if;
  return coalesce(ok, false);
end;
$$;

revoke execute on function public.use_quota(uuid, text, int) from public, anon, authenticated;
grant execute on function public.use_quota(uuid, text, int) to service_role;

-- Give one unit back (used when a new-lecture upload fails, so a free student can retry).
create or replace function public.refund_quota(p_user uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind = 'lecture' then
    update public.profiles set lectures_used = greatest(lectures_used - 1, 0) where id = p_user;
  elsif p_kind = 'tutor' then
    update public.profiles set tutor_messages_used = greatest(tutor_messages_used - 1, 0) where id = p_user;
  elsif p_kind = 'generation' then
    update public.profiles set generations_used = greatest(generations_used - 1, 0) where id = p_user;
  end if;
end;
$$;

revoke execute on function public.refund_quota(uuid, text) from public, anon, authenticated;
grant execute on function public.refund_quota(uuid, text) to service_role;
