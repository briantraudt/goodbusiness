-- Private He Is Bible-study archive; only the authenticated owner-facing server reads it.
create table public.gb_he_is_entries (
  owner_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  section text not null check (section in ('God','Jesus','The Holy Spirit')),
  scripture text not null check (length(scripture) between 1 and 500),
  observations text[] not null check (cardinality(observations) between 1 and 100 and array_position(observations, null) is null),
  primary key (owner_id, entry_date)
);
alter table public.gb_he_is_entries enable row level security;
revoke all on table public.gb_he_is_entries from public, anon, authenticated;
grant select, insert, update on table public.gb_he_is_entries to service_role;
