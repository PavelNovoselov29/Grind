-- =============================================================
--  Grind — databázové schéma (PostgreSQL / Supabase)
-- =============================================================
--  Jak použít:
--  1) V Supabase otevři projekt → SQL Editor → New query
--  2) Zkopíruj celý tento soubor a klikni "Run"
--  Tím se vytvoří všechny tabulky, zabezpečení (RLS) i seznam cviků.
-- =============================================================

-- -------------------------------------------------------------
-- 1) PROFILES — veřejný profil uživatele (1:1 s auth.users)
-- -------------------------------------------------------------
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  username        text unique not null,
  total_xp        integer not null default 0,
  current_streak  integer not null default 0,
  longest_streak  integer not null default 0,
  bodyweight      numeric, -- tělesná váha (kg) — pro ranky cviků podle síly
  created_at      timestamptz not null default now()
);

-- -------------------------------------------------------------
-- 2) EXERCISES — knihovna cviků (předdefinované + vlastní)
-- -------------------------------------------------------------
create table if not exists public.exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_group  text not null,
  equipment     text not null,
  is_custom     boolean not null default false,
  created_by    uuid references public.profiles (id) on delete cascade
);

-- -------------------------------------------------------------
-- 3) WORKOUTS — jeden trénink (session)
-- -------------------------------------------------------------
create table if not exists public.workouts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  name          text not null default 'Trénink',
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  total_volume  numeric not null default 0,
  xp_earned     integer not null default 0
);

-- -------------------------------------------------------------
-- 4) WORKOUT_EXERCISES — které cviky jsou v tréninku
-- -------------------------------------------------------------
create table if not exists public.workout_exercises (
  id           uuid primary key default gen_random_uuid(),
  workout_id   uuid not null references public.workouts (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id),
  order_index  integer not null default 0
);

-- -------------------------------------------------------------
-- 5) SETS — jednotlivá série (opáčka × váha)
-- -------------------------------------------------------------
create table if not exists public.sets (
  id                   uuid primary key default gen_random_uuid(),
  workout_exercise_id  uuid not null references public.workout_exercises (id) on delete cascade,
  set_number           integer not null,
  reps                 integer not null default 0,
  weight               numeric not null default 0,
  rir                  integer, -- reps in reserve (opáčka v záloze; 0 = do selhání)
  is_warmup            boolean not null default false,
  completed_at         timestamptz not null default now()
);

-- -------------------------------------------------------------
-- 6) XP_EVENTS — historie získaných XP (audit)
-- -------------------------------------------------------------
create table if not exists public.xp_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  workout_id  uuid references public.workouts (id) on delete cascade,
  amount      integer not null,
  reason      text not null,
  created_at  timestamptz not null default now()
);

-- -------------------------------------------------------------
-- 7) ROUTINES — vlastní tréninkové šablony uživatele
-- -------------------------------------------------------------
create table if not exists public.routines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  name        text not null default 'Moje rutina',
  emoji       text not null default '🏋️',
  exercises   jsonb not null default '[]'::jsonb, -- [{exercise_id, name, muscle_group}]
  created_at  timestamptz not null default now()
);
create index if not exists routines_user_idx on public.routines (user_id);

-- -------------------------------------------------------------
-- 8) BODYWEIGHT_LOG — tělesná váha v čase (1 záznam na den)
-- -------------------------------------------------------------
create table if not exists public.bodyweight_log (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  date     date not null,
  weight   numeric not null,
  primary key (user_id, date)
);

-- -------------------------------------------------------------
-- 9) MEASUREMENTS — obvody těla v čase (1 snapshot na den; hodnoty v JSONB)
-- -------------------------------------------------------------
create table if not exists public.measurements (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  date     date not null,
  values   jsonb not null default '{}'::jsonb, -- { waist, chest, biceps, ... } v cm
  primary key (user_id, date)
);

-- -------------------------------------------------------------
-- 10) NUTRITION_GOALS — denní cíl kalorií + maker (1 na uživatele)
-- -------------------------------------------------------------
create table if not exists public.nutrition_goals (
  user_id   uuid primary key references public.profiles (id) on delete cascade,
  calories  integer not null default 0,
  protein   integer not null default 0,
  carbs     integer not null default 0,
  fat       integer not null default 0
);

-- -------------------------------------------------------------
-- 11) FOOD_LOG — log snědených jídel
-- -------------------------------------------------------------
create table if not exists public.food_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  date        date not null,
  name        text not null default 'Jídlo',
  grams       numeric,
  kcal        integer not null default 0,
  protein     numeric not null default 0,
  carbs       numeric not null default 0,
  fat         numeric not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists food_log_user_date_idx on public.food_log (user_id, date);

