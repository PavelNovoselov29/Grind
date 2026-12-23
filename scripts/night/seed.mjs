// Testovací data pro snímky obrazovek — NIKDY se nedostanou do appky.
// Vyrábí obsah localStorage (lokální režim) a snímkovací skript ho vloží do
// prohlížeče před načtením stránky. Do balíčku appky se nic z toho nepřibalí,
// protože na tenhle soubor nic ze `src/` neodkazuje.
//
//   node scripts/night/seed.mjs <varianta> > soubor.json
//   varianty: year (rok tréninku), empty (nový účet), mid (rozdělaný trénink)
import { writeFileSync } from 'node:fs'

const UID = 'u_nightseed0001'
const DAY = 86400000

// Pevné „dnes", ať jsou snímky před a po srovnatelné a nemění se s hodinou.
const NOW = new Date('2026-12-22T18:30:00')

// Deterministický generátor — stejné snímky při každém běhu.
let seedState = 42
function rnd() {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296
  return seedState / 4294967296
}

const DAYS = {
  Push: [
    ['bench-press', 'Bench Press', 60, 8],
    ['overhead-press', 'Overhead Press', 35, 8],
    ['incline-dumbbell-press', 'Incline Dumbbell Press', 22, 10],
    ['lateral-raise', 'Lateral Raise', 8, 14],
    ['triceps-pushdown', 'Triceps Pushdown', 25, 12],
  ],
  Pull: [
    ['deadlift', 'Deadlift', 100, 5],
    ['pull-up', 'Pull-up', 0, 8],
    ['barbell-row', 'Barbell Row', 55, 8],
    ['lat-pulldown', 'Lat Pulldown', 50, 10],
    ['barbell-curl', 'Barbell Curl', 25, 10],
  ],
  Legs: [
    ['squat', 'Squat', 80, 6],
    ['romanian-deadlift', 'Romanian Deadlift', 70, 8],
    ['leg-press', 'Leg Press', 140, 10],
    ['leg-curl', 'Leg Curl', 35, 12],
    ['calf-raise', 'Standing Calf Raise', 60, 12],
  ],
}

const MUSCLES = {
  Push: ['chest', 'shoulders', 'chest', 'shoulders', 'arms'],
  Pull: ['back', 'back', 'back', 'back', 'arms'],
  Legs: ['legs', 'legs', 'legs', 'legs', 'legs'],
}

function round(x, step) {
  return Math.round(x / step) * step
}

function makeWorkouts(count) {
  const out = []
  const names = ['Push', 'Pull', 'Legs']
  let t = NOW.getTime() - DAY // poslední trénink včera
  for (let i = 0; i < count; i++) {
    const name = names[(count - 1 - i) % 3]
    // Čím starší trénink, tím nižší váhy — graf pokroku pak má kam růst.
    const progress = 1 - (i / count) * 0.22
    const start = new Date(t)
    start.setHours(17 + Math.floor(rnd() * 3), Math.floor(rnd() * 60), 0, 0)
    const dur = 50 + Math.floor(rnd() * 30)
    let volume = 0
    const exercises = DAYS[name].map(([id, exName, base, reps]) => {
      const w = round(base * progress, 2.5)
      const sets = [0, 1, 2].map((k) => {
        const r = Math.max(3, reps - k - Math.floor(rnd() * 2))
        volume += w * r
        return { weight: w, reps: r, rir: 2 - Math.min(k, 2), is_warmup: false }
      })
      return { exercise_id: id, name: exName, sets }
    })
    out.push({
      id: 'w_seed' + String(i).padStart(4, '0'),
      user_id: UID,
      name,
      started_at: start.toISOString(),
      finished_at: new Date(start.getTime() + dur * 60000).toISOString(),
      total_volume: Math.round(volume),
      xp_earned: 40 + Math.floor(rnd() * 40),
      exercises,
    })
    t -= DAY * (rnd() < 0.3 ? 3 : 2)
  }
  return out
}

