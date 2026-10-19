-- 0004: helpers + reservation workflow functions (atomic, concurrency-safe)
-- All functions are SECURITY DEFINER with a locked search_path.

-- ---------------------------------------------------------------------------
-- Helpers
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
    where id = auth.uid() and role in ('admin', 'staff') and is_active = true
  );
$$;

create or replace function public.is_admin_role()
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

create or replace function public.write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text default '',
  p_details jsonb default '{}'::jsonb
) returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_logs (user_id, action, entity_type, entity_id, details)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

create or replace function public.gen_quotation_number()
returns text
language plpgsql
set search_path = public
as $$
declare
  v_number text;
  v_i int := 0;
begin
  loop
    v_number := 'QT-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when v_i > 30 or not exists (
      select 1 from public.quotations where quotation_number = v_number
    );
    v_i := v_i + 1;
  end loop;
  return v_number;
end;
$$;

create or replace function public.gen_reservation_number()
returns text
language plpgsql
set search_path = public
as $$
declare
  v_number text;
  v_i int := 0;
begin
  loop
    v_number := 'RSV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when v_i > 30 or not exists (
      select 1 from public.reservations where reservation_number = v_number
    );
    v_i := v_i + 1;
  end loop;
  return v_number;
end;
$$;

create or replace function public.reservation_expiry_hours()
returns integer
language sql
security definer
set search_path = public
stable
as $$
  select greatest(coalesce(
    (select value from public.settings where key = 'reservation_expiration_hours')::integer,
    48), 1);
$$;

