-- The old partial unique index treated every Permit not marked Cancel/Closed as active,
-- even after its end date/time. This blocked valid re-requests with HTTP 409.
-- The BEFORE trigger already serializes by Work Order and rejects only unexpired Permits
-- using private.bpe_work_permit_is_active(), including concurrent requests.
DROP INDEX IF EXISTS private.bpe_work_permits_active_work_order_uidx;
