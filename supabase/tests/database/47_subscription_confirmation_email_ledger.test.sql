-- B4: the subscription confirmation email is claimed once per subscription in
-- a table no browser can reach. The insert is the claim.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = extensions, public;
select no_plan();

select has_table('public', 'billing_confirmation_emails', 'the confirmation ledger exists');
select col_is_pk('public', 'billing_confirmation_emails', array['stripe_environment', 'stripe_subscription_id'], 'one row per subscription and environment');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.billing_confirmation_emails'::regclass), 'RLS is enabled and forced');
select is((select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'billing_confirmation_emails'), 0, 'no policy opens it');
select is((select count(*)::int from unnest(array['anon', 'authenticated']) as role_name,
  unnest(array['select', 'insert', 'update', 'delete', 'truncate']) as privilege
  where has_table_privilege(role_name, 'public.billing_confirmation_emails', privilege)), 0, 'a browser role holds no privilege on it');
select ok(not has_table_privilege('service_role', 'public.billing_confirmation_emails', 'update'), 'the server cannot rewrite a claim');
select ok(not has_table_privilege('service_role', 'public.billing_confirmation_emails', 'truncate'), 'nor empty the ledger');

create or replace function pg_temp.claim(p_environment text, p_subscription text) returns int language plpgsql as $$
declare claimed int;
begin
  insert into public.billing_confirmation_emails (stripe_environment, stripe_subscription_id) values (p_environment, p_subscription) on conflict do nothing;
  get diagnostics claimed = row_count;
  return claimed;
end $$;
grant execute on function pg_temp.claim(text, text) to service_role;

set local role service_role;
select is(pg_temp.claim('test', 'sub_LedgerOne'), 1, 'the first claim wins');
select is(pg_temp.claim('test', 'sub_LedgerOne'), 0, 'a later claim for the same subscription gets nothing');
select is(pg_temp.claim('live', 'sub_LedgerOne'), 1, 'environments are separate');
select throws_ok($$ insert into public.billing_confirmation_emails (stripe_environment, stripe_subscription_id) values ('test', 'cus_NotASub') $$,
  '23514', null, 'only subscription ids are accepted');
delete from public.billing_confirmation_emails where stripe_environment = 'test' and stripe_subscription_id = 'sub_LedgerOne';
select is(pg_temp.claim('test', 'sub_LedgerOne'), 1, 'a released claim can be taken again');
reset role;

select * from finish();
rollback;
