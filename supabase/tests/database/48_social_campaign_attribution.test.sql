begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
\set phase7d_identity_model 'consumer-v1'
\ir ../helpers/select-identity-model.psql

-- Social campaign attribution: the post a visitor arrived from, kept with the
-- account, and an aggregate count of landings per post and day. Only fixed
-- vocabularies may be stored, the first campaign of an account wins, the daily
-- count is bounded, and nothing here may be readable or writable from a browser.

-- ---------------------------------------------------------------------------
-- Shape and privileges
-- ---------------------------------------------------------------------------
select has_table('public', 'social_campaign_attributions', 'campaign attribution table exists');
select has_table('public', 'campaign_landing_counts', 'landing count table exists');
select col_is_pk('public', 'social_campaign_attributions', 'user_id', 'one campaign per account');
select col_is_pk('public', 'campaign_landing_counts', array['day', 'source_class', 'campaign', 'content'], 'one count per day and post');

select is(
  (select count(*)::int from pg_class where relnamespace = 'public'::regnamespace
     and relname in ('social_campaign_attributions', 'campaign_landing_counts')
     and relrowsecurity and relforcerowsecurity),
  2, 'RLS is enabled and forced on both tables');
select is(
  (select count(*)::int from pg_policies where schemaname = 'public'
     and tablename in ('social_campaign_attributions', 'campaign_landing_counts')),
  0, 'no policy opens either of them');
select is(
  (select count(*)::int from unnest(array['anon', 'authenticated']) as role_name,
     unnest(array['social_campaign_attributions', 'campaign_landing_counts']) as table_name,
     unnest(array['select', 'insert', 'update', 'delete', 'truncate']) as privilege
     where has_table_privilege(role_name, 'public.' || table_name, privilege)),
  0, 'a browser role holds no privilege on either of them');
select is(
  (select count(*)::int from unnest(array['social_campaign_attributions', 'campaign_landing_counts']) as table_name,
     unnest(array['insert', 'update', 'delete', 'truncate']) as privilege
     where has_table_privilege('service_role', 'public.' || table_name, privilege)),
  0, 'the service role writes only through the functions');
select is(
  (select count(*)::int from unnest(array['anon', 'authenticated']) as role_name,
     unnest(array[
       'public.store_campaign_attribution(uuid,text,text,text,text,timestamptz,text)',
       'public.count_campaign_landing(date,text,text,text)',
       'public.erase_campaign_attribution(uuid)'
     ]) as function_name
     where has_function_privilege(role_name, function_name, 'execute')),
  0, 'a browser role can execute none of the functions');
select is(
  (select count(*)::int from unnest(array[
       'public.store_campaign_attribution(uuid,text,text,text,text,timestamptz,text)',
       'public.count_campaign_landing(date,text,text,text)',
       'public.erase_campaign_attribution(uuid)'
     ]) as function_name
     where has_function_privilege('service_role', function_name, 'execute')),
  3, 'the service role can execute all three');

set local role service_role;
select lives_ok($$select public.set_platform_identity_model('consumer-v1')$$, 'consumer identity model selected');
reset role;

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data) values
  ('c4900000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'campaign-a@example.invalid', crypt('ConsumerPass123', gen_salt('bf')), null, '{}'),
  ('c4900000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'campaign-b@example.invalid', crypt('ConsumerPass123', gen_salt('bf')), now(), '{}'),
  ('c4900000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'campaign-c@example.invalid', crypt('ConsumerPass123', gen_salt('bf')), now(), '{}');

-- ---------------------------------------------------------------------------
-- store_campaign_attribution: first campaign wins, fixed vocabularies only
-- ---------------------------------------------------------------------------
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000001', 'facebook', 'social', 'daily_video_2026-12-19', '037-turnaround-multiplication', now() - interval '2 hours', 'sign-up'),
  'stored', 'the campaign is stored with the account');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000001', 'instagram', 'social', 'daily_video_2026-12-20', null, now() - interval '1 hour', 'checkout'),
  'exists', 'a later campaign never replaces the first');
select results_eq(
  $$select source_class, medium, campaign, content, capture_point from public.social_campaign_attributions where user_id = 'c4900000-0000-0000-0000-000000000001'$$,
  $$values ('facebook'::text, 'social'::text, 'daily_video_2026-12-19'::text, '037-turnaround-multiplication'::text, 'sign-up'::text)$$,
  'the first campaign is the one kept');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-0000000000ff', 'facebook', null, 'daily_video_2026-12-19', null, now(), 'sign-up'),
  'ineligible', 'an account the database does not know stores nothing');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000002', 'facebook', null, 'jane@example.com', null, now(), 'sign-up'),
  'invalid', 'an email address is never a campaign');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000002', 'facebook', 'Jane Doe', 'daily_video_2026-12-19', null, now(), 'sign-up'),
  'invalid', 'a name is never a medium');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000002', 'newsletter', null, 'daily_video_2026-12-19', null, now(), 'sign-up'),
  'invalid', 'an unknown source is refused');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000002', 'facebook', null, 'daily_video_2026-12-19', null, now() + interval '1 hour', 'sign-up'),
  'invalid', 'a landing from the future is refused');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000002', 'facebook', null, 'daily_video_2026-12-19', null, now() - interval '31 days', 'sign-up'),
  'invalid', 'a landing older than 30 days is refused');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000002', 'facebook', null, 'daily_video_2026-12-19', null, now(), 'homepage'),
  'invalid', 'an unknown capture point is refused');
