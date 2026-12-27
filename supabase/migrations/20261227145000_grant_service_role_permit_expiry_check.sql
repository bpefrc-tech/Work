-- The active-Permit trigger calls this helper while the Edge Function writes
-- through the service_role database connection. Keep it unavailable to public
-- browser roles, but permit service_role to evaluate expiry timestamps.
grant execute on function private.bpe_work_permit_is_active(jsonb) to service_role;
