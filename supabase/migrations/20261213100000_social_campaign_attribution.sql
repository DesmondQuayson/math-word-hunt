-- Social campaign attribution (owner request, 2026-12-13).
--
-- MathNexa's own organic posts (the daily lesson reels on Facebook and
-- Instagram) link to public pages with campaign tags (utm_source, utm_medium,
-- utm_campaign, utm_content). Nothing connected a post to what its visitors
-- did next, so every post's website sessions, registrations and paid
-- subscriptions were "unavailable". This migration adds two records and
-- nothing else. It changes no existing table, function, entitlement or billing
-- rule, and the application writes to it only when the deployment sets
-- MVH_CAMPAIGN_ATTRIBUTION=enabled (off by default).
--
--   social_campaign_attributions  the campaign a visitor arrived with, kept with
--                                 the account they then created (or that started
--                                 Checkout). One row per account, first campaign
--                                 wins. The account's conversions are already in
--                                 ads_conversion_events, which this joins to.
--   campaign_landing_counts       an aggregate count of landings per day, post
--                                 and source. No row about any visitor.
--
-- Values are fixed vocabularies: a known social source class and lowercase
-- campaign words that cannot hold an email address, a name or a token. Nothing
-- here is readable from a browser: RLS is on with no policy, the tables carry no
-- grant for anon or authenticated, and every function is service-role only.

create table public.social_campaign_attributions (
  user_id uuid primary key references public.consumer_accounts(user_id) on delete cascade,
  source_class text not null check (source_class in ('facebook', 'instagram', 'tiktok', 'youtube', 'pinterest', 'reddit', 'linkedin', 'x')),
  medium text check (medium is null or medium ~ '^[a-z0-9][a-z0-9_-]{0,31}$'),
  campaign text not null check (campaign ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  content text check (content is null or content ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  -- When the visitor landed from the post, not when the account was made.
  landed_at timestamptz not null,
  captured_at timestamptz not null default statement_timestamp(),
  capture_point text not null check (capture_point in ('sign-up', 'checkout')),
  check (landed_at <= captured_at + interval '5 minutes')
);
create index social_campaign_attributions_campaign_idx on public.social_campaign_attributions (campaign);
alter table public.social_campaign_attributions enable row level security;
alter table public.social_campaign_attributions force row level security;
revoke all on table public.social_campaign_attributions from public,anon,authenticated,service_role;
grant select on table public.social_campaign_attributions to service_role;

create table public.campaign_landing_counts (
  -- The calendar day in US Central time.
  day date not null,
  source_class text not null check (source_class in ('facebook', 'instagram', 'tiktok', 'youtube', 'pinterest', 'reddit', 'linkedin', 'x')),
  campaign text not null check (campaign ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  -- '' when the post had no utm_content (a primary key column cannot be null).
  content text not null check (content = '' or content ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  landings integer not null check (landings between 1 and 1000000),
  primary key (day, source_class, campaign, content)
);
alter table public.campaign_landing_counts enable row level security;
alter table public.campaign_landing_counts force row level security;
revoke all on table public.campaign_landing_counts from public,anon,authenticated,service_role;
grant select on table public.campaign_landing_counts to service_role;

-- Keeps the campaign a visitor arrived with against the account. The first one
-- stored wins; a later campaign never replaces it.
create or replace function public.store_campaign_attribution(
  p_user_id uuid,
  p_source text,
  p_medium text,
  p_campaign text,
  p_content text,
  p_landed_at timestamptz,
  p_capture_point text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  stored_count integer;
begin
  if p_user_id is null or p_source is null or p_campaign is null or p_landed_at is null
    or p_capture_point is null or p_capture_point not in ('sign-up', 'checkout')
    or p_landed_at > statement_timestamp() + interval '5 minutes'
    or p_landed_at < statement_timestamp() - interval '30 days' then
    return 'invalid';
  end if;
  if not exists (
    select 1 from public.consumer_accounts where user_id = p_user_id and account_status = 'active'
  ) then
    return 'ineligible';
  end if;
  insert into public.social_campaign_attributions (user_id, source_class, medium, campaign, content, landed_at, capture_point)
  values (p_user_id, p_source, p_medium, p_campaign, p_content, p_landed_at, p_capture_point)
  on conflict (user_id) do nothing;
  get diagnostics stored_count = row_count;
  return case when stored_count = 1 then 'stored' else 'exists' end;
exception
  when check_violation then return 'invalid';
end;
$$;
revoke all on function public.store_campaign_attribution(uuid,text,text,text,text,timestamptz,text) from public,anon,authenticated;
grant execute on function public.store_campaign_attribution(uuid,text,text,text,text,timestamptz,text) to service_role;

-- One more landing for a post. Only today, yesterday or tomorrow (US Central)
-- may be counted, and at most 500 different posts per day, so a flood of
-- invented campaign names cannot grow the table without bound.
create or replace function public.count_campaign_landing(
  p_day date,
  p_source text,
  p_campaign text,
  p_content text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (statement_timestamp() at time zone 'America/Chicago')::date;
begin
  if p_day is null or p_source is null or p_campaign is null or p_content is null
    or p_day < today - 1 or p_day > today + 1 then
    return 'invalid';
  end if;
  if not exists (
    select 1 from public.campaign_landing_counts
    where day = p_day and source_class = p_source and campaign = p_campaign and content = p_content
  ) and (select count(*) from public.campaign_landing_counts where day = p_day) >= 500 then
    return 'capped';
  end if;
  insert into public.campaign_landing_counts as counts (day, source_class, campaign, content, landings)
  values (p_day, p_source, p_campaign, p_content, 1)
  on conflict (day, source_class, campaign, content)
  do update set landings = least(counts.landings + 1, 1000000);
  return 'counted';
exception
  when check_violation then return 'invalid';
end;
$$;
revoke all on function public.count_campaign_landing(date,text,text,text) from public,anon,authenticated;
grant execute on function public.count_campaign_landing(date,text,text,text) to service_role;

-- The account holder withdrew measurement: forget the campaign.
create or replace function public.erase_campaign_attribution(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  erased_count integer;
begin
  delete from public.social_campaign_attributions where user_id = p_user_id;
  get diagnostics erased_count = row_count;
  return erased_count > 0;
end;
$$;
revoke all on function public.erase_campaign_attribution(uuid) from public,anon,authenticated;
grant execute on function public.erase_campaign_attribution(uuid) to service_role;

-- A deletion request removes the account's campaign at once (the row also goes
-- with the account when it is deleted).
create or replace function private.erase_campaign_on_deletion_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.account_status = 'deletion_pending' and old.account_status is distinct from 'deletion_pending' then
    begin
      delete from public.social_campaign_attributions where user_id = new.user_id;
    exception when others then
      null;
    end;
  end if;
  return new;
end;
$$;
revoke all on function private.erase_campaign_on_deletion_request() from public,anon,authenticated;
create trigger erase_campaign_on_deletion_request
after update of account_status on public.consumer_accounts
for each row execute function private.erase_campaign_on_deletion_request();
