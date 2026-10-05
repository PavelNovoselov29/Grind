// =============================================================
//  RUTINY / ŠABLONY TRÉNINKU — Upper / Lower split (dva dny).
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

// Výchozí (vestavěné) šablony. Záměrně JEN Upper a Lower — appka staví
// na jednom jednoduchém splitu místo nabídky deseti plánů.
export const DEFAULT_ROUTINES = [
  {
    id: 'tpl-upper',
    builtin: true,
    name: 'Upper',
    emoji: 'arm', // klíč glyfu (viz components/glyphs.jsx)
    accent: '#3b82f6', // Upper = modrá
    note: 'Every set to failure (0 RIR)',
    exercises: pick([
      // Počty sérií nejsou obecné doporučení, ale odjezděný plán: jedna série do
      // selhání u většiny cviků, dvě tam, kde jedna nestačí (střední delty, biceps),
      // a čtyři u jednoruček — ty se dělí na strany, takže 4 série znamenají 2 na
      // každou ruku.
      ['Machine Lateral Raise (Elbow Support)', 2, '5–7'],
      ['Recline Curl', 2, '5–7'],
      ['Single-Arm Cuffed Triceps Pushdown', 4, '5–7'],
      ['Wide-Grip Lat Pulldown', 1, '5–7'],
      ['Single-Arm Machine Row', 1, '5–7'],
      ['Chest-Supported T-Bar Row', 1, '5–7'],
      ['Pec Deck (D-Handles)', 1, '5–7'],
      ['Incline Smith Machine Press', 1, '5–7'],
      ['Machine Shoulder Press', 1, '5–7'],
      ['Hammer Curl', 1, '5–7'],
    ]),
  },
  {
    id: 'tpl-lower',
    builtin: true,
    name: 'Lower',
    emoji: 'leg',
    accent: '#ef4444', // Lower = červená
    note: 'Every set to failure (0 RIR)',
    exercises: pick([
      // Lýtka a břicho snesou dvě série, zbytek dolní půlky jede jednu.
      ['Leg Extension', 1, '5–7'],
      ['Hack Squat', 1, '5–7'],
      ['Lying Leg Curl', 1, '5–7'],
      ['Stiff-leg Deadlift', 1, '5–7'],
      ['Hip Adduction', 1, '5–7'],
      ['Straight-Leg Calf Raise (Machine)', 2, '5–7'],
      ['Decline Crunch', 2, '5–7'],
    ]),
  },
]

// Barva dne s průhledností. Vestavěné šablony mají hex (#3b82f6), vlastní
// rutiny žádnou barvu nemají — tam se vrátíme k akcentu tématu. Skládat
// `${accent}55` napřímo nejde: u fallbacku `rgb(var(--color-accent))` by
// vzniklo neplatné CSS a barva by tiše zmizela.
export function routineTint(accent, alpha) {
  if (!accent || accent[0] !== '#' || accent.length !== 7) {
    return `rgb(var(--color-accent) / ${alpha})`
  }
  const r = parseInt(accent.slice(1, 3), 16)
  const g = parseInt(accent.slice(3, 5), 16)
  const b = parseInt(accent.slice(5, 7), 16)
  return `rgb(${r} ${g} ${b} / ${alpha})`
}
