-- Limits on the parts of the shop anyone on the internet can call.
--
-- Run after the other files here: it replaces find_mystery_group_by_code()
-- (mystery_pricing.sql), get_review_invite() (review_invites.sql) and the read
-- policies of two photo buckets. Safe to run again.

-- ── emails ──────────────────────────────────────────────────
-- The two mail functions answer to the public key, so without this anyone
-- could have the shop mail any address as often as they liked. Each one asks
-- here first. Only a hash of the address is kept, and only for two days.
create table if not exists public.mail_log_raw (
  id             bigint generated always as identity primary key,
  created_date   timestamptz not null default now(),
  kind           text not null,
  order_id       text,
  recipient_hash text
);
alter table public.mail_log_raw enable row level security;
revoke all on public.mail_log_raw from anon, authenticated;

create or replace function public.claim_mail(p_kind text, p_order_id text default null, p_email text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  mail text := lower(btrim(coalesce(p_email, '')));
  hash text := md5(mail);
begin
  -- One at a time, so a burst of parallel calls cannot slip past the counts.
  perform pg_advisory_xact_lock(hashtext('claim_mail'));
  delete from public.mail_log_raw where created_date < now() - interval '2 days';

  if p_kind = 'confirmation' then
    -- Only for an order that was just placed, and only to its own address.
    if mail = '' or not exists (
      select 1 from public.interest_requests_raw r
       where r.order_id = p_order_id
         and lower(btrim(coalesce(r.email, ''))) = mail
         and r.created_date > now() - interval '1 hour'
    ) then
      return 'no_order';
    end if;
    if exists (select 1 from public.mail_log_raw where kind = p_kind and order_id = p_order_id) then
      return 'duplicate';
    end if;
    if (select count(*) from public.mail_log_raw
         where kind = p_kind and recipient_hash = hash and created_date > now() - interval '1 day') >= 5
       or (select count(*) from public.mail_log_raw
            where kind = p_kind and created_date > now() - interval '1 hour') >= 40 then
      return 'limited';
    end if;
  elsif p_kind = 'admin' then
    if (select count(*) from public.mail_log_raw
         where kind = p_kind and created_date > now() - interval '1 hour') >= 60 then
      return 'limited';
    end if;
  else
    return 'bad_kind';
  end if;

  insert into public.mail_log_raw (kind, order_id, recipient_hash)
  values (p_kind, left(p_order_id, 100), case when mail = '' then null else hash end);
  return 'ok';
end;
$$;
revoke all on function public.claim_mail(text, text, text) from public, anon, authenticated;
grant execute on function public.claim_mail(text, text, text) to service_role;

-- ── mystery box organiser codes ─────────────────────────────
-- Five digits open a group, so guessing has to be slow. After 15 wrong codes
-- in an hour, from anyone, the lookup stops answering until the hour passes.
-- Organisers on their own phone do not use the code and notice nothing.
create table if not exists public.group_code_misses_raw (
  id           bigint generated always as identity primary key,
  created_date timestamptz not null default now()
);
alter table public.group_code_misses_raw enable row level security;
revoke all on public.group_code_misses_raw from anon, authenticated;

create or replace function public.find_mystery_group_by_code(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  g mystery_groups_raw;
  digits text := regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g');
begin
  if length(digits) <> 5 then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  perform pg_advisory_xact_lock(hashtext('group_code'));
  delete from group_code_misses_raw where created_date < now() - interval '1 hour';
  if (select count(*) from group_code_misses_raw) >= 15 then
    return jsonb_build_object('ok', false, 'reason', 'busy');
  end if;
  select * into g from mystery_groups_raw where code = digits;
  if g.id is null or g.created_date < now() - interval '30 days' then
    insert into group_code_misses_raw default values;
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'id', g.id, 'owner_token', g.owner_token,
                            'owner_name', g.owner_name, 'code', g.code, 'closed', g.closed);
end;
$$;

-- ── customers' photos ───────────────────────────────────────
-- Both buckets are public, so a photo opens by its address without a policy.
-- A read policy only added the ability to list every file in them.
drop policy if exists "public read request images" on storage.objects;
drop policy if exists "public read review images" on storage.objects;
drop policy if exists "admin list customer images" on storage.objects;
create policy "admin list customer images" on storage.objects for select
  using (bucket_id in ('request-images', 'review-images') and (select public.is_admin()));

-- ── anonymous reviews ───────────────────────────────────────
-- An approved review is readable by everyone, name included, even when the
-- page shows it as anonymous. The name is moved to a table only the admin can
-- read, and comes back if the review stops being anonymous.
create table if not exists public.review_names_raw (
  review_id text primary key references public.reviews_raw(id) on delete cascade
            deferrable initially deferred,
  name      text not null
);
alter table public.review_names_raw enable row level security;
revoke all on public.review_names_raw from anon;
drop policy if exists "admin full access review names" on public.review_names_raw;
create policy "admin full access review names" on public.review_names_raw for all
  using ((select public.is_admin())) with check ((select public.is_admin()));

create or replace function public.hide_anonymous_reviewer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_anonymous then
    if btrim(coalesce(new.reviewer_name, '')) <> '' then
      insert into public.review_names_raw (review_id, name) values (new.id, new.reviewer_name)
      on conflict (review_id) do update set name = excluded.name;
      new.reviewer_name := '';
    end if;
  elsif btrim(coalesce(new.reviewer_name, '')) = '' then
    new.reviewer_name := coalesce(
      (select n.name from public.review_names_raw n where n.review_id = new.id), new.reviewer_name);
  end if;
  return new;
end;
$$;
revoke all on function public.hide_anonymous_reviewer() from public, anon, authenticated;
drop trigger if exists hide_anonymous_reviewer on public.reviews_raw;
create trigger hide_anonymous_reviewer before insert or update on public.reviews_raw
  for each row execute function public.hide_anonymous_reviewer();

-- Reviews already there go through the trigger once.
update public.reviews_raw set reviewer_name = reviewer_name
 where is_anonymous and btrim(coalesce(reviewer_name, '')) <> '';

-- The id of a review link is on the review it produced (created_by), so a used
-- link no longer says who it was sent to. The page does not show it by then.
create or replace function public.get_review_invite(p_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  inv review_invites_raw;
begin
  select * into inv from review_invites_raw where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if inv.used_at is not null then
    return jsonb_build_object('ok', true, 'name', '', 'used', true,
      'expired', inv.created_date <= now() - interval '60 days', 'items', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'ok', true,
    'name', split_part(coalesce(inv.full_name, ''), ' ', 1),
    'used', false,
    'expired', inv.created_date <= now() - interval '60 days',
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'shirt_id', x.shirt_id, 'name', x.shirt_name, 'size', x.wanted_size, 'image', x.main_image
      ))
      from (
        select distinct on (r.shirt_id) r.shirt_id, r.shirt_name, r.wanted_size, s.main_image
        from interest_requests_raw r
        left join shirts_raw s on s.id = r.shirt_id
        where coalesce(r.order_id, r.id) = inv.order_id and r.shirt_id is not null
        order by r.shirt_id, r.created_date
      ) x
    ), '[]'::jsonb)
  );
end;
$$;
