-- =============================================================
--  Grind — schéma pro ČISTÝ PostgreSQL (vlastní API server)
-- =============================================================
--  Rozdíl oproti supabase/schema.sql:
--   - vlastní tabulka `users` (email + password_hash) místo auth.users
--   - žádné RLS ani auth.uid() — vlastnictví hlídá API (WHERE user_id=$1)
--   - žádný trigger na auth.users — profil zakládá API při registraci
--  Spouští se přes: server/scripts/apply-schema (viz README).
-- =============================================================

-- gen_random_uuid() je v jádře od PG13, ale jistota neuškodí:
create extension if not exists pgcrypto;

-- -------------------------------------------------------------
-- USERS — přihlašovací účet (email + zahashované heslo)
-- -------------------------------------------------------------
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  password_hash text not null,
  username      text not null,
  created_at    timestamptz not null default now()
);

-- Migrace pro účty přes Google („Sign in with Google"):
--  - password_hash smí být NULL (uživatel heslo nemá, přihlašuje se Googlem),
--  - google_sub = trvalé ID uživatele u Googlu (nemění se ani při změně e-mailu),
--  - avatar_url = profilovka z Google účtu.
-- Blok je idempotentní, běží při každém startu serveru.
alter table users alter column password_hash drop not null;
alter table users add column if not exists google_sub text;
alter table users add column if not exists avatar_url text;
create unique index if not exists users_google_sub_idx on users (google_sub);

-- -------------------------------------------------------------
-- PROFILES — veřejný profil (1:1 s users)
-- -------------------------------------------------------------
create table if not exists profiles (
  id              uuid primary key references users (id) on delete cascade,
  username        text unique not null,
  total_xp        integer not null default 0,
  current_streak  integer not null default 0,
  longest_streak  integer not null default 0,
  bodyweight      numeric,
  created_at      timestamptz not null default now()
);

-- -------------------------------------------------------------
-- EXERCISES — knihovna cviků (předdefinované + vlastní)
-- -------------------------------------------------------------
create table if not exists exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_group  text not null,
  equipment     text not null,
  is_custom     boolean not null default false,
  created_by    uuid references profiles (id) on delete cascade
);

-- -------------------------------------------------------------
-- WORKOUTS — jeden trénink (session)
-- -------------------------------------------------------------
create table if not exists workouts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles (id) on delete cascade,
  name          text not null default 'Trénink',
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  total_volume  numeric not null default 0,
  xp_earned     integer not null default 0
);
create index if not exists workouts_user_idx on workouts (user_id, finished_at desc);
-- Trénink uložený bez spojení odchází na server později, klidně několikrát
-- (odpověď se ztratí, appka to zkusí znovu). client_id z telefonu zajistí,
-- že se nezapíše dvakrát a XP se nepřičte dvakrát.
alter table workouts add column if not exists client_id text;
create unique index if not exists workouts_client_idx on workouts (user_id, client_id);

-- -------------------------------------------------------------
-- WORKOUT_EXERCISES — které cviky jsou v tréninku
-- -------------------------------------------------------------
create table if not exists workout_exercises (
  id           uuid primary key default gen_random_uuid(),
  workout_id   uuid not null references workouts (id) on delete cascade,
  exercise_id  uuid references exercises (id),
  name         text not null default '',   -- název (kvůli vlastním/lokálním id)
  order_index  integer not null default 0
);
-- Poznámka ke cviku z obrazovky tréninku. Appka ji posílala odjakživa, ale
-- server ji zahazoval — a příští trénink ji má ukázat jako „Last note".
alter table workout_exercises add column if not exists note text;
-- Vlastní cvik, který už byl v nějakém tréninku, nešel smazat — cizí klíč
-- bez `on delete` vrátil chybu a appka hlásila výpadek serveru. Série nesou
-- název cviku, takže stačí odkaz vynulovat. Kontrola confdeltype ('n' =
-- set null) dělá blok opakovatelným: při dalším startu už nic nemění.
do $$
declare fk text;
begin
  select conname into fk from pg_constraint
   where conrelid = 'workout_exercises'::regclass and contype = 'f'
     and confrelid = 'exercises'::regclass and confdeltype <> 'n';
  if fk is not null then
    execute format('alter table workout_exercises drop constraint %I', fk);
    alter table workout_exercises
      add constraint workout_exercises_exercise_id_fkey
      foreign key (exercise_id) references exercises (id) on delete set null;
  end if;
