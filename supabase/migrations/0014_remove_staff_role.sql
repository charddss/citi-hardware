-- 0014: remove the staff role - only 'admin' and 'customer' remain
--
-- - existing staff accounts are promoted to admin (store access preserved)
-- - the user_role enum is rebuilt without 'staff'
-- - is_staff(), the gate used by every staff-facing RLS policy and RPC,
--   now means "active administrator" (all call sites keep working)
-- - the signup trigger only allows customer/admin; admin still needs the
--   access code (settings key staff_registration_code, unchanged)
-- - cancel_reservation audit label 'staff' -> 'admin'

-- ---------------------------------------------------------------------------
-- Promote staff accounts, then swap the enum. The whole block is skipped if
-- the enum no longer contains 'staff' (already migrated), because comparing
-- an enum column against a removed label raises 22P02. The profile protection
-- trigger is disabled while the migration runs without auth.uid().
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1
    from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'user_role' and e.enumlabel = 'staff'
  ) then
    alter table public.profiles disable trigger trg_protect_profile;

    update public.profiles
    set role = 'admin', updated_at = now()
    where role = 'staff';

    alter table public.profiles alter column role drop default;

    create type public.user_role_v2 as enum ('customer', 'admin');

    alter table public.profiles
      alter column role type public.user_role_v2
      using (
        case when role::text = 'admin'
          then 'admin'::public.user_role_v2
          else 'customer'::public.user_role_v2
        end
      );

    drop type public.user_role;
    alter type public.user_role_v2 rename to user_role;
    alter table public.profiles alter column role set default 'customer'::public.user_role;

    alter table public.profiles enable trigger trg_protect_profile;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Elevation gate: admin only (every RLS policy / storage policy that used
-- is_staff() now requires an active administrator).
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

-- ---------------------------------------------------------------------------
-- Signup: customer (free) / admin (access code). Any other requested role
-- falls back to customer.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
  v_code text := coalesce(new.raw_user_meta_data ->> 'access_code', '');
  v_expected text;
begin
  if v_role not in ('customer', 'admin') then
    v_role := 'customer';
  end if;

  if v_role = 'admin' then
    select value into v_expected from public.settings where key = 'staff_registration_code';
    if v_expected is null or v_expected = '' or v_code is distinct from v_expected then
      raise exception 'Invalid access code for admin registration.';
    end if;
  end if;

  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    v_role::public.user_role
  )
  on conflict (id) do update
  set email = excluded.email;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_reservation: same definition as 0009 with the audit actor label
-- corrected from 'staff' to 'admin'.
-- ---------------------------------------------------------------------------
create or replace function public.cancel_reservation(p_id uuid, p_reason text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_res public.reservations%rowtype;
  v_had_allocation boolean := false;
begin
  if v_user is null then
    raise exception 'You must be signed in.';
  end if;

  select * into v_res from public.reservations where id = p_id for update;
  if not found then
    raise exception 'Reservation not found.';
  end if;

  if v_res.customer_id <> v_user and not public.is_staff() then
    raise exception 'You can only cancel your own reservations.';
  end if;

  v_had_allocation := v_res.status in ('confirmed', 'ready_for_pickup');

  update public.reservations
  set status = 'cancelled',
      cancelled_at = now(),
      administrator_notes = case when coalesce(p_reason, '') = ''
        then administrator_notes else p_reason end,
      updated_at = now()
  where id = p_id
    and status in ('pending', 'confirmed', 'ready_for_pickup')
  returning * into v_res;

  if not found then
    raise exception 'This reservation can no longer be cancelled (status must be pending, confirmed, or ready for pickup).';
  end if;

  if v_had_allocation then
    perform public.release_allocation(p_id, 'Reservation cancelled');
  end if;

  perform public.write_audit('reservation_cancelled', 'reservation', p_id::text,
    jsonb_build_object('reservation_number', v_res.reservation_number,
      'released_allocation', v_had_allocation, 'by', case when v_res.customer_id = v_user then 'customer' else 'admin' end));

  return (select jsonb_build_object('id', r.id, 'status', r.status) from public.reservations r where r.id = p_id);
end;
$$;

grant execute on function public.cancel_reservation(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Settings description follows the new wording (key name kept).
-- ---------------------------------------------------------------------------
update public.settings
set description = 'Access code required to register as admin. Empty value disables admin self-registration.',
    updated_at = now()
where key = 'staff_registration_code';
