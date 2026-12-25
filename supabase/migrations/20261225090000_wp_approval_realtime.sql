-- BPE Work Permit: WP Approval register, document metadata and cross-device sync.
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

create table if not exists public.wp_approval_register (
  permit_req_no text primary key,
  description text not null default '',
  system text not null default '',
  status text not null default 'APPR' check(status = 'APPR'),
  owner text not null default '',
  is_impact_job text not null default '',
  wp_approval text not null default '',
  site text not null default '',
  work_order text,
  target_start date,
  scheduled_start timestamp without time zone,
  pic_no text not null default '',
  history text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists wp_approval_register_target_start_idx
  on public.wp_approval_register(target_start desc);
create index if not exists wp_approval_register_work_order_idx
  on public.wp_approval_register(work_order);
alter table public.wp_approval_register enable row level security;
grant select on public.wp_approval_register to anon, authenticated;
drop policy if exists "wp_approval_register_read" on public.wp_approval_register;
create policy "wp_approval_register_read" on public.wp_approval_register
  for select to anon, authenticated using (true);

create table if not exists public.wp_approval_documents (
  id uuid primary key default gen_random_uuid(),
  permit_req_no text not null references public.wp_approval_register(permit_req_no) on delete cascade,
  file_name text not null,
  storage_path text not null unique,
  content_type text not null default 'application/octet-stream',
  file_size bigint not null default 0,
  updated_at timestamptz not null default now(),
  unique(permit_req_no,file_name)
);
create index if not exists wp_approval_documents_permit_req_idx
  on public.wp_approval_documents(permit_req_no);
alter table public.wp_approval_documents enable row level security;
grant select on public.wp_approval_documents to anon, authenticated;
drop policy if exists "wp_approval_documents_read" on public.wp_approval_documents;
create policy "wp_approval_documents_read" on public.wp_approval_documents
  for select to anon, authenticated using (true);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'wp-approval-documents',
  'wp-approval-documents',
  false,
  26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict(id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wp_sync_events') then
    alter publication supabase_realtime add table public.wp_sync_events;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wp_approval_register') then
    alter publication supabase_realtime add table public.wp_approval_register;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wp_approval_documents') then
    alter publication supabase_realtime add table public.wp_approval_documents;
  end if;
end;
$$;