end $$;

-- -------------------------------------------------------------
-- SETS — jednotlivá série (opáčka × váha)
-- -------------------------------------------------------------
create table if not exists sets (
  id                   uuid primary key default gen_random_uuid(),
  workout_exercise_id  uuid not null references workout_exercises (id) on delete cascade,
  set_number           integer not null,
  reps                 integer not null default 0,
  weight               numeric not null default 0,
  rir                  integer,
  is_warmup            boolean not null default false,
  completed_at         timestamptz not null default now()
);

-- Strana u jednoručního cviku (L / R), u obouručních null. Přibylo až
-- v 1.0.18, proto alter — create table výš se u existující DB nespustí.
alter table sets add column if not exists side text;

-- -------------------------------------------------------------
-- XP_EVENTS — historie získaných XP (audit)
-- -------------------------------------------------------------
create table if not exists xp_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  workout_id  uuid references workouts (id) on delete cascade,
  amount      integer not null,
  reason      text not null,
  created_at  timestamptz not null default now()
);

-- -------------------------------------------------------------
-- ROUTINES — vlastní tréninkové šablony
-- -------------------------------------------------------------
create table if not exists routines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  name        text not null default 'Moje rutina',
  emoji       text not null default '🏋️',
  exercises   jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists routines_user_idx on routines (user_id);

-- -------------------------------------------------------------
-- SPLITS — uživatelův vlastní split (několik dní, každý se seznamem cviků)
--
-- Dny jsou jsonb, ne vlastní tabulka: split se vždy čte i ukládá celý
-- najednou z jedné obrazovky, nikdo se neptá na jednotlivý den zvlášť.
-- Stejně to dělají rutiny výše.
-- -------------------------------------------------------------
create table if not exists splits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  name        text not null default 'My split',
  accent      text not null default '#3b82f6',
  icon        text not null default 'barbell',
  days        jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists splits_user_idx on splits (user_id);

-- -------------------------------------------------------------
-- EXERCISE_SETTINGS — nastavení cviku pro ranky: stroj se závažím
-- (plný zásobník, krok závaží) nebo přepnutý druh (stack / volná váha).
-- -------------------------------------------------------------
create table if not exists exercise_settings (
  user_id     uuid not null references profiles (id) on delete cascade,
  exercise    text not null,
  kind        text,
  full_stack  numeric,
  step        numeric,
  updated_at  timestamptz not null default now(),
  primary key (user_id, exercise)
);

-- -------------------------------------------------------------
-- LIFT_GOALS — osobní milníky síly u cviku (kam se chci dostat)
-- -------------------------------------------------------------
create table if not exists lift_goals (
  user_id       uuid not null references profiles (id) on delete cascade,
  exercise      text not null,
  start_weight  numeric not null default 0,
  start_reps    integer not null default 0,
  goal_weight   numeric not null,
  step          numeric not null default 10,
  created_at    timestamptz not null default now(),
  primary key (user_id, exercise)
);

-- -------------------------------------------------------------
-- BODYWEIGHT_LOG — tělesná váha v čase (1 na den)
-- -------------------------------------------------------------
create table if not exists bodyweight_log (
  user_id  uuid not null references profiles (id) on delete cascade,
  date     date not null,
  weight   numeric not null,
  primary key (user_id, date)
);

-- -------------------------------------------------------------
-- MEASUREMENTS — obvody těla v čase (JSONB hodnoty)
-- -------------------------------------------------------------
create table if not exists measurements (
  user_id  uuid not null references profiles (id) on delete cascade,
  date     date not null,
  values   jsonb not null default '{}'::jsonb,
  primary key (user_id, date)
);