-- Records a movement row. Caller must have already applied the inventory change.
create or replace function public.write_movement(
  p_product_id uuid,
  p_type public.movement_type,
  p_quantity integer,
  p_prev_stock integer,
  p_new_stock integer,
  p_prev_alloc integer,
  p_new_alloc integer,
  p_ref_type text default '',
  p_ref_id text default '',
  p_notes text default ''
) returns void
language sql
security definer
set search_path = public
as $$
  insert into public.stock_movements (
    product_id, movement_type, quantity,
    previous_stock, new_stock, previous_allocated, new_allocated,
    reference_type, reference_id, notes, performed_by
  ) values (
    p_product_id, p_type, p_quantity,
    p_prev_stock, p_new_stock, p_prev_alloc, p_new_alloc,
    p_ref_type, p_ref_id, p_notes, auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- submit_reservation: customer creates a pending reservation (no allocation yet)
-- items jsonb: [{"product_id": "uuid", "quantity": 2}, ...]
-- ---------------------------------------------------------------------------
create or replace function public.submit_reservation(
  p_items jsonb,
  p_notes text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_item jsonb;
  v_product public.products%rowtype;
  v_available integer;
  v_qty integer;
  v_existing integer;
  v_res_id uuid;
  v_number text;
  v_total numeric(12,2) := 0;
  v_name text := '';
  v_email text := '';
  v_phone text := '';
begin
  if v_user is null then
    raise exception 'You must be signed in to reserve products.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Reservation must contain at least one product.';
  end if;

  select coalesce(full_name, ''), coalesce(email, ''), coalesce(phone, '')
    into v_name, v_email, v_phone
  from public.profiles where id = v_user;
  if not found then
    raise exception 'Your customer profile was not found. Please sign in again.';
  end if;

  v_number := public.gen_reservation_number();

  insert into public.reservations (
    reservation_number, customer_id, customer_notes,
    customer_name, customer_email, customer_phone
  ) values (
    v_number, v_user, coalesce(p_notes, ''), v_name, v_email, v_phone
  ) returning id into v_res_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Invalid quantity for a selected product.';
    end if;

    select * into v_product
    from public.products
    where id = (v_item->>'product_id')::uuid and is_active = true;
    if not found then
      raise exception 'One of the selected products is unavailable.';
    end if;

    select greatest(coalesce(i.physical_stock, 0) - coalesce(i.allocated_stock, 0), 0)
      into v_available
    from public.inventory i
    where i.product_id = v_product.id;
    v_available := coalesce(v_available, 0);

    -- Merge duplicate product lines: check the COMBINED quantity against stock.
    select coalesce(quantity, 0) into v_existing
    from public.reservation_items
    where reservation_id = v_res_id and product_id = v_product.id;

    if coalesce(v_existing, 0) + v_qty > v_available then
      raise exception 'Insufficient available stock for % (available: % %).',
        v_product.name, v_available, v_product.unit;
    end if;

    if v_existing is not null then
      update public.reservation_items
      set quantity = quantity + v_qty,
          subtotal = (quantity + v_qty) * unit_price_snapshot
      where reservation_id = v_res_id and product_id = v_product.id;
    else
      insert into public.reservation_items (
        reservation_id, product_id, product_name_snapshot,
        quantity, unit_price_snapshot, subtotal
      ) values (
        v_res_id, v_product.id, v_product.name,
        v_qty, v_product.price, v_qty * v_product.price
      );
    end if;

    select coalesce(sum(subtotal), 0) into v_total
    from public.reservation_items where reservation_id = v_res_id;
  end loop;

  update public.reservations set subtotal = v_total, updated_at = now() where id = v_res_id;
  perform public.write_audit('reservation_submitted', 'reservation', v_res_id::text,
    jsonb_build_object('reservation_number', v_number));

  return (
    select jsonb_build_object(
      'id', r.id,
      'reservation_number', r.reservation_number,
      'status', r.status,
      'subtotal', r.subtotal
    )
    from public.reservations r where r.id = v_res_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- confirm_reservation: staff confirms pending reservation, allocating stock once
-- ---------------------------------------------------------------------------
create or replace function public.confirm_reservation(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
  v_item record;
  v_prev_stock integer;
  v_prev_alloc integer;
  v_new_alloc integer;
  v_available integer;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can confirm reservations.';
  end if;

  select * into v_res from public.reservations where id = p_id for update;
  if not found then
    raise exception 'Reservation not found.';
  end if;
  if v_res.status <> 'pending' then
    raise exception 'Only pending reservations can be confirmed (current status: %).', v_res.status;
  end if;

  -- Lock inventory rows in a stable order to avoid deadlocks between
  -- competing confirmations, then re-check availability under the lock.
  for v_item in
    select ri.product_id, ri.quantity
    from public.reservation_items ri
    where ri.reservation_id = p_id
    order by ri.product_id
  loop
    select coalesce(i.physical_stock, 0), coalesce(i.allocated_stock, 0)
      into v_prev_stock, v_prev_alloc
    from public.inventory i
    where i.product_id = v_item.product_id
    for update;

    if not found then
      raise exception 'Inventory record is missing for a reserved product.';
    end if;

    v_available := v_prev_stock - v_prev_alloc;
    if v_item.quantity > v_available then
      raise exception 'Insufficient available stock to confirm this reservation (available: %).',
        v_available;
    end if;

    v_new_alloc := v_prev_alloc + v_item.quantity;
    update public.inventory
    set allocated_stock = v_new_alloc, updated_at = now()
    where product_id = v_item.product_id;

    perform public.write_movement(
      v_item.product_id, 'reservation_allocate', v_item.quantity,
      v_prev_stock, v_prev_stock, v_prev_alloc, v_new_alloc,
      'reservation', p_id::text, 'Stock allocated on reservation confirmation'
    );
  end loop;

  update public.reservations
  set status = 'confirmed',
      confirmed_at = now(),
      expires_at = now() + make_interval(hours => public.reservation_expiry_hours()),
      updated_at = now()
  where id = p_id
  returning * into v_res;

  perform public.write_audit('reservation_confirmed', 'reservation', p_id::text,
    jsonb_build_object('reservation_number', v_res.reservation_number));

  return (
    select jsonb_build_object('id', r.id, 'reservation_number', r.reservation_number,
      'status', r.status, 'expires_at', r.expires_at)
    from public.reservations r where r.id = p_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- reject_reservation: staff rejects a pending reservation (never allocated)
-- ---------------------------------------------------------------------------
create or replace function public.reject_reservation(p_id uuid, p_reason text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can reject reservations.';
  end if;

  update public.reservations
  set status = 'rejected',
      administrator_notes = case when coalesce(p_reason, '') = ''
        then administrator_notes else p_reason end,
      updated_at = now()
  where id = p_id and status = 'pending'
  returning * into v_res;

  if not found then
    raise exception 'Only pending reservations can be rejected.';
  end if;

  perform public.write_audit('reservation_rejected', 'reservation', p_id::text,
    jsonb_build_object('reservation_number', v_res.reservation_number, 'reason', p_reason));

  return (select jsonb_build_object('id', r.id, 'status', r.status) from public.reservations r where r.id = p_id);
end;
$$;

-- Internal: releases allocated stock for a reservation exactly once.
create or replace function public.release_allocation(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_prev_stock integer;
  v_prev_alloc integer;
  v_new_alloc integer;
begin
  for v_item in
    select ri.product_id, ri.quantity
    from public.reservation_items ri
    where ri.reservation_id = p_id
    order by ri.product_id
  loop
    select coalesce(i.physical_stock, 0), coalesce(i.allocated_stock, 0)
      into v_prev_stock, v_prev_alloc
    from public.inventory i
    where i.product_id = v_item.product_id
    for update;

    if not found then
      continue;
    end if;

    v_new_alloc := greatest(v_prev_alloc - v_item.quantity, 0);
    if v_new_alloc <> v_prev_alloc then
      update public.inventory
      set allocated_stock = v_new_alloc, updated_at = now()
      where product_id = v_item.product_id;

      perform public.write_movement(
        v_item.product_id, 'reservation_release', v_item.quantity,
        v_prev_stock, v_prev_stock, v_prev_alloc, v_new_alloc,
        'reservation', p_id::text, p_reason
      );
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_reservation: customer (own) or staff cancels; releases allocation once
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
      'released_allocation', v_had_allocation, 'by', case when v_res.customer_id = v_user then 'customer' else 'staff' end));

  return (select jsonb_build_object('id', r.id, 'status', r.status) from public.reservations r where r.id = p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- expire_reservations: releases expired confirmed reservations exactly once.
-- Idempotent and safe to call from any signed-in session.
-- ---------------------------------------------------------------------------
create or replace function public.expire_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_count integer := 0;
begin
  for v_row in
    select id from public.reservations
    where status = 'confirmed' and expires_at is not null and expires_at < now()
    order by id
    for update
  loop
    update public.reservations
    set status = 'expired', updated_at = now()
    where id = v_row.id and status = 'confirmed';

    if found then
      perform public.release_allocation(v_row.id, 'Reservation expired');
      perform public.write_audit('reservation_expired', 'reservation', v_row.id::text,
        jsonb_build_object());
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- mark_ready_for_pickup
-- ---------------------------------------------------------------------------
create or replace function public.mark_ready_for_pickup(p_id uuid, p_instructions text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can update pickup status.';
  end if;

  update public.reservations
  set status = 'ready_for_pickup',
      ready_for_pickup_at = now(),
      pickup_instructions = case when coalesce(p_instructions, '') = ''
        then pickup_instructions else p_instructions end,
      updated_at = now()
  where id = p_id and status = 'confirmed'
  returning * into v_res;

  if not found then
    raise exception 'Only confirmed reservations can be marked ready for pickup.';
  end if;

  perform public.write_audit('reservation_ready_for_pickup', 'reservation', p_id::text,
    jsonb_build_object('reservation_number', v_res.reservation_number));

  return (select jsonb_build_object('id', r.id, 'status', r.status) from public.reservations r where r.id = p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- complete_reservation: customer collected the items.
-- Deducts physical stock AND releases allocation exactly once (guarded by the
-- status transition, so it cannot run twice for the same reservation).
-- ---------------------------------------------------------------------------
create or replace function public.complete_reservation(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
  v_item record;
  v_prev_stock integer;
  v_prev_alloc integer;
  v_new_stock integer;
  v_new_alloc integer;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can complete reservations.';
  end if;

  -- Transition first (single guarded UPDATE) so completion can never run twice.
  update public.reservations
  set status = 'completed', completed_at = now(), updated_at = now()
  where id = p_id and status in ('confirmed', 'ready_for_pickup')
  returning * into v_res;

  if not found then
    raise exception 'Only confirmed or ready-for-pickup reservations can be completed.';
  end if;

  for v_item in
    select ri.product_id, ri.quantity
    from public.reservation_items ri
    where ri.reservation_id = p_id
    order by ri.product_id
  loop
    select coalesce(i.physical_stock, 0), coalesce(i.allocated_stock, 0)
      into v_prev_stock, v_prev_alloc
    from public.inventory i
    where i.product_id = v_item.product_id
    for update;

    if not found then
      raise exception 'Inventory record is missing for a reserved product.';
    end if;

    v_new_stock := v_prev_stock - v_item.quantity;
    v_new_alloc := greatest(v_prev_alloc - v_item.quantity, 0);

    if v_new_stock < 0 then
      raise exception 'Cannot complete: physical stock would go negative for a product.';
    end if;

    update public.inventory
    set physical_stock = v_new_stock,
        allocated_stock = v_new_alloc,
        updated_at = now()
    where product_id = v_item.product_id;

    perform public.write_movement(
      v_item.product_id, 'reservation_deduct', v_item.quantity,
      v_prev_stock, v_new_stock, v_prev_alloc, v_new_alloc,
      'reservation', p_id::text, 'Products collected by customer'
    );
  end loop;

  perform public.write_audit('reservation_completed', 'reservation', p_id::text,
    jsonb_build_object('reservation_number', v_res.reservation_number));

  return (select jsonb_build_object('id', r.id, 'status', r.status) from public.reservations r where r.id = p_id);
end;
$$;
