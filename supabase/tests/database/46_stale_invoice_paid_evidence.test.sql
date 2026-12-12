begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
\set phase7d_identity_model 'consumer-v1'
\ir ../helpers/select-identity-model.psql

-- B2: a first payment whose invoice.paid arrives after a newer subscription
-- event is ignored as stale before the synchronizer reads payment evidence.
-- The application then records the paid time through a reconciliation of the
-- snapshot it fetched (lib/billing/consumer-synchronizer.ts,
-- recordStalePaymentEvidence). This proves, on the real synchronizer, that the
-- stale event stays ignored, that the reconciliation stamps first_paid_at, and
-- that a later renewal failure then receives renewal grace, where without it
-- the paying customer was locked out at once.

set local role service_role;
select lives_ok($$select public.set_platform_identity_model('consumer-v1')$$, 'consumer identity model selected');
reset role;

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000461', 'authenticated', 'authenticated', 'stale-paid-a@example.invalid', crypt('ConsumerPass123', gen_salt('bf')), now(), '{}'),
  ('a0000000-0000-0000-0000-000000000462', 'authenticated', 'authenticated', 'stale-paid-b@example.invalid', crypt('ConsumerPass123', gen_salt('bf')), now(), '{}');
insert into public.billing_customers (id, owner_consumer_id, stripe_environment, stripe_customer_id) values
  ('a1000000-0000-0000-0000-000000000461', 'a0000000-0000-0000-0000-000000000461', 'test', 'cus_StalePaidA'),
  ('a1000000-0000-0000-0000-000000000462', 'a0000000-0000-0000-0000-000000000462', 'test', 'cus_StalePaidB');
insert into public.billing_webhook_events (id, stripe_event_id, event_type, stripe_environment, stripe_object_id, event_created_at, payload_sha256) values
  ('b4600000-0000-0000-0000-000000000001', 'evt_SpAUpdated', 'customer.subscription.updated', 'test', 'sub_StalePaidA', transaction_timestamp() - interval '2 hours', repeat('1', 64)),
  ('b4600000-0000-0000-0000-000000000002', 'evt_SpAPaid',    'invoice.paid',                  'test', 'in_StalePaidA1', transaction_timestamp() - interval '3 hours', repeat('2', 64)),
  ('b4600000-0000-0000-0000-000000000003', 'evt_SpAFailed',  'invoice.payment_failed',        'test', 'in_StalePaidA2', transaction_timestamp() + interval '1 minute', repeat('3', 64)),
  ('b4600000-0000-0000-0000-000000000011', 'evt_SpBUpdated', 'customer.subscription.updated', 'test', 'sub_StalePaidB', transaction_timestamp() - interval '2 hours', repeat('4', 64)),
  ('b4600000-0000-0000-0000-000000000012', 'evt_SpBPaid',    'invoice.paid',                  'test', 'in_StalePaidB1', transaction_timestamp() - interval '3 hours', repeat('5', 64)),
  ('b4600000-0000-0000-0000-000000000013', 'evt_SpBFailed',  'invoice.payment_failed',        'test', 'in_StalePaidB2', transaction_timestamp() + interval '1 minute', repeat('6', 64));

set local role service_role;

create or replace function pg_temp.sync(
  p_source text, p_event uuid, p_type text, p_owner uuid, p_customer text, p_sub text, p_status text,
  p_paid_at timestamptz, p_observed timestamptz
) returns text language sql as $$
  select public.synchronize_consumer_billing_subscription(
    p_source, p_event, p_type, p_owner, 'test', p_customer, p_sub, 'price_StalePaid', p_status,
    transaction_timestamp() - interval '3 hours', transaction_timestamp() + interval '30 days', false, null, null, null, null,
    null, p_paid_at, p_observed, 7, false);
$$;

-- Both customers: the subscription update lands first, the first payment's
-- invoice.paid (older event.created) lands after it and is stale.
select ok(public.claim_billing_webhook_event('b4600000-0000-0000-0000-000000000001'), 'A: update claimed');
select is(pg_temp.sync('webhook', 'b4600000-0000-0000-0000-000000000001', 'customer.subscription.updated', 'a0000000-0000-0000-0000-000000000461',
  'cus_StalePaidA', 'sub_StalePaidA', 'active', null, transaction_timestamp() - interval '2 hours'), 'subscription-active', 'A: active');