-- -------------------------------------------------------------
-- NUTRITION_GOALS — denní cíl kalorií + maker (1 na uživatele)
-- -------------------------------------------------------------
create table if not exists nutrition_goals (
  user_id   uuid primary key references profiles (id) on delete cascade,
  calories  integer not null default 0,
  protein   integer not null default 0,
  carbs     integer not null default 0,
  fat       integer not null default 0
);

-- -------------------------------------------------------------
-- FOOD_LOG — log snědených jídel
-- -------------------------------------------------------------
create table if not exists food_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  date        date not null,
  name        text not null default 'Jídlo',
  grams       numeric,
  kcal        integer not null default 0,
  protein     numeric not null default 0,
  carbs       numeric not null default 0,
  fat         numeric not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists food_log_user_date_idx on food_log (user_id, date);

-- -------------------------------------------------------------
-- FORM_RESETS — "od téhle chvíle počítej cvik znovu"
--
-- Když se u cviku zpřesní technika, spadne počet opakování při stejné
-- zátěži. Technicky je to lepší série, ale bez tohohle záznamu by appka
-- hlásila propad a progrese by tlačila zpátky na stará (nadhodnocená)
-- čísla. Tréninky se nemažou — jen se starší než reset_at neberou jako
-- referenční pro Previous, progresi a rekordy.
-- -------------------------------------------------------------
create table if not exists form_resets (
  user_id        uuid not null references profiles (id) on delete cascade,
  exercise_name  text not null,
  reset_at       timestamptz not null default now(),
  primary key (user_id, exercise_name)
);

