create or replace function private.bpe_work_permit_is_active(p_data jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_date text;
  v_time text;
  v_match text[];
  v_year integer;
  v_month integer;
  v_day integer;
  v_hour integer := 23;
  v_minute integer := 59;
  v_second integer := 59;
  v_expiry timestamp without time zone;
begin
  v_date := btrim(coalesce(
    nullif(p_data->>'endDate',''),
    nullif(p_data->>'end',''),
    nullif(p_data->>'dateEnd',''),
    nullif(p_data->>'Target Finish',''),
    nullif(p_data->>'target_finish','')
  ));
  if v_date is null then return true; end if;

  v_match := regexp_match(v_date, '^(\d{4})-(\d{1,2})-(\d{1,2})$');
  if v_match is not null then
    v_year := v_match[1]::integer;
    v_month := v_match[2]::integer;
    v_day := v_match[3]::integer;
  else
    v_match := regexp_match(v_date, '^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$');
    if v_match is null then return true; end if;
    v_day := v_match[1]::integer;
    v_month := v_match[2]::integer;
    v_year := v_match[3]::integer;
  end if;
  if v_year >= 2400 then v_year := v_year - 543; end if;

  v_time := btrim(coalesce(
    nullif(p_data->>'endTime',''),
    nullif(p_data->>'timeEnd',''),
    nullif(p_data->>'time_end','')
  ));
  if v_time is not null then
    v_match := regexp_match(v_time, '^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$', 'i');
    if v_match is not null then
      v_hour := v_match[1]::integer;
      v_minute := v_match[2]::integer;
      v_second := coalesce(nullif(v_match[3], '')::integer, 0);
      if upper(coalesce(v_match[4],'')) = 'PM' and v_hour < 12 then v_hour := v_hour + 12; end if;
      if upper(coalesce(v_match[4],'')) = 'AM' and v_hour = 12 then v_hour := 0; end if;
      if v_hour > 23 or v_minute > 59 or v_second > 59 then
        v_hour := 23; v_minute := 59; v_second := 59;
      end if;
    end if;
  end if;

  v_expiry := make_date(v_year, v_month, v_day)::timestamp
    + make_interval(hours => v_hour, mins => v_minute, secs => v_second);
  return v_expiry >= (now() at time zone 'Asia/Bangkok');
exception when others then
  return true;
end;
$function$;

create or replace function private.bpe_work_permit_duplicate_guard()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_wo text;
begin
  v_wo := upper(regexp_replace(btrim(coalesce(
    new.data->>'workOrder',
    new.data->>'Work Order',
    new.data->>'wo',
    ''
  )), '\s+', ' ', 'g'));
  if v_wo = '' then
    raise exception 'Permit ต้องระบุ Work Order';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_wo, 0));

  if exists (
    select 1
    from private.bpe_work_permits p
    where p.id <> new.id
      and upper(regexp_replace(btrim(coalesce(
        p.data->>'workOrder', p.data->>'Work Order', p.data->>'wo', ''
      )), '\s+', ' ', 'g')) = v_wo
      and private.bpe_work_permit_is_active(p.data)
  ) or exists (
    select 1
    from public.wp_permits p
    where p.id <> new.id
      and upper(regexp_replace(btrim(coalesce(
        p.data->>'workOrder', p.data->>'Work Order', p.data->>'wo', ''
      )), '\s+', ' ', 'g')) = v_wo
      and private.bpe_work_permit_is_active(p.data)
  ) then
    raise exception 'Work Order % มี Permit ที่ยังไม่หมดอายุแล้ว ไม่สามารถสร้าง Permit ซ้ำได้', v_wo
      using errcode = '23505';
  end if;

  return new;
end;
$function$;

drop trigger if exists bpe_work_permit_duplicate_guard on private.bpe_work_permits;
create trigger bpe_work_permit_duplicate_guard
before insert or update on private.bpe_work_permits
for each row execute function private.bpe_work_permit_duplicate_guard();

revoke all on function private.bpe_work_permit_is_active(jsonb) from public, anon, authenticated;
revoke all on function private.bpe_work_permit_duplicate_guard() from public, anon, authenticated;