select ok(public.claim_billing_webhook_event('b4600000-0000-0000-0000-000000000011'), 'B: update claimed');
select is(pg_temp.sync('webhook', 'b4600000-0000-0000-0000-000000000011', 'customer.subscription.updated', 'a0000000-0000-0000-0000-000000000462',
  'cus_StalePaidB', 'sub_StalePaidB', 'active', null, transaction_timestamp() - interval '2 hours'), 'subscription-active', 'B: active');

select ok(public.claim_billing_webhook_event('b4600000-0000-0000-0000-000000000002'), 'A: late invoice.paid claimed');
select is(pg_temp.sync('webhook', 'b4600000-0000-0000-0000-000000000002', 'invoice.paid', 'a0000000-0000-0000-0000-000000000461',
  'cus_StalePaidA', 'sub_StalePaidA', 'active', transaction_timestamp() - interval '3 hours', transaction_timestamp() - interval '3 hours'),
  'stale_ignored', 'A: the late invoice.paid is stale');
select ok(public.claim_billing_webhook_event('b4600000-0000-0000-0000-000000000012'), 'B: late invoice.paid claimed');
select is(pg_temp.sync('webhook', 'b4600000-0000-0000-0000-000000000012', 'invoice.paid', 'a0000000-0000-0000-0000-000000000462',
  'cus_StalePaidB', 'sub_StalePaidB', 'active', transaction_timestamp() - interval '3 hours', transaction_timestamp() - interval '3 hours'),
  'stale_ignored', 'B: the late invoice.paid is stale');
select is((select first_paid_at from public.billing_subscriptions where stripe_subscription_id = 'sub_StalePaidA'), null::timestamptz,
  'the stale event alone records no payment (the defect)');
select is((select processing_state from public.billing_webhook_events where id = 'b4600000-0000-0000-0000-000000000002'), 'ignored',
  'the stale event receipt is ignored');

-- A only: the application's follow-up, a reconciliation of the fetched
-- snapshot carrying the invoice's paid time.
select is(pg_temp.sync('reconciliation', null, null, 'a0000000-0000-0000-0000-000000000461',
  'cus_StalePaidA', 'sub_StalePaidA', 'active', transaction_timestamp() - interval '3 hours', statement_timestamp()),
  'subscription-active', 'A: the payment evidence is recorded and the state is unchanged');
select is((select first_paid_at from public.billing_subscriptions where stripe_subscription_id = 'sub_StalePaidA'),
  transaction_timestamp() - interval '3 hours', 'A: first payment is the invoice''s paid time');
select is((select processing_state from public.billing_webhook_events where id = 'b4600000-0000-0000-0000-000000000002'), 'ignored',
  'A: the stale event stays ignored');

-- The next renewal fails for both.
select ok(public.claim_billing_webhook_event('b4600000-0000-0000-0000-000000000003'), 'A: renewal failure claimed');
select is(pg_temp.sync('webhook', 'b4600000-0000-0000-0000-000000000003', 'invoice.payment_failed', 'a0000000-0000-0000-0000-000000000461',
  'cus_StalePaidA', 'sub_StalePaidA', 'past_due', null, transaction_timestamp() + interval '1 minute'),
  'subscription-grace-period', 'A: a paying customer whose renewal fails gets renewal grace');
select isnt((select renewal_grace_ends_at from public.billing_subscriptions where stripe_subscription_id = 'sub_StalePaidA'), null::timestamptz,
  'A: grace has an end');
select ok(public.claim_billing_webhook_event('b4600000-0000-0000-0000-000000000013'), 'B: renewal failure claimed');
select is(pg_temp.sync('webhook', 'b4600000-0000-0000-0000-000000000013', 'invoice.payment_failed', 'a0000000-0000-0000-0000-000000000462',
  'cus_StalePaidB', 'sub_StalePaidB', 'past_due', null, transaction_timestamp() + interval '1 minute'),
  'subscription-past-due', 'B (no follow-up): the same customer is locked out at once, the defect B2 describes');

reset role;
select * from finish();
rollback;
