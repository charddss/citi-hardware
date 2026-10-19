-- 0011: optional role selection at registration, protected by an access code
--
-- Customers can still self-register freely. Choosing staff/admin requires the
-- store's access code (settings key staff_registration_code). The code row is
-- hidden from non-staff via RLS, and the signup trigger verifies it server-side
-- so the check cannot be bypassed by calling the Auth API directly.

-- ---------------------------------------------------------------------------
-- Access code setting
-- ---------------------------------------------------------------------------
insert into public.settings (key, value, description) values
  ('staff_registration_code', 'CITIHARD2026', 'Access code required to register as staff or admin. Empty value disables staff/admin self-registration.')
on conflict (key) do update set
  value = excluded.value,
  description = excluded.description,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- Hide the access code from everyone except staff/admin
-- ---------------------------------------------------------------------------
drop policy if exists settings_select_all on public.settings;
drop policy if exists settings_select_public on public.settings;
create policy settings_select_public on public.settings for select
  using (key <> 'staff_registration_code' or public.is_staff());

-- ---------------------------------------------------------------------------
-- Signup honors metadata role + access code (authoritative server-side check)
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
    v_role
  )
  on conflict (id) do update
  set email = excluded.email;
  return new;
end;
$$;
