-- Remove the standalone WP Approval page's database objects.
-- Core Work Orders, saved Permits, and shared realtime sync remain intact.
do $$
declare
  v_register_count integer;
  v_document_count integer;
  v_storage_count integer;
begin
  select count(*) into v_register_count from public.wp_approval_register;
  select count(*) into v_document_count from public.wp_approval_documents;
  select count(*) into v_storage_count from storage.objects where bucket_id = 'wp-approval-documents';
  if v_register_count <> 12 or v_document_count <> 0 or v_storage_count <> 0 then
    raise exception 'WP Approval data changed since review; expected 12 register rows, 0 document rows, 0 storage objects; found %, %, %',
      v_register_count, v_document_count, v_storage_count;
  end if;
end;
$$;

alter publication supabase_realtime drop table public.wp_approval_register, public.wp_approval_documents;
drop table public.wp_approval_documents;
drop table public.wp_approval_register;
