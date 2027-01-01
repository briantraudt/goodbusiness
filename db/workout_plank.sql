-- Private daily plank holds, in whole seconds. Existing workout rows stay unchanged.
alter table public.gb_workout_sessions
  add column if not exists plank_seconds integer check (plank_seconds between 0 and 3600);
