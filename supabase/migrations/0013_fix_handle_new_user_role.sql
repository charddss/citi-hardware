-- 0013: fix handle_new_user() role type mismatch
--
-- 0011 declared v_role as text and bound it directly to profiles.role (enum
-- user_role), so Postgres raised 42804 on EVERY signup (GoTrue masks any
-- trigger error as 500 "Database error saving new user"). The role is
-- validated as text first, then cast to user_role at insert time.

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
  if v_role not in ('customer', 'staff', 'admin') then
    v_role := 'customer';
  end if;

  if v_role in ('staff', 'admin') then
    select value into v_expected from public.settings where key = 'staff_registration_code';
    if v_expected is null or v_expected = '' or v_code is distinct from v_expected then
      raise exception 'Invalid access code for staff or admin registration.';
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