-- =============================================================
--  AUTOMATICKÉ VYTVOŘENÍ PROFILU PŘI REGISTRACI
--  Když se uživatel zaregistruje (vznikne řádek v auth.users),
--  tento trigger mu automaticky založí řádek v profiles.
--  Username vezme z metadat (zadané při registraci) nebo z e-mailu.
-- =============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================
--  ROW LEVEL SECURITY (RLS)
--  Každý uživatel vidí/mění JEN svoje data.
-- =============================================================
alter table public.profiles          enable row level security;
alter table public.exercises         enable row level security;
alter table public.workouts          enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.sets              enable row level security;
alter table public.xp_events         enable row level security;
alter table public.routines          enable row level security;
alter table public.bodyweight_log    enable row level security;
alter table public.measurements      enable row level security;
alter table public.nutrition_goals   enable row level security;
alter table public.food_log          enable row level security;

-- PROFILES: každý vidí všechny profily (kvůli budoucím žebříčkům),
-- ale měnit smí jen ten svůj.
drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all" on public.profiles
  for select using (true);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- EXERCISES: předdefinované cviky vidí všichni; vlastní jen jejich autor.
drop policy if exists "exercises_select" on public.exercises;
create policy "exercises_select" on public.exercises
  for select using (is_custom = false or created_by = auth.uid());
drop policy if exists "exercises_insert_own" on public.exercises;
create policy "exercises_insert_own" on public.exercises
  for insert with check (created_by = auth.uid() and is_custom = true);
drop policy if exists "exercises_delete_own" on public.exercises;
create policy "exercises_delete_own" on public.exercises
  for delete using (created_by = auth.uid());

-- WORKOUTS: jen vlastní (select/insert/update/delete).
drop policy if exists "workouts_all_own" on public.workouts;
create policy "workouts_all_own" on public.workouts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- WORKOUT_EXERCISES: přístup přes vlastnictví nadřazeného tréninku.
drop policy if exists "we_all_own" on public.workout_exercises;
create policy "we_all_own" on public.workout_exercises
  for all using (
    exists (select 1 from public.workouts w
            where w.id = workout_id and w.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.workouts w
            where w.id = workout_id and w.user_id = auth.uid())
  );

-- SETS: přístup přes vlastnictví tréninku (přes workout_exercises).
drop policy if exists "sets_all_own" on public.sets;
create policy "sets_all_own" on public.sets
  for all using (
    exists (
      select 1 from public.workout_exercises we
      join public.workouts w on w.id = we.workout_id
      where we.id = workout_exercise_id and w.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.workout_exercises we
      join public.workouts w on w.id = we.workout_id
      where we.id = workout_exercise_id and w.user_id = auth.uid()
    )
  );

