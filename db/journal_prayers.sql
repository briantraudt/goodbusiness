-- Private, individually reviewable prayer requests extracted from journal pages.
alter table public.gb_journal_pages add column if not exists prayers_scanned_at timestamptz;
create table if not exists public.gb_journal_prayers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  page_id uuid not null references public.gb_journal_pages(id) on delete cascade,
  entry_index integer not null check (entry_index between 0 and 29),
  request_index integer not null check (request_index between 0 and 99),
  prayed_on date,
  prayer_text text not null check (length(prayer_text) between 1 and 5000),
  context text not null default '' check (length(context) <= 1500),
  source_excerpt text not null check (length(source_excerpt) <= 30000),
  source_filename text not null,
  verdict text check (verdict in ('yes','no')),
  answer_note text not null default '' check (length(answer_note) <= 5000),
  marked_at timestamptz,
  created_at timestamptz not null default now(),
  unique(page_id,entry_index,request_index)
);
alter table public.gb_journal_prayers enable row level security;
revoke all on table public.gb_journal_prayers from public, anon, authenticated;
grant select, insert, update, delete on table public.gb_journal_prayers to service_role;
create index if not exists gb_journal_prayers_owner_date on public.gb_journal_prayers(owner_id,prayed_on,id);

-- The server imports each newly uploaded photo atomically. A second request cannot
-- override existing prayer decisions or create duplicate items.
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
  insert into public.gb_journal_prayers(owner_id,page_id,entry_index,request_index,prayed_on,prayer_text,context,source_excerpt,source_filename)
  select p_owner,p_page,r.entry_index,r.request_index,
    (v_page.entries->r.entry_index->>'date')::date,
    r.prayer_text,coalesce(r.context,''),v_page.entries->r.entry_index->>'text',v_page.file_name
  from jsonb_to_recordset(p_requests) as r(entry_index integer,request_index integer,prayer_text text,context text)
  where r.entry_index>=0 and r.entry_index<jsonb_array_length(v_page.entries)
  on conflict (page_id,entry_index,request_index) do nothing;
  get diagnostics v_count=row_count;
  update public.gb_journal_pages set prayers_scanned_at=now() where id=p_page and owner_id=p_owner;
  return v_count;
end;
$$;
revoke all on function public.gb_import_journal_prayers(uuid,uuid,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.gb_import_journal_prayers(uuid,uuid,timestamptz,jsonb) to service_role;
