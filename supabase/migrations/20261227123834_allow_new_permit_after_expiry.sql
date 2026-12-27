-- Allow a new Permit once the existing Work Order Permit has expired.
-- Official reference fields only prevent editing an active Permit; they must
-- never prevent creating a new Permit after the prior end date/time.
DO $migration$
DECLARE
  v_definition text;
  v_old text := $old$and coalesce(existing.data->>'status', '') not in ('ยกเลิก', 'ปิดงาน')$old$;
  v_new text := $new$and coalesce(existing.data->>'status', '') not in ('ยกเลิก', 'ปิดงาน')
        and private.bpe_work_permit_is_active(existing.data)$new$;
  v_occurrences integer;
BEGIN
  v_definition := pg_get_functiondef('public.bpe_work_api(text,text,jsonb)'::regprocedure);
  v_occurrences := (length(v_definition) - length(replace(v_definition, v_old, ''))) / length(v_old);
  IF v_occurrences <> 2 THEN
    RAISE EXCEPTION 'Expected exactly 2 status guards in bpe_work_api, found %; no change applied', v_occurrences;
  END IF;
  v_definition := replace(v_definition, v_old, v_new);
  EXECUTE v_definition;

  -- The helper compares expiry with the current Bangkok time, so STABLE is
  -- the correct volatility classification (not IMMUTABLE).
  ALTER FUNCTION private.bpe_work_permit_is_active(jsonb) STABLE;
END
$migration$;
