-- 0015: in-app admin notifications
--
-- When a customer submits a reservation, every active administrator (except
-- the submitting user themselves) gets an unread notification row. The admin
-- header shows a bell with an unread badge (15s polling + Supabase Realtime).
--
-- - RLS: users can only select/update/delete their own rows
-- - no INSERT policy: rows are created exclusively by the security-definer
--   trigger below, so customers cannot forge notifications
-- - the table joins the supabase_realtime publication for instant delivery

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null default 'reservation_submitted',
  title text not null,
  body text not null default '',
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx
  on public.notifications (user_id, created_at desc) where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select using (user_id = auth.uid());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own on public.notifications
  for delete using (user_id = auth.uid());

grant select, update, delete on public.notifications to authenticated;
revoke insert on public.notifications from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fan-out trigger: fires for every new reservation row, regardless of the
-- code path that inserted it.
-- ---------------------------------------------------------------------------
create or replace function public.notify_admins_on_reservation()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  insert into public.notifications (user_id, type, title, body, entity_type, entity_id)
  select
    p.id,
    'reservation_submitted',
    'New reservation',
    new.customer_name || ' has made a product reservation (' || new.reservation_number || ').',
    'reservation',
    new.id
  from public.profiles p
  where p.role = 'admin'
    and p.is_active = true
    and p.id <> new.customer_id;
  return new;
end;
$fn$;

drop trigger if exists trg_notify_admins_on_reservation on public.reservations;
create trigger trg_notify_admins_on_reservation
  after insert on public.reservations
  for each row
  execute function public.notify_admins_on_reservation();

-- ---------------------------------------------------------------------------
-- Realtime (idempotent): membership is guarded because re-adding a table to
-- a publication raises an error on repeated runs.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
