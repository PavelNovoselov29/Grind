// =============================================================
//  VLASTNÍ SPLITY — barvy, ikony, předlohy a „který den je na řadě".
//
//  Upper / Lower v routines.js je Pavlův plán a vidí ho jen majitel
//  (lib/owner.js). Ostatní si skládají vlastní split; aby nezačínali
//  s prázdnou obrazovkou, nabízíme pár běžných předloh. Předlohy staví
//  na strojích a kladkách — tak cvičí většina lidí v posilovně a stroj
//  se dá bezpečně dotáhnout do selhání i bez jističe.
// =============================================================
import { EXERCISES } from './exercises'

// Barva dne je uživatelská volba, ne téma appky — proto hexy tady v lib,
// stejně jako `accent` u vestavěných šablon. Do CSS jdou přes routineTint().
export const SPLIT_COLORS = [
  '#3b82f6', // modrá
  '#ef4444', // červená
  '#22c55e', // zelená
  '#f59e0b', // jantarová
  '#a855f7', // fialová
  '#ec4899', // růžová
  '#06b6d4', // tyrkys
  '#94a3b8', // ocel
]

// Klíče glyfů z components/glyphs.jsx, které se hodí jako ikona splitu.
export const SPLIT_ICONS = ['barbell', 'arm', 'leg', 'flame', 'star', 'crown', 'target', 'trophy']

let seq = 0
export const newDayId = () => `d${Date.now().toString(36)}${(seq++).toString(36)}`

// Předloha dne: [název cviku, série, opakování]. Překlep v názvu se tiše
// přeskočí, stejně jako v routines.js.
function day(name, items) {
  return {
    id: newDayId(),
    name,
    exercises: items
      .map(([n, sets = 3, reps = '8–12']) => {
        const e = EXERCISES.find((x) => x.name === n)
        return e && { exercise_id: e.id, name: e.name, muscle_group: e.muscle_group, sets, reps }
      })
      .filter(Boolean),
  }
}

// Funkce, ne konstanty: každé použití předlohy potřebuje vlastní id dní,
// jinak by dva splity ze stejné předlohy sdílely klíče v Reactu.
export const SPLIT_PRESETS = [
  {
    key: 'ppl',
    label: 'Push / Pull / Legs',
    hint: '3 days, the classic',
    build: () => [
      day('Push', [
        ['Machine Chest Press'],
        ['Incline Machine Chest Press'],
        ['Pec Deck'],
        ['Machine Shoulder Press'],
        ['Cable Lateral Raise'],
        ['Triceps Pushdown'],
      ]),
      day('Pull', [
        ['Lat Pulldown'],
        ['Seated Machine Row'],
        ['Close-Grip Lat Pulldown'],
        ['Reverse Pec Deck'],
        ['Machine Biceps Curl'],
        ['Rope Hammer Curl'],
      ]),
      day('Legs', [
        ['Leg Press'],
        ['Leg Extension'],
        ['Seated Leg Curl'],
        ['Hip Adduction'],
        ['Calf Raise'],
        ['Ab Crunch Machine'],
      ]),
    ],
  },
  // Upper / Lower tu záměrně není — to je Pavlův split (routines.js),
  // ostatní si ho mají poskládat sami, ne dostat hotový.
  {
    key: 'full',
    label: 'Full Body',
    hint: '1 day, repeat it',
    build: () => [
      day('Full Body', [
        ['Leg Press'],
        ['Machine Chest Press'],
        ['Lat Pulldown'],
        ['Seated Leg Curl'],
        ['Machine Shoulder Press'],
        ['Seated Machine Row'],
        ['Ab Crunch Machine', 2, '10–15'],
      ]),
    ],
  },
  {
    key: 'bro',
    label: 'Bro Split',
    hint: '5 days, one muscle a day',
    build: () => [
      day('Chest', [['Machine Chest Press'], ['Incline Machine Chest Press'], ['Pec Deck'], ['Cable Crossover']]),
      day('Back', [['Lat Pulldown'], ['Seated Machine Row'], ['Single-Arm Cable Row'], ['Machine Pullover']]),
      day('Legs', [['Leg Press'], ['Leg Extension'], ['Lying Leg Curl'], ['Calf Raise']]),
      day('Shoulders', [['Machine Shoulder Press'], ['Machine Lateral Raise'], ['Reverse Pec Deck'], ['Cable Front Raise']]),
      day('Arms', [['Machine Biceps Curl'], ['Machine Preacher Curl'], ['Triceps Pushdown'], ['Machine Triceps Extension']]),
    ],
  },
  {
    key: 'blank',
    label: 'Start from scratch',
    hint: 'empty days, your exercises',
    build: () => [{ id: newDayId(), name: 'Day 1', exercises: [] }],
  },
]

// Den splitu jako rutina pro ActiveWorkout (state.routine). Den vestavěného
// Upper/Lower už rutinou je (nese builtin + id → trénink umí uložit rozložení);
// den vlastního splitu dostane splitId + dayId, ať jde změna uložit zpátky.
export function dayRoutine(split, day) {
  if (day.builtinRoutine) {
    const r = { ...day }
    delete r.builtinRoutine
    return r
  }
  return {
    ...day,
    id: `${split.id}-${day.id}`,
    splitId: split.id,
    dayId: day.id,
    accent: split.accent,
    splitName: split.name,
    emoji: split.icon,
  }
}

// Jeden trénink, který má úvodní obrazovka nabídnout jako „Next up":
// den aktivního splitu, který je na řadě. Vrací rutinu ve tvaru, který
// bere ActiveWorkout (state.routine), nebo null, když není co nabídnout.
export function pickNextRoutine({ split, workouts = [] }) {
  if (!split) return null
  const days = (split.days || []).filter((d) => d.exercises?.length)
  if (!days.length) return null
  const nextId = nextSplitDay({ ...split, days }, workouts)
  const day = days.find((d) => d.id === nextId) || days[0]
  return dayRoutine(split, day)
}

// Který den splitu je na řadě: ten po naposledy odcvičeném (dokola).
// Trénink nese jen název, takže se páruje podle názvu dne. Bez historie
// začínáme prvním dnem.
export function nextSplitDay(split, workouts) {
  const days = split.days || []
  if (!days.length) return null
  const last = workouts.find((w) => days.some((d) => d.name === w.name))
  if (!last) return days[0].id
  const i = days.findIndex((d) => d.name === last.name)
  return days[(i + 1) % days.length].id
}
