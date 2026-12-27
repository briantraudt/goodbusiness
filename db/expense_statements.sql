-- Owner-only statement archive. No client role has direct table access.
create table public.gb_expense_statements (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 file_name text not null check(length(file_name) between 1 and 220),
 issuer text not null check(length(issuer) between 1 and 100),
 statement_month date not null check(extract(day from statement_month)=1),
 file_type text not null check(file_type in ('pdf','csv')),
 file_size integer not null check(file_size between 1 and 2097152),
 file_sha256 text not null check(length(file_sha256)=64),
 file_base64 text not null check(length(file_base64)<=2796204),
 transactions jsonb not null default '[]' check(jsonb_typeof(transactions)='array' and jsonb_array_length(transactions)<=1000),
 transaction_count integer generated always as (jsonb_array_length(transactions)) stored,
 net_cents bigint not null default 0,
 unassigned_count integer not null default 0,
 created_at timestamptz not null default now(),
 unique(owner_id,file_sha256)
);
alter table public.gb_expense_statements enable row level security;
revoke all on public.gb_expense_statements from public, anon, authenticated;
grant select,insert,update,delete on public.gb_expense_statements to service_role;
create index gb_expense_statements_owner_month on public.gb_expense_statements(owner_id,statement_month desc,created_at desc);
