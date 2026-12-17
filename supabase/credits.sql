-- Store credit.
--
-- Run once in the Supabase SQL editor. Safe to run again.
--
-- A customer's credit is not a number stored against them but the sum of a
-- ledger: every credit earned is a positive row, every credit spent a negative
-- one, and the balance is the total. A balance that can only be derived cannot
-- drift out of step with what was granted and spent, and every change has a row
-- that says when it happened, why, and for which order.
--
-- Credit belongs to a signed-in account (auth.uid()), never to an email address
-- someone typed into a form. Customers can read their own rows and nothing
-- else; nothing is written from the browser except through the functions below.

-- 1. The ledger -----------------------------------------------------------------

create table if not exists credit_ledger_raw (
  id            text primary key default gen_random_uuid()::text,
  created_date  timestamptz default now(),
  user_id       text not null,
  email         text,
  -- Shekels. Positive: credit in. Negative: credit used.
  amount        numeric not null check (amount <> 0),
  -- order_reward: earned on a completed order. manual: the admin added or took
  -- some. spend: used at checkout. refund: a spend whose order never saved.
  reason        text not null check (reason in ('order_reward', 'manual', 'spend', 'refund')),
  order_id      text,
  note          text,
  created_by    text
);

create index if not exists credit_ledger_user_idx on credit_ledger_raw (user_id);

-- One reward, one spend and one refund per order, whatever is clicked twice.
create unique index if not exists credit_ledger_once_per_order
  on credit_ledger_raw (order_id, reason)
  where order_id is not null and reason in ('order_reward', 'spend', 'refund');

alter table credit_ledger_raw enable row level security;

drop policy if exists "customers read their own credit" on credit_ledger_raw;
create policy "customers read their own credit" on credit_ledger_raw for select
  using (user_id = auth.uid()::text);

drop policy if exists "admin full access credit" on credit_ledger_raw;
create policy "admin full access credit" on credit_ledger_raw for all
  using (public.is_admin()) with check (public.is_admin());

-- 2. The balance --------------------------------------------------------------

create or replace function public.my_credit_balance()
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0) from credit_ledger_raw where user_id = auth.uid()::text;
$$;

-- 3. Spending at checkout -----------------------------------------------------
-- Takes what the customer asked to use, never more than they have, and records
-- it against the order. The row is written before the order is, and refunded
-- by refund_credits() if the order then fails to save.

create or replace function public.spend_credits(p_order_id text, p_amount numeric)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  amt numeric := floor(coalesce(p_amount, 0));
  bal numeric;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_signed_in');
  end if;
  if amt <= 0 or coalesce(trim(p_order_id), '') = '' then
    return jsonb_build_object('ok', false, 'reason', 'bad_amount');
  end if;
  -- Two checkouts at once cannot both spend the same credit.
  perform pg_advisory_xact_lock(hashtext('credit:' || uid));
  select coalesce(sum(amount), 0) into bal from credit_ledger_raw where user_id = uid;
  if amt > bal then
    return jsonb_build_object('ok', false, 'reason', 'insufficient', 'balance', bal);
  end if;
  begin
    insert into credit_ledger_raw (user_id, email, amount, reason, order_id)
    values (uid, lower(auth.jwt() ->> 'email'), -amt, 'spend', left(p_order_id, 100));
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'duplicate');
  end;
  return jsonb_build_object('ok', true, 'spent', amt, 'balance', bal - amt);
end;
$$;

-- 4. Giving it back -------------------------------------------------------------
-- Only for a spend whose order was never saved: if the order exists, the credit
-- went with it and only the admin can reverse that.

create or replace function public.refund_credits(p_order_id text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  spent numeric;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_signed_in');
  end if;
  if exists (select 1 from interest_requests_raw where order_id = p_order_id) then
    return jsonb_build_object('ok', false, 'reason', 'order_exists');
  end if;
  select -amount into spent from credit_ledger_raw
    where user_id = uid and order_id = p_order_id and reason = 'spend';
  if spent is null then
    return jsonb_build_object('ok', false, 'reason', 'nothing_to_refund');
  end if;
  begin
    insert into credit_ledger_raw (user_id, email, amount, reason, order_id, note)
    values (uid, lower(auth.jwt() ->> 'email'), spent, 'refund', left(p_order_id, 100), 'ההזמנה לא נשמרה');
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'already_refunded');
  end;
  return jsonb_build_object('ok', true, 'refunded', spent);
end;
$$;

-- 5. The admin ----------------------------------------------------------------
-- Add or take credit by the email of the account. A positive amount adds, a
-- negative one takes away.

create or replace function public.admin_adjust_credits(p_email text, p_amount numeric, p_note text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid uuid;
  amt numeric := round(coalesce(p_amount, 0));
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if amt = 0 then
    return jsonb_build_object('ok', false, 'reason', 'bad_amount');
  end if;
  select id into uid from auth.users where lower(email) = lower(trim(coalesce(p_email, ''))) limit 1;
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'no_account');
  end if;
  insert into credit_ledger_raw (user_id, email, amount, reason, note, created_by)
  values (uid::text, lower(trim(p_email)), amt, 'manual', left(p_note, 300), lower(auth.jwt() ->> 'email'));
  return jsonb_build_object('ok', true,
    'balance', (select coalesce(sum(amount), 0) from credit_ledger_raw where user_id = uid::text));
end;
$$;

-- The credit earned by a completed order, once. The account is the one the order
-- was placed from; an order placed as a guest has none and earns nothing.

create or replace function public.admin_award_order_credits(p_order_id text, p_amount numeric)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid text;
  mail text;
  amt numeric := floor(coalesce(p_amount, 0));
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if amt <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'bad_amount');
  end if;
  select nullif(user_id, ''), lower(email) into uid, mail
    from interest_requests_raw where order_id = p_order_id and coalesce(user_id, '') <> '' limit 1;
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'guest');
  end if;
  begin
    insert into credit_ledger_raw (user_id, email, amount, reason, order_id, created_by)
    values (uid, mail, amt, 'order_reward', left(p_order_id, 100), lower(auth.jwt() ->> 'email'));
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'already_awarded');
  end;
  return jsonb_build_object('ok', true, 'awarded', amt);
end;
$$;

revoke all on function public.my_credit_balance() from public;
revoke all on function public.spend_credits(text, numeric) from public;
revoke all on function public.refund_credits(text) from public;
revoke all on function public.admin_adjust_credits(text, numeric, text) from public;
revoke all on function public.admin_award_order_credits(text, numeric) from public;
revoke execute on function public.my_credit_balance() from anon;
revoke execute on function public.spend_credits(text, numeric) from anon;
revoke execute on function public.refund_credits(text) from anon;
revoke execute on function public.admin_adjust_credits(text, numeric, text) from anon;
revoke execute on function public.admin_award_order_credits(text, numeric) from anon;
grant execute on function public.my_credit_balance() to authenticated;
grant execute on function public.spend_credits(text, numeric) to authenticated;
grant execute on function public.refund_credits(text) to authenticated;
grant execute on function public.admin_adjust_credits(text, numeric, text) to authenticated;
grant execute on function public.admin_award_order_credits(text, numeric) to authenticated;
