-- 0005: quotation, inventory, product, and account-administration functions

create or replace function public.quotation_expiry_days()
returns integer
language sql
security definer
set search_path = public
stable
as $$
  select greatest(coalesce(
    (select value from public.settings where key = 'quotation_expiry_days')::integer,
    7), 1);
$$;

-- ---------------------------------------------------------------------------
-- create_quotation: authenticated customer submits a quotation request
-- items jsonb: [{"product_id": "uuid", "quantity": 2}, ...]
-- ---------------------------------------------------------------------------
create or replace function public.create_quotation(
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
  v_qty integer;
  v_existing integer;
  v_qt_id uuid;
  v_number text;
  v_total numeric(12,2) := 0;
  v_name text := '';
  v_email text := '';
  v_phone text := '';
begin
  if v_user is null then
    raise exception 'You must be signed in to request a quotation.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Quotation request must contain at least one product.';
  end if;

  select coalesce(full_name, ''), coalesce(email, ''), coalesce(phone, '')
    into v_name, v_email, v_phone
  from public.profiles where id = v_user;
  if not found then
    raise exception 'Your customer profile was not found. Please sign in again.';
  end if;

  v_number := public.gen_quotation_number();

  insert into public.quotations (
    quotation_number, customer_id, customer_notes,
    customer_name, customer_email, customer_phone, expires_at
  ) values (
    v_number, v_user, coalesce(p_notes, ''), v_name, v_email, v_phone,
    now() + make_interval(days => public.quotation_expiry_days())
  ) returning id into v_qt_id;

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

    select coalesce(quantity, 0) into v_existing
    from public.quotation_items
    where quotation_id = v_qt_id and product_id = v_product.id;

    if v_existing is not null then
      update public.quotation_items
      set quantity = quantity + v_qty,
          subtotal = (quantity + v_qty) * quoted_unit_price
      where quotation_id = v_qt_id and product_id = v_product.id;
    else
      insert into public.quotation_items (
        quotation_id, product_id, product_name, quantity, quoted_unit_price, subtotal
      ) values (
        v_qt_id, v_product.id, v_product.name, v_qty, v_product.price, v_qty * v_product.price
      );
    end if;

    select coalesce(sum(subtotal), 0) into v_total
    from public.quotation_items where quotation_id = v_qt_id;
  end loop;

  update public.quotations
  set subtotal = v_total, total_amount = v_total, updated_at = now()
  where id = v_qt_id;

  perform public.write_audit('quotation_submitted', 'quotation', v_qt_id::text,
    jsonb_build_object('quotation_number', v_number));

  return (
    select jsonb_build_object('id', q.id, 'quotation_number', q.quotation_number,
      'status', q.status, 'total_amount', q.total_amount)
    from public.quotations q where q.id = v_qt_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- update_quotation: staff reviews/updates a quotation (prices, totals, status)
-- ---------------------------------------------------------------------------
create or replace function public.update_quotation(
  p_id uuid,
  p_status text default null,
  p_items jsonb default null,
  p_admin_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qt public.quotations%rowtype;
  v_new_status public.quotation_status;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_price numeric(12,2);
  v_total numeric(12,2) := 0;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can update quotations.';
  end if;

  select * into v_qt from public.quotations where id = p_id for update;
  if not found then
    raise exception 'Quotation not found.';
  end if;
  if v_qt.status in ('cancelled', 'expired') then
    raise exception 'This quotation is closed and cannot be edited.';
  end if;

  if p_items is not null then
    if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
      raise exception 'A quotation must contain at least one product line.';
    end if;

    delete from public.quotation_items where quotation_id = p_id;

    for v_item in select * from jsonb_array_elements(p_items)
    loop
      v_qty := (v_item->>'quantity')::integer;
      v_price := (v_item->>'quoted_unit_price')::numeric;
      if v_qty is null or v_qty <= 0 then
        raise exception 'Invalid quantity in quotation items.';
      end if;
      if v_price is null or v_price < 0 then
        raise exception 'Invalid quoted price in quotation items.';
      end if;

      select * into v_product from public.products where id = (v_item->>'product_id')::uuid;
      if not found then
        raise exception 'A referenced product no longer exists.';
      end if;

      insert into public.quotation_items (
        quotation_id, product_id, product_name, quantity, quoted_unit_price, subtotal
      ) values (
        p_id, v_product.id, v_product.name, v_qty, v_price, v_qty * v_price
      );
    end loop;
  end if;

  select coalesce(sum(subtotal), 0) into v_total
  from public.quotation_items where quotation_id = p_id;

  if p_status is not null then
    begin
      v_new_status := p_status::public.quotation_status;
    exception when invalid_text_representation then
      raise exception 'Invalid quotation status: %', p_status;
    end;
    if v_new_status not in ('pending', 'under_review', 'quotation_ready', 'accepted', 'rejected') then
      raise exception 'Status % cannot be set by an administrator.', v_new_status;
    end if;
  else
    v_new_status := v_qt.status;
  end if;

  update public.quotations
  set status = v_new_status,
      subtotal = v_total,
      total_amount = v_total,
      administrator_notes = coalesce(p_admin_notes, administrator_notes),
      updated_at = now()
  where id = p_id
  returning * into v_qt;

  perform public.write_audit('quotation_updated', 'quotation', p_id::text,
    jsonb_build_object('quotation_number', v_qt.quotation_number, 'status', v_qt.status));

  return (
    select jsonb_build_object('id', q.id, 'quotation_number', q.quotation_number,
      'status', q.status, 'subtotal', q.subtotal, 'total_amount', q.total_amount)
    from public.quotations q where q.id = p_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_quotation: customer cancels their own open quotation
-- ---------------------------------------------------------------------------
create or replace function public.cancel_quotation(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_qt public.quotations%rowtype;
begin
  if v_user is null then
    raise exception 'You must be signed in.';
  end if;

  update public.quotations
  set status = 'cancelled', updated_at = now()
  where id = p_id
    and customer_id = v_user
    and status in ('pending', 'under_review')
  returning * into v_qt;

  if not found then
    raise exception 'This quotation can no longer be cancelled.';
  end if;

  perform public.write_audit('quotation_cancelled', 'quotation', p_id::text,
    jsonb_build_object('quotation_number', v_qt.quotation_number));

  return (select jsonb_build_object('id', q.id, 'status', q.status) from public.quotations q where q.id = p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- expire_quotations: idempotent batch expiry for open quotations
-- ---------------------------------------------------------------------------
create or replace function public.expire_quotations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  with closed as (
    update public.quotations
    set status = 'expired', updated_at = now()
    where status in ('pending', 'under_review')
      and expires_at is not null and expires_at < now()
    returning id, quotation_number
  )
  select count(*) into v_count from closed;

  if v_count > 0 then
    perform public.write_audit('quotations_expired', 'quotation', '',
      jsonb_build_object('count', v_count));
  end if;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Inventory operations (staff only). Each writes a movement + audit row.
-- ---------------------------------------------------------------------------

create or replace function public.stock_receive(
  p_product_id uuid,
  p_quantity integer,
  p_notes text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev integer;
  v_alloc integer;
  v_new integer;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can adjust inventory.';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Received quantity must be greater than zero.';
  end if;

  select coalesce(i.physical_stock, 0), coalesce(i.allocated_stock, 0)
    into v_prev, v_alloc
  from public.inventory i where i.product_id = p_product_id for update;
  if not found then
    raise exception 'Inventory record not found for this product.';
  end if;

  v_new := v_prev + p_quantity;
  update public.inventory
  set physical_stock = v_new, updated_at = now()
  where product_id = p_product_id;

  perform public.write_movement(p_product_id, 'stock_in', p_quantity,
    v_prev, v_new, v_alloc, v_alloc, 'manual', '', coalesce(p_notes, 'Stock received'));

  perform public.write_audit('stock_received', 'product', p_product_id::text,
    jsonb_build_object('quantity', p_quantity, 'new_stock', v_new));

  return jsonb_build_object('physical_stock', v_new, 'allocated_stock', v_alloc,
    'available_stock', v_new - v_alloc);
end;
$$;

create or replace function public.stock_deduct(
  p_product_id uuid,
  p_quantity integer,
  p_notes text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev integer;
  v_alloc integer;
  v_new integer;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can adjust inventory.';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Deducted quantity must be greater than zero.';
  end if;

  select coalesce(i.physical_stock, 0), coalesce(i.allocated_stock, 0)
    into v_prev, v_alloc
  from public.inventory i where i.product_id = p_product_id for update;
  if not found then
    raise exception 'Inventory record not found for this product.';
  end if;

  if p_quantity > v_prev - v_alloc then
    raise exception 'Cannot deduct %: only % units are unallocated (physical %, allocated %).',
      p_quantity, v_prev - v_alloc, v_prev, v_alloc;
  end if;

  v_new := v_prev - p_quantity;
  update public.inventory
  set physical_stock = v_new, updated_at = now()
  where product_id = p_product_id;

  perform public.write_movement(p_product_id, 'stock_out', p_quantity,
    v_prev, v_new, v_alloc, v_alloc, 'manual', '', coalesce(p_notes, 'Stock deducted'));

  perform public.write_audit('stock_deducted', 'product', p_product_id::text,
    jsonb_build_object('quantity', p_quantity, 'new_stock', v_new));

  return jsonb_build_object('physical_stock', v_new, 'allocated_stock', v_alloc,
    'available_stock', v_new - v_alloc);
end;
$$;

create or replace function public.adjust_stock(
  p_product_id uuid,
  p_delta integer,
  p_notes text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev integer;
  v_alloc integer;
  v_new integer;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can adjust inventory.';
  end if;
  if p_delta is null or p_delta = 0 then
    raise exception 'Adjustment delta must be a non-zero integer.';
  end if;

  select coalesce(i.physical_stock, 0), coalesce(i.allocated_stock, 0)
    into v_prev, v_alloc
  from public.inventory i where i.product_id = p_product_id for update;
  if not found then
    raise exception 'Inventory record not found for this product.';
  end if;

  v_new := v_prev + p_delta;
  if v_new < 0 then
    raise exception 'Adjustment would make physical stock negative.';
  end if;
  if v_new < v_alloc then
    raise exception 'Adjustment would go below allocated stock (% reserved).', v_alloc;
  end if;

  update public.inventory
  set physical_stock = v_new, updated_at = now()
  where product_id = p_product_id;

  perform public.write_movement(p_product_id, 'adjustment', abs(p_delta),
    v_prev, v_new, v_alloc, v_alloc, 'manual', '', coalesce(p_notes, 'Stock adjustment'));

  perform public.write_audit('stock_adjusted', 'product', p_product_id::text,
    jsonb_build_object('delta', p_delta, 'new_stock', v_new));

  return jsonb_build_object('physical_stock', v_new, 'allocated_stock', v_alloc,
    'available_stock', v_new - v_alloc);
end;
$$;

-- ---------------------------------------------------------------------------
-- Product administration (staff only)
-- ---------------------------------------------------------------------------
create or replace function public.create_product(
  p_name text,
  p_description text default '',
  p_brand text default '',
  p_category_id uuid default null,
  p_image_url text default '',
  p_unit text default 'piece',
  p_price numeric default 0,
  p_low_stock_threshold integer default 5,
  p_is_featured boolean default false,
  p_initial_stock integer default 0
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_product jsonb;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can create products.';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Product name is required.';
  end if;
  if p_price is null or p_price < 0 then
    raise exception 'Price must be zero or greater.';
  end if;
  if coalesce(p_low_stock_threshold, 0) < 0 then
    raise exception 'Low stock threshold cannot be negative.';
  end if;
  if coalesce(p_initial_stock, 0) < 0 then
    raise exception 'Initial stock cannot be negative.';
  end if;

  insert into public.products (
    name, description, brand, category_id, image_url, unit, price,
    low_stock_threshold, is_featured, is_sample, is_active
  ) values (
    trim(p_name), coalesce(p_description, ''), coalesce(p_brand, ''), p_category_id,
    coalesce(p_image_url, ''), coalesce(p_unit, 'piece'), p_price,
    coalesce(p_low_stock_threshold, 5), coalesce(p_is_featured, false), false, true
  ) returning id into v_id;

  insert into public.inventory (product_id, physical_stock, allocated_stock)
  values (v_id, coalesce(p_initial_stock, 0), 0);

  if coalesce(p_initial_stock, 0) > 0 then
    perform public.write_movement(v_id, 'stock_in', p_initial_stock,
      0, p_initial_stock, 0, 0, 'manual', '', 'Initial stock on product creation');
  end if;

  perform public.write_audit('product_created', 'product', v_id::text,
    jsonb_build_object('name', p_name, 'initial_stock', p_initial_stock));

  select jsonb_build_object(
    'id', pr.id, 'name', pr.name, 'price', pr.price, 'unit', pr.unit,
    'available_stock', coalesce(iv.physical_stock, 0) - coalesce(iv.allocated_stock, 0)
  ) into v_product
  from public.products pr
  left join public.inventory iv on iv.product_id = pr.id
  where pr.id = v_id;

  return v_product;
end;
$$;

create or replace function public.update_product(
  p_id uuid,
  p_name text,
  p_description text default '',
  p_brand text default '',
  p_category_id uuid default null,
  p_image_url text default '',
  p_unit text default 'piece',
  p_price numeric default 0,
  p_low_stock_threshold integer default 5,
  p_is_featured boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.products%rowtype;
  v_product jsonb;
begin
  if not public.is_staff() then
    raise exception 'Only administrators can update products.';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Product name is required.';
  end if;
  if p_price is null or p_price < 0 then
    raise exception 'Price must be zero or greater.';
  end if;

  select * into v_old from public.products where id = p_id for update;
  if not found then
    raise exception 'Product not found.';
  end if;

  update public.products
  set name = trim(p_name),
      description = coalesce(p_description, ''),
      brand = coalesce(p_brand, ''),
      category_id = p_category_id,
      image_url = coalesce(p_image_url, ''),
      unit = coalesce(p_unit, 'piece'),
      price = p_price,
      low_stock_threshold = greatest(coalesce(p_low_stock_threshold, 5), 0),
      is_featured = coalesce(p_is_featured, false),
      updated_at = now()
  where id = p_id;

  perform public.write_audit('product_updated', 'product', p_id::text,
    jsonb_build_object('name', trim(p_name), 'old_price', v_old.price, 'new_price', p_price));

  select jsonb_build_object(
    'id', pr.id, 'name', pr.name, 'price', pr.price
  ) into v_product
  from public.products pr where pr.id = p_id;

  return v_product;
end;
$$;

create or replace function public.set_product_active(p_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'Only administrators can archive products.';
  end if;
  update public.products
  set is_active = coalesce(p_active, false), updated_at = now()
  where id = p_id;
  if not found then
    raise exception 'Product not found.';
  end if;
  perform public.write_audit(
    case when coalesce(p_active, false) then 'product_activated' else 'product_archived' end,
    'product', p_id::text, jsonb_build_object());
end;
$$;

-- ---------------------------------------------------------------------------
-- Account administration (administrators only)
-- ---------------------------------------------------------------------------
create or replace function public.set_user_role(p_user_id uuid, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role;
  v_profile jsonb;
begin
  if not public.is_admin_role() then
    raise exception 'Only administrators can change user roles.';
  end if;
  begin
    v_role := p_role::public.user_role;
  exception when invalid_text_representation then
    raise exception 'Invalid role: %', p_role;
  end;

  update public.profiles
  set role = v_role, updated_at = now()
  where id = p_user_id
  returning jsonb_build_object(
    'id', id, 'full_name', full_name, 'email', email, 'role', role, 'is_active', is_active
  ) into v_profile;

  if not found then
    raise exception 'User not found.';
  end if;

  perform public.write_audit('user_role_changed', 'profile', p_user_id::text,
    jsonb_build_object('role', v_role));
  return v_profile;
end;
$$;

create or replace function public.set_user_active(p_user_id uuid, p_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile jsonb;
begin
  if not public.is_admin_role() then
    raise exception 'Only administrators can activate or deactivate accounts.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot deactivate your own account.';
  end if;

  update public.profiles
  set is_active = coalesce(p_active, false), updated_at = now()
  where id = p_user_id
  returning jsonb_build_object(
    'id', id, 'full_name', full_name, 'email', email, 'role', role, 'is_active', is_active
  ) into v_profile;

  if not found then
    raise exception 'User not found.';
  end if;

  perform public.write_audit('user_active_changed', 'profile', p_user_id::text,
    jsonb_build_object('is_active', coalesce(p_active, false)));
  return v_profile;
end;
$$;
