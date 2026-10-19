-- 0006: Row Level Security policies
-- Rules:
--   * Public can read active products + availability only.
--   * Customers read their own quotations/reservations and profile.
--   * Staff read everything operational; writes go through SECURITY DEFINER
--     functions that enforce authorization server-side.
--   * Inventory, movements, and audit logs are never client-writable.

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.stock_movements enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_items enable row level security;
alter table public.audit_logs enable row level security;
alter table public.settings enable row level security;

-- profiles -------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_staff());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());
-- role / is_active changes are blocked by trg_protect_profile for non-admins.

-- categories -----------------------------------------------------------------
drop policy if exists categories_select_all on public.categories;
create policy categories_select_all on public.categories for select
  using (true);

drop policy if exists categories_write_staff on public.categories;
create policy categories_write_staff on public.categories for all
  using (public.is_staff())
  with check (public.is_staff());

-- products (reads for catalog; writes only via admin functions) -------------
drop policy if exists products_select on public.products;
create policy products_select on public.products for select
  using (is_active = true or public.is_staff());

-- inventory / movements / audit (readable by staff only, function-written) --
drop policy if exists inventory_select_staff on public.inventory;
create policy inventory_select_staff on public.inventory for select
  using (public.is_staff());

drop policy if exists movements_select_staff on public.stock_movements;
create policy movements_select_staff on public.stock_movements for select
  using (public.is_staff());

drop policy if exists audit_select_staff on public.audit_logs;
create policy audit_select_staff on public.audit_logs for select
  using (public.is_staff());

-- quotations -----------------------------------------------------------------
drop policy if exists quotations_select on public.quotations;
create policy quotations_select on public.quotations for select
  using (customer_id = auth.uid() or public.is_staff());

drop policy if exists quotation_items_select on public.quotation_items;
create policy quotation_items_select on public.quotation_items for select
  using (exists (
    select 1 from public.quotations q
    where q.id = quotation_id
      and (q.customer_id = auth.uid() or public.is_staff())
  ));

-- reservations ---------------------------------------------------------------
drop policy if exists reservations_select on public.reservations;
create policy reservations_select on public.reservations for select
  using (customer_id = auth.uid() or public.is_staff());

drop policy if exists reservation_items_select on public.reservation_items;
create policy reservation_items_select on public.reservation_items for select
  using (exists (
    select 1 from public.reservations r
    where r.id = reservation_id
      and (r.customer_id = auth.uid() or public.is_staff())
  ));

-- settings (store info public; writes restricted to administrators) ---------
drop policy if exists settings_select_all on public.settings;
create policy settings_select_all on public.settings for select
  using (true);

drop policy if exists settings_insert_admin on public.settings;
create policy settings_insert_admin on public.settings for insert
  with check (public.is_admin_role());

drop policy if exists settings_update_admin on public.settings;
create policy settings_update_admin on public.settings for update
  using (public.is_admin_role())
  with check (public.is_admin_role());

drop policy if exists settings_delete_admin on public.settings;
create policy settings_delete_admin on public.settings for delete
  using (public.is_admin_role());
