-- Optional for historical sessions; daily sit-up counts are private and independent of push-ups.
alter table public.gb_workout_sessions
  add column if not exists situp_reps integer check (situp_reps between 0 and 999);
