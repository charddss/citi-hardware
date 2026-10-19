-- 0001: enum types for CitiHardware schema
-- Safe to re-run: each block skips existing types.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role' and typnamespace = 'public'::regnamespace) then
    create type public.user_role as enum ('customer', 'staff', 'admin');
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'quotation_status' and typnamespace = 'public'::regnamespace) then
    create type public.quotation_status as enum (
      'pending', 'under_review', 'quotation_ready', 'accepted', 'rejected', 'cancelled', 'expired'
    );
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'reservation_status' and typnamespace = 'public'::regnamespace) then
    create type public.reservation_status as enum (
      'pending', 'confirmed', 'ready_for_pickup', 'completed', 'rejected', 'cancelled', 'expired'
    );
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'movement_type' and typnamespace = 'public'::regnamespace) then
    create type public.movement_type as enum (
      'stock_in', 'stock_out', 'adjustment',
      'reservation_allocate', 'reservation_release', 'reservation_deduct'
    );
  end if;
end $$;
