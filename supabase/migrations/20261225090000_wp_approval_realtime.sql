-- BPE Work Permit: cross-device synchronization for core Work Order and Permit data.
-- Safe to apply repeatedly. Existing work permit data is preserved.

create unique index if not exists bpe_work_permits_active_work_order_uidx
on private.bpe_work_permits(group_key, upper(btrim(data->>'workOrder')))
where nullif(btrim(data->>'workOrder'),'') is not null
  and coalesce(data->>'status','') not in ('ยกเลิก','ปิดงาน');

create table if not exists public.wp_sync_events (
  id bigserial primary key,
  source_table text not null,
  record_id text not null,
  group_key text,
  operation text not null,
  changed_at timestamptz not null default now()
);
create index if not exists wp_sync_events_changed_at_idx on public.wp_sync_events(changed_at desc);
alter table public.wp_sync_events enable row level security;
grant select on public.wp_sync_events to anon, authenticated;
drop policy if exists "wp_sync_events_read" on public.wp_sync_events;
create policy "wp_sync_events_read" on public.wp_sync_events
  for select to anon, authenticated using (true);

create or replace function private.emit_bpe_work_sync_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_id text;
  v_group text;
begin
  if TG_OP = 'DELETE' then
    v_id := OLD.id;
    v_group := OLD.group_key;
  else
    v_id := NEW.id;
    v_group := NEW.group_key;
  end if;
  insert into public.wp_sync_events(source_table,record_id,group_key,operation,changed_at)
  values(TG_TABLE_NAME,v_id,v_group,TG_OP,now());
  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;

drop trigger if exists bpe_work_orders_sync_event on private.bpe_work_orders;
create trigger bpe_work_orders_sync_event
after insert or update or delete on private.bpe_work_orders
for each row execute function private.emit_bpe_work_sync_event();

drop trigger if exists bpe_work_permits_sync_event on private.bpe_work_permits;
create trigger bpe_work_permits_sync_event
after insert or update or delete on private.bpe_work_permits
for each row execute function private.emit_bpe_work_sync_event();

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wp_sync_events') then
    alter publication supabase_realtime add table public.wp_sync_events;
  end if;
end;
$$;
