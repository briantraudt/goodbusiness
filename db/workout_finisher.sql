-- Keep the regular five-exercise rotation intact while adding a separate daily finisher.
alter table public.gb_workout_sessions
  add column if not exists pushup_reps integer check (pushup_reps between 0 and 999),
  add column if not exists pushup_variation text not null default '' check (pushup_variation in ('','Standard','Incline','Knees'));
