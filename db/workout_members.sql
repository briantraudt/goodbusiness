-- Workout-only membership and single-use onboarding invitations. No client access.
create table if not exists public.gb_workout_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.gb_workout_invites (
  email text primary key check (email=lower(email) and length(email)<=254),
  salt text not null check (length(salt)=32),
  password_hash text not null check (length(password_hash)=64),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.gb_workout_members enable row level security;
alter table public.gb_workout_invites enable row level security;
revoke all on table public.gb_workout_members,public.gb_workout_invites from public,anon,authenticated;
grant select,insert,update,delete on table public.gb_workout_members,public.gb_workout_invites to service_role;
