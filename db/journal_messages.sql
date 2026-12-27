-- Private excerpts from the journal, separate from prayer requests.
alter table public.gb_journal_pages add column if not exists messages_scanned_at timestamptz;
create table if not exists public.gb_journal_messages (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 page_id uuid not null references public.gb_journal_pages(id) on delete cascade,
 entry_index integer not null check (entry_index between 0 and 29),
 message_date date,
 message_text text not null check (length(message_text) between 1 and 30000),
 review_note text not null default '' check (length(review_note)<=1500),
 source_excerpt text not null check (length(source_excerpt)<=30000),
 source_filename text not null,
 created_at timestamptz not null default now(),
 unique(page_id,entry_index)
);
alter table public.gb_journal_messages enable row level security;
revoke all on table public.gb_journal_messages from public, anon, authenticated;
grant select, insert, update, delete on table public.gb_journal_messages to service_role;
create index if not exists gb_journal_messages_owner_date on public.gb_journal_messages(owner_id,message_date,id);
create or replace function public.gb_import_journal_messages(
 p_owner uuid, p_page uuid, p_revision timestamptz, p_messages jsonb
) returns integer language plpgsql security invoker set search_path='' as $$
declare
 v_page public.gb_journal_pages%rowtype;
 v_count integer;
begin
 select * into v_page from public.gb_journal_pages where id=p_page and owner_id=p_owner for update;
 if not found then raise exception 'Page not found'; end if;
 if v_page.messages_scanned_at is not null then return 0; end if;
 if v_page.updated_at<>p_revision then raise exception 'Page changed; retry'; end if;
 if jsonb_typeof(p_messages)<>'array' or jsonb_array_length(p_messages)>30 then raise exception 'Invalid messages'; end if;
 if exists(select 1 from jsonb_to_recordset(p_messages) as r(entry_index integer,message_text text)
   where r.entry_index<0 or r.entry_index>=jsonb_array_length(v_page.entries)
   or r.message_text is null or length(r.message_text)=0
   or strpos(v_page.entries->r.entry_index->>'text',r.message_text)=0) then
   raise exception 'Excerpt not present in source';
 end if;
 insert into public.gb_journal_messages(owner_id,page_id,entry_index,message_date,message_text,review_note,source_excerpt,source_filename)
 select p_owner,p_page,r.entry_index,(v_page.entries->r.entry_index->>'date')::date,
   r.message_text,coalesce(r.review_note,''),v_page.entries->r.entry_index->>'text',v_page.file_name
 from jsonb_to_recordset(p_messages) as r(entry_index integer,message_text text,review_note text)
 on conflict (page_id,entry_index) do nothing;
 get diagnostics v_count=row_count;
 update public.gb_journal_pages set messages_scanned_at=now() where id=p_page and owner_id=p_owner;
 return v_count;
end;
$$;
revoke all on function public.gb_import_journal_messages(uuid,uuid,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.gb_import_journal_messages(uuid,uuid,timestamptz,jsonb) to service_role;
