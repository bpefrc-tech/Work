-- Replace the current Work Order snapshot for each group present in an import.
-- Permit records remain in private.bpe_work_permits and are never touched here.

create or replace function public.bpe_work_api(p_code text, p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $function$
declare
  v_hash text;
  v_item jsonb;
  v_id text;
  v_group text;
  v_groups text[] := array[]::text[];
  v_ids text[] := array[]::text[];
  v_total integer := 0;
  v_unique_ids integer := 0;
begin
  select access_hash into v_hash from private.bpe_work_access where singleton = true;
  if v_hash is null or p_code is null or extensions.crypt(p_code, v_hash) <> v_hash then
    raise exception 'รหัสเข้าใช้งานไม่ถูกต้อง' using errcode = '28000';
  end if;

  if p_action = 'load' then
    -- Dedicated BL pages request only their own records to keep the load
    -- response small and prevent a transient full-dataset timeout.
    if p_payload ? 'group' and p_payload->>'group' not in ('IBL', 'BLE') then
      raise exception 'กลุ่มข้อมูลไม่ถูกต้อง';
    end if;
    return jsonb_build_object(
      'workOrders', coalesce((
        select jsonb_agg(jsonb_build_object('id', id, 'group', group_key, 'data', data))
        from private.bpe_work_orders
        where not (p_payload ? 'group') or group_key = p_payload->>'group'
      ), '[]'::jsonb),
      'permits', coalesce((
        select jsonb_agg(jsonb_build_object('id', id, 'group', group_key, 'data', data))
        from private.bpe_work_permits
        where not (p_payload ? 'group') or group_key = p_payload->>'group'
      ), '[]'::jsonb)
    );
  elsif p_action = 'upsert_work_orders' then
    if jsonb_typeof(p_payload) <> 'array' or jsonb_array_length(p_payload) < 1 or jsonb_array_length(p_payload) > 20000 then
      raise exception 'ข้อมูล Work Order ต้องเป็นรายการ 1–20,000 รายการ';
    end if;

    v_total := jsonb_array_length(p_payload);
    for v_item in select value from jsonb_array_elements(p_payload) loop
      v_id := nullif(v_item->>'id', '');
      v_group := v_item->>'group';
      if v_id is null or v_group not in ('IBL','BLE') or jsonb_typeof(v_item->'data') <> 'object'
         or nullif(btrim(v_item->'data'->>'workOrder'), '') is null then
        raise exception 'รูปแบบ Work Order ไม่ถูกต้อง';
      end if;
      if v_id <> v_group || ':' || upper(regexp_replace(btrim(v_item->'data'->>'workOrder'), '\s+', ' ', 'g')) then
        raise exception 'รหัส Work Order ไม่ตรงกับกลุ่มหรือเลขที่ Work Order';
      end if;
      if not (v_group = any(v_groups)) then v_groups := array_append(v_groups, v_group); end if;
      v_ids := array_append(v_ids, v_id);
    end loop;

    select count(distinct x) into v_unique_ids from unnest(v_ids) as x;
    if v_unique_ids <> v_total then
      raise exception 'พบเลข Work Order ซ้ำในไฟล์นำเข้า กรุณาตรวจสอบก่อนนำเข้า';
    end if;

    delete from private.bpe_work_orders
    where group_key = any(v_groups) and not (id = any(v_ids));

    for v_item in select value from jsonb_array_elements(p_payload) loop
      insert into private.bpe_work_orders(id, group_key, data, updated_at)
      values (v_item->>'id', v_item->>'group', v_item->'data', now())
      on conflict (id) do update
        set group_key = excluded.group_key,
            data = excluded.data,
            updated_at = now()
        where private.bpe_work_orders.group_key is distinct from excluded.group_key
           or private.bpe_work_orders.data is distinct from excluded.data;
    end loop;
    return jsonb_build_object('saved', v_total, 'replacedGroups', to_jsonb(v_groups));
  elsif p_action = 'upsert_permits' then
    if jsonb_typeof(p_payload) <> 'array' then raise exception 'ข้อมูล Permit ต้องเป็นรายการ'; end if;
    for v_item in select value from jsonb_array_elements(p_payload) loop
      v_id := nullif(v_item->>'id', '');
      v_group := v_item->>'group';
      if v_id is null or v_group not in ('IBL','BLE') or jsonb_typeof(v_item->'data') <> 'object' then raise exception 'รูปแบบ Permit ไม่ถูกต้อง'; end if;
      insert into private.bpe_work_permits(id, group_key, data, updated_at)
      values (v_id, v_group, v_item->'data', now())
      on conflict (id) do update set group_key=excluded.group_key, data=excluded.data, updated_at=now();
    end loop;
    return jsonb_build_object('saved', jsonb_array_length(p_payload));
  elsif p_action = 'delete_permit' then
    v_id := nullif(p_payload->>'id', '');
    if v_id is null then raise exception 'ไม่พบรหัส Permit'; end if;
    delete from private.bpe_work_permits where id = v_id;
    return jsonb_build_object('deleted', v_id);
  else
    raise exception 'ไม่รองรับคำสั่งนี้';
  end if;
end;
$function$;
