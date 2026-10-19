-- 0009: fix cancel_reservation so allocation release is decided from the
-- PREVIOUS status. The original function checked v_res.status AFTER
-- `returning * into v_res` had already overwritten it with 'cancelled',
-- so confirmed/ready reservations that were cancelled never released
-- their allocated stock. (Already applied migrations are amended here so
-- both fresh installs and the hosted project converge on this definition.)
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

  -- Capture the previous status BEFORE the update overwrites it.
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

grant execute on function public.cancel_reservation(uuid, text) to authenticated, service_role;
-- One-time reconciliation: repair any allocation leaked by the bug above by
-- recomputing allocated_stock from currently active reservations (idempotent;
-- a no-op on healthy data and on fresh installs).
update public.inventory i
set allocated_stock = coalesce((
      select sum(ri.quantity)
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
      where ri.product_id = i.product_id
        and r.status in ('confirmed', 'ready_for_pickup')
    ), 0),
    updated_at = now()
where i.allocated_stock is distinct from coalesce((
      select sum(ri.quantity)
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
      where ri.product_id = i.product_id
        and r.status in ('confirmed', 'ready_for_pickup')
    ), 0);