-- Private workout and weight tracking. Access only through the owner-checked server API.
create table if not exists public.gb_workout_sessions (
  owner_id uuid not null references auth.users(id) on delete cascade,
  day date not null check (day >= date '2027-01-01' and day <= date '2100-12-31'),
  entries jsonb not null check (jsonb_typeof(entries) = 'array' and jsonb_array_length(entries) = 5),
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, day)
);
create table if not exists public.gb_weight_checkins (
  owner_id uuid not null references auth.users(id) on delete cascade,
  day date not null check (day >= date '2027-01-01' and day <= date '2100-12-31'),
  weight_lb numeric(5,1) not null check (weight_lb > 0 and weight_lb <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, day)
);
alter table public.gb_workout_sessions enable row level security;
alter table public.gb_weight_checkins enable row level security;
revoke all on table public.gb_workout_sessions, public.gb_weight_checkins from public, anon, authenticated;
grant select, insert, update, delete on table public.gb_workout_sessions, public.gb_weight_checkins to service_role;