-- =============================================================
--  SEED — základní knihovna cviků (jen pokud je tabulka prázdná)
-- =============================================================
insert into exercises (name, muscle_group, equipment, is_custom)
select v.name, v.muscle_group, v.equipment, false
from (values
  ('Bench Press',                'chest',     'barbell'),
  ('Incline Bench Press',        'chest',     'barbell'),
  ('Machine Chest Press',        'chest',     'machine'),
  ('Incline Machine Chest Press','chest',     'machine'),
  ('Pec Deck',                   'chest',     'machine'),
  ('Dumbbell Press',             'chest',     'dumbbell'),
  ('Incline Dumbbell Press',     'chest',     'dumbbell'),
  ('Dumbbell Fly',               'chest',     'dumbbell'),
  ('Cable Crossover',            'chest',     'cable'),
  ('Low-to-High Cable Fly',      'chest',     'cable'),
  ('Push-up',                    'chest',     'bodyweight'),
  ('Dips',                       'chest',     'bodyweight'),
  ('Deadlift',                   'back',      'barbell'),
  ('Barbell Row',                'back',      'barbell'),
  ('T-Bar Row',                  'back',      'barbell'),
  ('Dumbbell Row',               'back',      'dumbbell'),
  ('Chest-Supported Row',        'back',      'machine'),
  ('Seated Cable Row',           'back',      'cable'),
  ('Sagittal Plane Row',         'back',      'cable'),
  ('Lat Pulldown',               'back',      'cable'),
  ('Pull-up',                    'back',      'bodyweight'),
  ('Chin-up',                    'back',      'bodyweight'),
  ('Straight-arm Pulldown',      'back',      'cable'),
  ('Cable Pullover',             'back',      'cable'),
  ('Shrugs',                     'back',      'barbell'),
  ('Squat',                      'legs',      'barbell'),
  ('Front Squat',                'legs',      'barbell'),
  ('Smith Machine Squat',        'legs',      'machine'),
  ('Hack Squat',                 'legs',      'machine'),
  ('Leg Press',                  'legs',      'machine'),
  ('Romanian Deadlift',          'legs',      'barbell'),
  ('Stiff-leg Deadlift',         'legs',      'barbell'),
  ('Bulgarian Split Squat',      'legs',      'dumbbell'),
  ('Walking Lunge',              'legs',      'dumbbell'),
  ('Goblet Squat',               'legs',      'dumbbell'),
  ('Leg Extension',              'legs',      'machine'),
  ('Lying Leg Curl',             'legs',      'machine'),
  ('Seated Leg Curl',            'legs',      'machine'),
  ('Calf Raise',                 'legs',      'machine'),
  ('Seated Calf Raise',          'legs',      'machine'),
  ('Hip Thrust',                 'legs',      'barbell'),
  ('Hip Abduction',              'legs',      'machine'),
  ('Hip Adduction',              'legs',      'machine'),
  ('Overhead Press',             'shoulders', 'barbell'),
  ('Dumbbell Shoulder Press',    'shoulders', 'dumbbell'),
  ('Arnold Press',               'shoulders', 'dumbbell'),
  ('Machine Shoulder Press',     'shoulders', 'machine'),
  ('Lateral Raise',              'shoulders', 'dumbbell'),
  ('Machine Lateral Raise',      'shoulders', 'machine'),
  ('Cable Lateral Raise',        'shoulders', 'cable'),
  ('Cable Y-Raise',              'shoulders', 'cable'),
  ('Rear Delt Fly',              'shoulders', 'dumbbell'),
  ('Reverse Pec Deck',           'shoulders', 'machine'),
  ('Face Pull',                  'shoulders', 'cable'),
  ('Barbell Curl',               'arms',      'barbell'),
  ('EZ-bar Curl',                'arms',      'barbell'),
  ('Dumbbell Curl',              'arms',      'dumbbell'),
  ('Incline Dumbbell Curl',      'arms',      'dumbbell'),
  ('Hammer Curl',                'arms',      'dumbbell'),
  ('Preacher Curl',              'arms',      'barbell'),
  ('Cable Curl',                 'arms',      'cable'),
  ('Triceps Pushdown',           'arms',      'cable'),
  ('Rope Pushdown',              'arms',      'cable'),
  ('Overhead Triceps Extension', 'arms',      'dumbbell'),
  ('Skullcrusher',               'arms',      'barbell'),
  ('Close-grip Bench Press',     'arms',      'barbell'),
  ('Triceps Dips',               'arms',      'bodyweight'),
  ('Plank',                      'core',      'bodyweight'),
  ('Crunch',                     'core',      'bodyweight'),
  ('Cable Crunch',               'core',      'cable'),
  ('Hanging Leg Raise',          'core',      'bodyweight'),
  ('Leg Raise',                  'core',      'bodyweight'),
  ('Ab Wheel Rollout',           'core',      'bodyweight'),
  ('Cable Woodchopper',          'core',      'cable')
) as v(name, muscle_group, equipment)
where not exists (select 1 from exercises where is_custom = false);

