// =============================================================
//  RUTINY / ŠABLONY TRÉNINKU (Push / Pull / Legs, Upper/Lower…)
//  Šablona = pojmenovaný seznam cviků. Cvik může mít i doporučený
//  počet sérií a cílový rozsah opakování — pak se při startu
//  tréninku předvyplní tolik sérií a jako nápověda ukáže cíl reps.
//  Výchozí šablony jsou tady v JS; vlastní si uživatel ukládá
//  do localStorage (viz backend.js: listRoutines / saveRoutine).
// =============================================================
import { EXERCISES } from './exercises'

// Pomocník: přijme buď název cviku, nebo [název, série, opakování].
// Neexistující názvy (překlep) tiše přeskočí.
function pick(items) {
  return items
    .map((it) => {
      const [name, sets, reps] = Array.isArray(it) ? it : [it]
      const e = EXERCISES.find((x) => x.name === name)
      if (!e) return null
      const out = { exercise_id: e.id, name: e.name, muscle_group: e.muscle_group }
      if (sets != null) out.sets = sets // doporučený počet pracovních sérií
      if (reps != null) out.reps = reps // cílový rozsah opakování (nápověda)
      return out
    })
    .filter(Boolean)
}

// Výchozí (vestavěné) šablony.
export const DEFAULT_ROUTINES = [
  {
    id: 'tpl-upper',
    builtin: true,
    name: 'Upper',
    emoji: '💪',
    accent: '#f59e0b',
    note: 'Every set to failure (0 RIR)',
    exercises: pick([
      ['Pec Deck', 2, '5–7'],
      ['T-Bar Row', 2, '5–7'],
      ['Incline Machine Chest Press', 2, '5–7'], // "elbows tucked"
      ['Lat Pulldown', 2, '5–7'],
      ['Sagittal Plane Row', 2, '5–7'],
      ['Machine Shoulder Press', 2, '5–7'],
      ['Machine Lateral Raise', 2, '5–7'],
      ['Preacher Curl', 2, '5–7'],
      ['Triceps Pushdown', 2, '5–7'],
      ['Hammer Curl', 2, '5–7'],
    ]),
  },
  {
    id: 'tpl-lower',
    builtin: true,
    name: 'Lower',
    emoji: '🦿',
    accent: '#10b981',
    note: 'Every set to failure (0 RIR)',
    exercises: pick([
      ['Leg Extension', 2, '5–7'],
      ['Hack Squat', 2, '5–7'],
      ['Lying Leg Curl', 2, '5–7'], // "laying leg curl"
      ['Stiff-leg Deadlift', 2, '5–7'], // SLDL
      ['Hip Adduction', 2, '5–7'], // adductor machine
      ['Calf Raise', 2, '5–7'], // straight-knee (stojící)
      ['Cable Crunch', 2, '5–7'],
    ]),
  },
  {
    id: 'tpl-push',
    builtin: true,
    name: 'Push',
    emoji: '🔼',
    accent: '#f43f5e',
    note: 'Every set to failure (0 RIR)',
    exercises: pick([
      ['Pec Deck', 2, '5–7'],
      ['Incline Machine Chest Press', 2, '5–7'], // "with tucked elbows"
      ['Machine Shoulder Press', 2, '5–7'],
      ['Machine Lateral Raise', 2, '5–7'],
      ['Triceps Pushdown', 2, '5–7'],
    ]),
  },
  {
    id: 'tpl-pull',
    builtin: true,
    name: 'Pull',
    emoji: '🔽',
    accent: '#60a5fa',
    note: 'Every set to failure (0 RIR)',
    exercises: pick([
      ['Lat Pulldown', 2, '5–7'],
      ['T-Bar Row', 2, '5–7'],
      ['Chest-Supported Row', 2, '5–7'],
      ['Sagittal Plane Row', 2, '5–7'],
      ['Reverse Pec Deck', 2, '5–7'],
      ['Preacher Curl', 2, '5–7'],
      ['Hammer Curl', 2, '5–7'],
    ]),
  },
  {
    id: 'tpl-anterior',
    builtin: true,
    name: 'Anterior',
    emoji: '⬆️',
    accent: '#fb7185',
    note: 'Push + Quads, sets to failure (0 RIR)',
    exercises: pick([
      // Push
      ['Pec Deck', 2, '5–7'],
      ['Incline Machine Chest Press', 2, '5–7'],
      ['Machine Shoulder Press', 2, '5–7'],
      ['Machine Lateral Raise', 2, '5–7'],
      ['Triceps Pushdown', 2, '5–7'],
      // Quads
      ['Hack Squat', 2, '5–7'],
      ['Leg Extension', 2, '5–7'],
    ]),
  },
  {
    id: 'tpl-posterior',
    builtin: true,
    name: 'Posterior',
    emoji: '⬇️',
    accent: '#38bdf8',
    note: 'Pull + Hams, sets to failure (0 RIR)',
    exercises: pick([
      // Pull
      ['Lat Pulldown', 2, '5–7'],
      ['T-Bar Row', 2, '5–7'],
      ['Chest-Supported Row', 2, '5–7'],
      ['Sagittal Plane Row', 2, '5–7'],
      ['Reverse Pec Deck', 2, '5–7'],
      ['Preacher Curl', 2, '5–7'],
      ['Hammer Curl', 2, '5–7'],
      // Hams
      ['Stiff-leg Deadlift', 2, '5–7'],
      ['Lying Leg Curl', 2, '5–7'],
    ]),
  },
  {
    id: 'tpl-full',
    builtin: true,
    name: 'Full Body',
    emoji: '💥',
    accent: '#a855f7',
    note: 'Upper + Lower, 1 set to failure (0 RIR)',
    exercises: pick([
      // Upper část
      ['Pec Deck', 1, '5–7'],
      ['T-Bar Row', 1, '5–7'],
      ['Incline Machine Chest Press', 1, '5–7'],
      ['Lat Pulldown', 1, '5–7'],
      ['Sagittal Plane Row', 1, '5–7'],
      ['Machine Shoulder Press', 1, '5–7'],
      ['Machine Lateral Raise', 1, '5–7'],
      ['Preacher Curl', 1, '5–7'],
      ['Triceps Pushdown', 1, '5–7'],
      ['Hammer Curl', 1, '5–7'],
      // Lower část
      ['Leg Extension', 1, '5–7'],
      ['Hack Squat', 1, '5–7'],
      ['Lying Leg Curl', 1, '5–7'],
      ['Stiff-leg Deadlift', 1, '5–7'],
      ['Hip Adduction', 1, '5–7'],
      ['Calf Raise', 1, '5–7'],
      ['Cable Crunch', 1, '5–7'],
    ]),
  },
]
