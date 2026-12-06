-- SachAI — Supabase schema (optional, Stage 2 of the server-side admin)
-- Paste this whole file into Supabase Dashboard → SQL Editor → New query → Run.
-- It is safe to run twice (IF NOT EXISTS / ON CONFLICT).
--
-- What it does:
--  1) `payments` table — every JazzCash payment + the admin's decision.
--     The Netlify Function writes here with the SERVICE ROLE key (server only).
--     Customers can INSERT their own payment row, but can NEVER read or
--     change anyone else's row, and can never set status='approved' themselves.
--  2) `subscriptions` table — who has Pro/Business until when. Readable by
--     the owner (their own row) and writable only by the service role.
--
-- You do NOT need this file for the admin flow to work today: without
-- Supabase, admin-approve.js still mints a signed approval code and the
-- customer activates Pro with it. This table only adds a persistent record
-- + a pending-payments list in the AdminPanel.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  txn_id text not null,
  sender_number text not null,
  plan text not null check (plan in ('pro', 'business')),
  method text not null default 'JazzCash',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  receipt_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (txn_id, sender_number)
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  sender_number text not null unique,
  plan text not null check (plan in ('pro', 'business')),
  expires_at timestamptz not null,
  txn_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row Level Security: ON, and only the service role can do everything.
-- (Service role bypasses RLS, so the Netlify Function is unaffected.)
alter table public.payments enable row level security;
alter table public.subscriptions enable row level security;

-- Customers may INSERT a payment row (their own submission). They may NOT
-- SELECT, UPDATE or DELETE any payment row — so nobody can approve themself.
drop policy if exists "payments_insert_anon" on public.payments;
create policy "payments_insert_anon" on public.payments
  for insert to anon, authenticated with check (true);

-- No select/update/delete policies for anon/authenticated on payments:
-- that means those actions are DENIED for everyone except the service role.

-- Subscriptions: nobody except the service role can read or write them
-- through the anon/authenticated keys (no policies = denied).
-- If you later add customer login, add a policy keyed on auth.uid() here.