select is((select count(*)::int from public.social_campaign_attributions where user_id = 'c4900000-0000-0000-0000-000000000002'), 0,
  'nothing invalid was stored');

-- ---------------------------------------------------------------------------
-- count_campaign_landing: aggregate only, bounded
-- ---------------------------------------------------------------------------
select is(public.count_campaign_landing((now() at time zone 'America/Chicago')::date, 'facebook', 'daily_video_2026-12-19', '037-turnaround-multiplication'),
  'counted', 'a landing is counted');
select is(public.count_campaign_landing((now() at time zone 'America/Chicago')::date, 'facebook', 'daily_video_2026-12-19', '037-turnaround-multiplication'),
  'counted', 'a second landing is counted');
select is(public.count_campaign_landing((now() at time zone 'America/Chicago')::date, 'instagram', 'daily_video_2026-12-19', ''),
  'counted', 'a post without content is counted under an empty content');
select results_eq(
  $$select source_class, content, landings from public.campaign_landing_counts where campaign = 'daily_video_2026-12-19' order by source_class$$,
  $$values ('facebook'::text, '037-turnaround-multiplication'::text, 2), ('instagram'::text, ''::text, 1)$$,
  'counts add up per post and source, with no row per visitor');
select is(public.count_campaign_landing((now() at time zone 'America/Chicago')::date - 5, 'facebook', 'daily_video_2026-12-19', ''),
  'invalid', 'an old day cannot be counted');
select is(public.count_campaign_landing((now() at time zone 'America/Chicago')::date, 'facebook', 'jane@example.com', ''),
  'invalid', 'an email address is never counted as a campaign');
insert into public.campaign_landing_counts (day, source_class, campaign, content, landings)
select (now() at time zone 'America/Chicago')::date + 1, 'facebook', 'flood_' || n, '', 1 from generate_series(1, 500) as n;
select is(public.count_campaign_landing((now() at time zone 'America/Chicago')::date + 1, 'facebook', 'flood_new', ''),
  'capped', 'a day already holding 500 posts takes no new post');
select is(public.count_campaign_landing((now() at time zone 'America/Chicago')::date + 1, 'facebook', 'flood_1', ''),
  'counted', 'an existing post on that day still counts');

-- ---------------------------------------------------------------------------
-- Withdrawal, deletion request and account deletion
-- ---------------------------------------------------------------------------
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000002', 'instagram', 'social', 'daily_video_2026-12-19', null, now(), 'sign-up'),
  'stored', 'a second account keeps its campaign');
select is(public.erase_campaign_attribution('c4900000-0000-0000-0000-000000000002'), true, 'withdrawing measurement erases it');
select is(public.erase_campaign_attribution('c4900000-0000-0000-0000-000000000002'), false, 'erasing again finds nothing');

select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000003', 'tiktok', null, 'daily_video_2026-12-19', null, now(), 'checkout'),
  'stored', 'a third account keeps its campaign');
update public.consumer_accounts set account_status = 'deletion_pending', deletion_requested_at = now()
where user_id = 'c4900000-0000-0000-0000-000000000003';
select is((select count(*)::int from public.social_campaign_attributions where user_id = 'c4900000-0000-0000-0000-000000000003'), 0,
  'a deletion request removes the campaign at once');
select is(public.store_campaign_attribution('c4900000-0000-0000-0000-000000000003', 'tiktok', null, 'daily_video_2026-12-19', null, now(), 'checkout'),
  'ineligible', 'an account awaiting deletion stores nothing');

delete from auth.users where id = 'c4900000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.social_campaign_attributions where user_id = 'c4900000-0000-0000-0000-000000000001'), 0,
  'deleting the account deletes its campaign');

select * from finish();
rollback;
\ir ../helpers/assert-identity-model-restored.psql
