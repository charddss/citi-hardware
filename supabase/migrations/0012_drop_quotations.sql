-- 0012: remove the quotation feature (replaced by the plain cart + reservations)
--
-- Drops the quotation tables, status enum, workflow functions, and the
-- quotation expiry setting. Audit log rows with quotation actions are kept as
-- historical record (audit_logs.action is free text and has no FK).

delete from public.settings where key = 'quotation_expiry_days';

drop function if exists public.create_quotation(jsonb, text);
drop function if exists public.update_quotation(uuid, text, jsonb, text);
drop function if exists public.cancel_quotation(uuid);
drop function if exists public.expire_quotations();
drop function if exists public.quotation_expiry_days();
drop function if exists public.gen_quotation_number();

-- drops idx_quotations_* / idx_quotation_items_*, trg_quotations_updated,
-- and the RLS policies attached to these tables
drop table if exists public.quotation_items;
drop table if exists public.quotations;

drop type if exists public.quotation_status;
