-- 0007: triggers, storage bucket, and function grants

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated on public.products;
create trigger trg_products_updated
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_inventory_updated on public.inventory;
create trigger trg_inventory_updated
  before update on public.inventory
  for each row execute function public.set_updated_at();

drop trigger if exists trg_quotations_updated on public.quotations;
create trigger trg_quotations_updated
  before update on public.quotations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reservations_updated on public.reservations;
create trigger trg_reservations_updated
  before update on public.reservations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_settings_updated on public.settings;
create trigger trg_settings_updated
  before update on public.settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-create a profile row for every new auth user (server-side)
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  on conflict (id) do update
  set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Customers cannot change their own role or active flag
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.role is distinct from old.role and not public.is_admin_role() then
      raise exception 'Only administrators can change user roles.';
    end if;
    if new.is_active is distinct from old.is_active and not public.is_admin_role() then
      raise exception 'Only administrators can activate or deactivate accounts.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- ---------------------------------------------------------------------------
-- Product image storage bucket (public read, staff write)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists product_images_staff_insert on storage.objects;
create policy product_images_staff_insert on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_staff());

drop policy if exists product_images_staff_update on storage.objects;
create policy product_images_staff_update on storage.objects
  for update using (bucket_id = 'product-images' and public.is_staff());

drop policy if exists product_images_staff_delete on storage.objects;
create policy product_images_staff_delete on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_staff());

-- ---------------------------------------------------------------------------
-- RPC grants: workflow functions are for signed-in users only.
-- (Authorization inside each function further restricts to owner/staff/admin.
--  is_staff()/is_admin_role() stay executable by everyone because RLS policies
--  reference them for anonymous catalog reads.)
-- ---------------------------------------------------------------------------
revoke execute on function public.submit_reservation(jsonb, text) from public, anon;
revoke execute on function public.confirm_reservation(uuid) from public, anon;
revoke execute on function public.reject_reservation(uuid, text) from public, anon;
revoke execute on function public.cancel_reservation(uuid, text) from public, anon;
revoke execute on function public.expire_reservations() from public, anon;
revoke execute on function public.mark_ready_for_pickup(uuid, text) from public, anon;
revoke execute on function public.complete_reservation(uuid) from public, anon;
revoke execute on function public.create_quotation(jsonb, text) from public, anon;
revoke execute on function public.update_quotation(uuid, text, jsonb, text) from public, anon;
revoke execute on function public.cancel_quotation(uuid) from public, anon;
revoke execute on function public.expire_quotations() from public, anon;
revoke execute on function public.stock_receive(uuid, integer, text) from public, anon;
revoke execute on function public.stock_deduct(uuid, integer, text) from public, anon;
revoke execute on function public.adjust_stock(uuid, integer, text) from public, anon;
revoke execute on function public.create_product(text, text, text, uuid, text, text, numeric, integer, boolean, integer) from public, anon;
revoke execute on function public.update_product(uuid, text, text, text, uuid, text, text, numeric, integer, boolean) from public, anon;
revoke execute on function public.set_product_active(uuid, boolean) from public, anon;
revoke execute on function public.set_user_role(uuid, text) from public, anon;
revoke execute on function public.set_user_active(uuid, boolean) from public, anon;
revoke execute on function public.write_audit(text, text, text, jsonb) from public, anon;
revoke execute on function public.write_movement(uuid, public.movement_type, integer, integer, integer, integer, integer, text, text, text) from public, anon;
revoke execute on function public.release_allocation(uuid, text) from public, anon;

grant execute on function public.submit_reservation(jsonb, text) to authenticated;
grant execute on function public.confirm_reservation(uuid) to authenticated;
grant execute on function public.reject_reservation(uuid, text) to authenticated;
grant execute on function public.cancel_reservation(uuid, text) to authenticated;
grant execute on function public.expire_reservations() to authenticated;
grant execute on function public.mark_ready_for_pickup(uuid, text) to authenticated;
grant execute on function public.complete_reservation(uuid) to authenticated;
grant execute on function public.create_quotation(jsonb, text) to authenticated;
grant execute on function public.update_quotation(uuid, text, jsonb, text) to authenticated;
grant execute on function public.cancel_quotation(uuid) to authenticated;
grant execute on function public.expire_quotations() to authenticated;
grant execute on function public.stock_receive(uuid, integer, text) to authenticated;
grant execute on function public.stock_deduct(uuid, integer, text) to authenticated;
grant execute on function public.adjust_stock(uuid, integer, text) to authenticated;
grant execute on function public.create_product(text, text, text, uuid, text, text, numeric, integer, boolean, integer) to authenticated;
grant execute on function public.update_product(uuid, text, text, text, uuid, text, text, numeric, integer, boolean) to authenticated;
grant execute on function public.set_product_active(uuid, boolean) to authenticated;
grant execute on function public.set_user_role(uuid, text) to authenticated;
grant execute on function public.set_user_active(uuid, boolean) to authenticated;