-- XP_EVENTS: jen vlastní.
drop policy if exists "xp_all_own" on public.xp_events;
create policy "xp_all_own" on public.xp_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ROUTINES / BODYWEIGHT / MEASUREMENTS / NUTRITION / FOOD: jen vlastní.
drop policy if exists "routines_all_own" on public.routines;
create policy "routines_all_own" on public.routines
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "bodyweight_all_own" on public.bodyweight_log;
create policy "bodyweight_all_own" on public.bodyweight_log
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "measurements_all_own" on public.measurements;
create policy "measurements_all_own" on public.measurements
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "nutrition_goals_all_own" on public.nutrition_goals;
create policy "nutrition_goals_all_own" on public.nutrition_goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "food_log_all_own" on public.food_log;
create policy "food_log_all_own" on public.food_log
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =============================================================
--  SEED — základní knihovna cviků (předdefinované, is_custom = false)
-- =============================================================
insert into public.exercises (name, muscle_group, equipment, is_custom) values
  -- Hrudník (chest)
  ('Bench Press',                'chest',     'barbell',   false),
  ('Incline Bench Press',        'chest',     'barbell',   false),
  ('Machine Chest Press',        'chest',     'machine',   false),
  ('Incline Machine Chest Press','chest',     'machine',   false),
  ('Pec Deck',                   'chest',     'machine',   false),
  ('Dumbbell Press',             'chest',     'dumbbell',  false),
  ('Incline Dumbbell Press',     'chest',     'dumbbell',  false),
  ('Dumbbell Fly',               'chest',     'dumbbell',  false),
  ('Cable Crossover',            'chest',     'cable',     false),
  ('Low-to-High Cable Fly',      'chest',     'cable',     false),
  ('Push-up',                    'chest',     'bodyweight',false),
  ('Dips',                       'chest',     'bodyweight',false),
  -- Záda (back)
  ('Deadlift',                 'back',      'barbell',   false),
  ('Barbell Row',              'back',      'barbell',   false),
  ('T-Bar Row',                'back',      'barbell',   false),
  ('Dumbbell Row',             'back',      'dumbbell',  false),
  ('Chest-Supported Row',      'back',      'machine',   false),
  ('Seated Cable Row',         'back',      'cable',     false),
  ('Sagittal Plane Row',       'back',      'cable',     false),
  ('Lat Pulldown',             'back',      'cable',     false),
  ('Pull-up',                  'back',      'bodyweight',false),
  ('Chin-up',                  'back',      'bodyweight',false),
  ('Straight-arm Pulldown',    'back',      'cable',     false),
  ('Cable Pullover',           'back',      'cable',     false),
  ('Shrugs',                   'back',      'barbell',   false),
  -- Nohy (legs)
  ('Squat',                    'legs',      'barbell',   false),
  ('Front Squat',              'legs',      'barbell',   false),
  ('Smith Machine Squat',      'legs',      'machine',   false),
  ('Hack Squat',               'legs',      'machine',   false),
  ('Leg Press',                'legs',      'machine',   false),
  ('Romanian Deadlift',        'legs',      'barbell',   false),
  ('Stiff-leg Deadlift',       'legs',      'barbell',   false),
  ('Bulgarian Split Squat',    'legs',      'dumbbell',  false),
  ('Walking Lunge',            'legs',      'dumbbell',  false),
  ('Goblet Squat',             'legs',      'dumbbell',  false),
  ('Leg Extension',            'legs',      'machine',   false),
  ('Lying Leg Curl',           'legs',      'machine',   false),
  ('Seated Leg Curl',          'legs',      'machine',   false),
  ('Calf Raise',               'legs',      'machine',   false),
  ('Seated Calf Raise',        'legs',      'machine',   false),
  ('Hip Thrust',               'legs',      'barbell',   false),
  ('Hip Abduction',            'legs',      'machine',   false),
  ('Hip Adduction',            'legs',      'machine',   false),
  -- Ramena (shoulders)
  ('Overhead Press',           'shoulders', 'barbell',   false),
  ('Dumbbell Shoulder Press',  'shoulders', 'dumbbell',  false),
  ('Arnold Press',             'shoulders', 'dumbbell',  false),
  ('Machine Shoulder Press',   'shoulders', 'machine',   false),
  ('Lateral Raise',            'shoulders', 'dumbbell',  false),
  ('Machine Lateral Raise',    'shoulders', 'machine',   false),
  ('Cable Lateral Raise',      'shoulders', 'cable',     false),
  ('Cable Y-Raise',            'shoulders', 'cable',     false),
  ('Rear Delt Fly',            'shoulders', 'dumbbell',  false),
  ('Reverse Pec Deck',         'shoulders', 'machine',   false),
  ('Face Pull',                'shoulders', 'cable',     false),
  -- Ruce (arms)
  ('Barbell Curl',             'arms',      'barbell',   false),
  ('EZ-bar Curl',              'arms',      'barbell',   false),
  ('Dumbbell Curl',            'arms',      'dumbbell',  false),
  ('Incline Dumbbell Curl',    'arms',      'dumbbell',  false),
  ('Hammer Curl',              'arms',      'dumbbell',  false),
  ('Preacher Curl',            'arms',      'barbell',   false),
  ('Cable Curl',               'arms',      'cable',     false),
  ('Triceps Pushdown',         'arms',      'cable',     false),
  ('Rope Pushdown',            'arms',      'cable',     false),
  ('Overhead Triceps Extension','arms',     'dumbbell',  false),
  ('Skullcrusher',             'arms',      'barbell',   false),
  ('Close-grip Bench Press',   'arms',      'barbell',   false),
  ('Triceps Dips',             'arms',      'bodyweight',false),
  -- Břicho (core)
  ('Plank',                    'core',      'bodyweight',false),
  ('Crunch',                   'core',      'bodyweight',false),
  ('Cable Crunch',             'core',      'cable',     false),
  ('Hanging Leg Raise',        'core',      'bodyweight',false),
  ('Leg Raise',                'core',      'bodyweight',false),
  ('Ab Wheel Rollout',         'core',      'bodyweight',false),
  ('Cable Woodchopper',        'core',      'cable',     false)
on conflict do nothing;