function dateKey(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function makeBodyweight(days) {
  const out = []
  let w = 84.6
  for (let i = days; i >= 0; i--) {
    w -= 0.045 // pomalá redukce
    if (rnd() < 0.2) continue // vynechaný den
    const noise = (rnd() - 0.5) * 1.2
    out.push({ date: dateKey(new Date(NOW.getTime() - i * DAY)), weight: Math.round((w + noise) * 10) / 10 })
  }
  return out
}

function base(username) {
  return {
    'gymrat-theme': 'black',
    gymrat_users: JSON.stringify([{ id: UID, email: 'night@example.test', password: 'pw', username }]),
    gymrat_session: JSON.stringify(UID),
    ['grind_onboarded_' + UID]: '1',
    ['grind_tutorial_' + UID]: '1',
  }
}

function bests(workouts) {
  const lifts = {}
  const e1 = {}
  for (const w of workouts)
    for (const ex of w.exercises)
      for (const s of ex.sets) {
        lifts[ex.name] = Math.max(lifts[ex.name] || 0, s.weight)
        e1[ex.name] = Math.max(e1[ex.name] || 0, Math.round(s.weight * (1 + s.reps / 30)))
      }
  return { lifts, e1 }
}

export function build(variant) {
  seedState = 42
  if (variant === 'empty') {
    return {
      ...base('Sam'),
      gymrat_profiles: JSON.stringify({
        [UID]: { id: UID, username: 'Sam', total_xp: 0, current_streak: 0, longest_streak: 0 },
      }),
      gymrat_workouts: '[]',
    }
  }
  if (variant === 'fresh') {
    // Úplně první spuštění: žádný účet, žádné příznaky — uvidí se onboarding.
    return {}
  }
  const count = variant === 'huge' ? 1200 : 140
  const workouts = makeWorkouts(count)
  const { lifts, e1 } = bests(workouts)
  const st = {
    ...base('Pavel'),
    gymrat_profiles: JSON.stringify({
      [UID]: {
        id: UID,
        username: 'Pavel',
        total_xp: workouts.reduce((s, w) => s + w.xp_earned, 0),
        current_streak: 9,
        longest_streak: 23,
        bodyweight: 81.6,
      },
    }),
    gymrat_workouts: JSON.stringify(workouts),
    ['gymrat_lifts_' + UID]: JSON.stringify(lifts),
    ['gymrat_e1rm_' + UID]: JSON.stringify(e1),
    ['gymrat_bodyweight_' + UID]: JSON.stringify(makeBodyweight(75)),
    ['gymrat_liftgoals_' + UID]: JSON.stringify({ 'Bench Press': 100, Squat: 140 }),
    ['gymrat_nutrition_goal_' + UID]: JSON.stringify({ calories: 2600, protein: 180, carbs: 260, fat: 80 }),
    ['gymrat_weight_goal_' + UID]: JSON.stringify('cut'),
    ['gymrat_splits_' + UID]: JSON.stringify([
      {
        id: 's_seed1',
        name: 'Push Pull Legs',
        accent: 'orange',
        icon: 'barbell',
        days: Object.entries(DAYS).map(([name, exs], i) => ({
          id: 'd' + (i + 1),
          name,
          exercises: exs.map(([id, exName, , reps], k) => ({
            exercise_id: id,
            name: exName,
            muscle_group: MUSCLES[name][k],
            sets: 3,
            // Rozsah jako v opravdových splitech (editor ukládá „8–12").
            reps: `${reps}–${reps + 4}`,
          })),
        })),
      },
    ]),
    ['gymrat_split_prefs_' + UID]: JSON.stringify({ activeId: 's_seed1', builtinHidden: true, convertedId: null }),
  }
  if (variant === 'mid') {
    // Rozdělaný trénink: první cvik hotový, druhý v půlce.
    st['gymrat_draft_' + UID] = JSON.stringify({
      name: 'Push',
      // Skutečný čas, ne pevné „dnes" — hodiny tréninku počítají od teď.
      started_at: new Date(Date.now() - 24 * 60000).toISOString(),
      exercises: [
        {
          exercise_id: 'bench-press',
          name: 'Bench Press',
          sets: [
            { weight: 60, reps: 8, rir: 2, is_warmup: false, done: true },
            { weight: 60, reps: 8, rir: 1, is_warmup: false, done: true },
            { weight: 60, reps: 7, rir: 0, is_warmup: false, done: true },
          ],
        },
        {
          exercise_id: 'overhead-press',
          name: 'Overhead Press',
          sets: [
            { weight: 35, reps: 8, rir: 2, is_warmup: false, done: true },
            { weight: 35, reps: '', rir: '', is_warmup: false },
            { weight: 35, reps: '', rir: '', is_warmup: false },
          ],
        },
        {
          exercise_id: 'incline-dumbbell-press',
          name: 'Incline Dumbbell Press',
          sets: [
            { weight: 22, reps: '', rir: '', is_warmup: false },
            { weight: 22, reps: '', rir: '', is_warmup: false },
          ],
        },
      ],
    })
  }
  return st
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const variant = process.argv[2] || 'year'
  const out = process.argv[3]
  const json = JSON.stringify(build(variant))
  if (out) writeFileSync(out, json)
  else process.stdout.write(json)
}
