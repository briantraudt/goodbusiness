-- Primary prayer themes; never modify existing prayer decisions.
alter table public.gb_journal_prayers add column if not exists theme text check (theme in ('work','faith','family','mission','health'));
create or replace function public.gb_import_journal_prayers(
  p_owner uuid, p_page uuid, p_revision timestamptz, p_requests jsonb
) returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_page public.gb_journal_pages%rowtype;
  v_count integer;
begin
  select * into v_page from public.gb_journal_pages where id=p_page and owner_id=p_owner for update;
  if not found then raise exception 'Page not found'; end if;
  if v_page.prayers_scanned_at is not null then return 0; end if;
  if v_page.updated_at<>p_revision then raise exception 'Page changed; retry'; end if;
  if jsonb_typeof(p_requests)<>'array' or jsonb_array_length(p_requests)>100 then raise exception 'Invalid prayer requests'; end if;
  insert into public.gb_journal_prayers(owner_id,page_id,entry_index,request_index,prayed_on,prayer_text,context,theme,source_excerpt,source_filename)
  select p_owner,p_page,r.entry_index,r.request_index,
    (v_page.entries->r.entry_index->>'date')::date,
    r.prayer_text,coalesce(r.context,''),r.theme,v_page.entries->r.entry_index->>'text',v_page.file_name
  from jsonb_to_recordset(p_requests) as r(entry_index integer,request_index integer,prayer_text text,context text,theme text)
  where r.entry_index>=0 and r.entry_index<jsonb_array_length(v_page.entries)
  on conflict (page_id,entry_index,request_index) do nothing;
  get diagnostics v_count=row_count;
  update public.gb_journal_pages set prayers_scanned_at=now() where id=p_page and owner_id=p_owner;
  return v_count;
end;
$$;
revoke all on function public.gb_import_journal_prayers(uuid,uuid,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.gb_import_journal_prayers(uuid,uuid,timestamptz,jsonb) to service_role;