-- -------------------------------------------------------------
--  Doplnění cviků, které přibyly až později (Upper split varianty).
--  Na rozdíl od seedu výše běží tenhle blok POKAŽDÉ a přidá jen to,
--  co v tabulce ještě není — díky tomu se produkční DB (Neon) doplní
--  sama při dalším startu serveru, aniž by se cokoli duplikovalo.
-- -------------------------------------------------------------
insert into exercises (name, muscle_group, equipment, is_custom)
select v.name, v.muscle_group, v.equipment, false
from (values
  ('Machine Lateral Raise (Elbow Support)', 'shoulders', 'machine'),
  ('Recline Curl',                          'arms',      'dumbbell'),
  ('Single-Arm Cuffed Triceps Pushdown',    'arms',      'cable'),
  ('Wide-Grip Lat Pulldown',                'back',      'cable'),
  ('Single-Arm Machine Row',                'back',      'machine'),
  ('Chest-Supported T-Bar Row',             'back',      'machine'),
  ('Pec Deck (D-Handles)',                  'chest',     'machine'),
  ('Incline Smith Machine Press',           'chest',     'machine'),
  ('Straight-Leg Calf Raise (Machine)',     'legs',      'machine'),
  ('Decline Crunch',                        'core',      'bodyweight'),
  -- Nový Upper (říjen 2026) + seated curl a hyperextenze do Loweru.
  ('Dumbbell Supination',                   'arms',      'dumbbell'),
  ('Triceps Extension',                     'arms',      'cable'),
  ('Sagittal Lat Pulldown',                 'back',      'cable'),
  ('Kelso Shrug',                           'back',      'machine'),
  ('Dumbbell Pullover',                     'back',      'dumbbell'),
  ('Smith Machine Shoulder Press',          'shoulders', 'machine'),
  ('Wrist Curl',                            'arms',      'dumbbell'),
  ('Finger Flexion',                        'arms',      'dumbbell'),
  ('Reverse Curl',                          'arms',      'barbell'),
  ('45° Hyperextension',                    'legs',      'bodyweight'),
  -- Běžné stroje a kladky pro vlastní splity (listopad 2026).
  ('Decline Machine Chest Press',           'chest',     'machine'),
  ('Smith Machine Bench Press',             'chest',     'machine'),
  ('Plate-Loaded Chest Press',              'chest',     'machine'),
  ('Cable Chest Press',                     'chest',     'cable'),
  ('Incline Cable Fly',                     'chest',     'cable'),
  ('High-to-Low Cable Fly',                 'chest',     'cable'),
  ('Assisted Dip (Machine)',                'chest',     'machine'),
  ('Assisted Pull-up (Machine)',            'back',      'machine'),
  ('Seated Machine Row',                    'back',      'machine'),
  ('Plate-Loaded Lat Pulldown',             'back',      'machine'),
  ('Close-Grip Lat Pulldown',               'back',      'cable'),
  ('Single-Arm Lat Pulldown',               'back',      'cable'),
  ('Single-Arm Cable Row',                  'back',      'cable'),
  ('Machine Pullover',                      'back',      'machine'),
  ('Back Extension (Machine)',              'back',      'machine'),
  ('Dumbbell Shrug',                        'back',      'dumbbell'),
  ('Machine Shrug',                         'back',      'machine'),
  ('Pendulum Squat',                        'legs',      'machine'),
  ('Belt Squat',                            'legs',      'machine'),
  ('V-Squat',                               'legs',      'machine'),
  ('Single-Leg Leg Press',                  'legs',      'machine'),
  ('Single-Leg Leg Extension',              'legs',      'machine'),
  ('Standing Leg Curl',                     'legs',      'machine'),
  ('Hip Thrust Machine',                    'legs',      'machine'),
  ('Smith Machine Hip Thrust',              'legs',      'machine'),
  ('Glute Kickback (Machine)',              'legs',      'machine'),
  ('Cable Glute Kickback',                  'legs',      'cable'),
  ('Leg Press Calf Raise',                  'legs',      'machine'),
  ('Smith Machine Lunge',                   'legs',      'machine'),
  ('Cable Front Raise',                     'shoulders', 'cable'),
  ('Dumbbell Front Raise',                  'shoulders', 'dumbbell'),
  ('Cable Rear Delt Fly',                   'shoulders', 'cable'),
  ('Cable Upright Row',                     'shoulders', 'cable'),
  ('Machine Biceps Curl',                   'arms',      'machine'),
  ('Machine Preacher Curl',                 'arms',      'machine'),
  ('Bayesian Cable Curl',                   'arms',      'cable'),
  ('Rope Hammer Curl',                      'arms',      'cable'),
  ('Concentration Curl',                    'arms',      'dumbbell'),
  ('Machine Triceps Extension',             'arms',      'machine'),
  ('Seated Dip Machine',                    'arms',      'machine'),
  ('Overhead Cable Triceps Extension',      'arms',      'cable'),
  ('Ab Crunch Machine',                     'core',      'machine'),
  ('Knee Raise (Captain Chair)',            'core',      'bodyweight'),
  ('Torso Rotation Machine',                'core',      'machine'),
  ('Cable Pallof Press',                    'core',      'cable'),
  ('Side Plank',                            'core',      'bodyweight')
) as v(name, muscle_group, equipment)
where not exists (
  select 1 from exercises e
   where lower(e.name) = lower(v.name) and e.is_custom = false
);
