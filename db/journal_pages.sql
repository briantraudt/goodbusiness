-- Private journal digitization. Only the server role can read/write this table.
create table if not exists public.gb_journal_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null check (length(file_name) between 1 and 220),
  file_sha256 text not null check (file_sha256 ~ '^[0-9a-f]{64}$'),
  entries jsonb not null check (jsonb_typeof(entries) = 'array' and jsonb_array_length(entries) between 1 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, file_sha256)
);
alter table public.gb_journal_pages enable row level security;
revoke all on table public.gb_journal_pages from public, anon, authenticated;
grant select, insert, update, delete on table public.gb_journal_pages to service_role;
create index if not exists gb_journal_pages_owner_created_idx on public.gb_journal_pages(owner_id, created_at desc, id desc);
