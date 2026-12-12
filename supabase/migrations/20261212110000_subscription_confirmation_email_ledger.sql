-- Subscription confirmation email: sent once per subscription, durably.
--
-- The confirmation (trial started / subscription started) was de-duplicated
-- only by Resend's Idempotency-Key, which Resend honours for 24 hours. A second
-- trigger for the same subscription after that window (a webhook retried late,
-- a second setup Checkout that reuses the subscription) would send it again.
--
-- One row per subscription, inserted (claimed) immediately before the send.
-- The insert is the claim: ON CONFLICT DO NOTHING lets exactly one caller win.
-- A send the provider definitely refused deletes the row so a later trigger may
-- try again. Nothing here is a billing fact; access never reads it.
--
-- Additive only. The application treats an unavailable ledger as "not claimed"
-- and falls back to the Resend key, so deploying the application before this
-- migration changes nothing.

create table public.billing_confirmation_emails (
  stripe_environment text not null check (stripe_environment in ('test', 'live')),
  stripe_subscription_id text not null check (stripe_subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  claimed_at timestamptz not null default statement_timestamp(),
  primary key (stripe_environment, stripe_subscription_id)
);

alter table public.billing_confirmation_emails enable row level security;
alter table public.billing_confirmation_emails force row level security;
revoke all on table public.billing_confirmation_emails from public, anon, authenticated, service_role;
grant select, insert, delete on table public.billing_confirmation_emails to service_role;
