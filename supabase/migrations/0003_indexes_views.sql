-- 0003: indexes and availability view

create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_active on public.products(is_active);
create index if not exists idx_products_featured on public.products(is_featured);
create index if not exists idx_inventory_product on public.inventory(product_id);
create index if not exists idx_movements_product on public.stock_movements(product_id);
create index if not exists idx_movements_created on public.stock_movements(created_at desc);
create index if not exists idx_quotations_customer on public.quotations(customer_id);
create index if not exists idx_quotations_status on public.quotations(status);
create index if not exists idx_quotation_items_quotation on public.quotation_items(quotation_id);
create index if not exists idx_reservations_customer on public.reservations(customer_id);
create index if not exists idx_reservations_status on public.reservations(status);
create index if not exists idx_reservation_items_reservation on public.reservation_items(reservation_id);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id);

-- Customer-facing availability. Runs with owner (definer) rights so customers
-- never need SELECT on the sensitive inventory table, and this view exposes
-- only derived availability - never raw physical/allocated stock.
create or replace view public.product_availability as
select
  p.id as product_id,
  greatest(coalesce(i.physical_stock, 0) - coalesce(i.allocated_stock, 0), 0) as available_stock,
  case
    when coalesce(i.physical_stock, 0) - coalesce(i.allocated_stock, 0) <= 0 then 'out_of_stock'
    when coalesce(i.physical_stock, 0) - coalesce(i.allocated_stock, 0) <= p.low_stock_threshold then 'low_stock'
    else 'in_stock'
  end as stock_status
from public.products p
left join public.inventory i on i.product_id = p.id;

grant select on public.product_availability to anon, authenticated;
