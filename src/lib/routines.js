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
      // Pořadí i počty jsou Pavlův plán (říjen 2026): všechno jedna série
      // do selhání v rozsahu 4–8, jen triceps (jednoruční, po stranách) dvě. Ramena a malé
      // svaly první, dokud jsou čerstvé; předloktí až na konec, protože
      // unavený úchop by jinak shodil všechny tahy.
      ['Cable Lateral Raise', 1, '4–8'],
      ['Cable Y-Raise', 1, '4–8'],
      ['Dumbbell Supination', 1, '4–8'],
      ['Single-Arm Cuffed Triceps Pushdown', 2, '4–8'],
      ['Recline Curl', 1, '4–8'],
      ['Preacher Curl', 1, '4–8'],
      ['Lat Pulldown', 1, '4–8'],
      ['Sagittal Lat Pulldown', 1, '4–8'],
      ['Chest-Supported Row', 1, '4–8'],
      ['Kelso Shrug', 1, '4–8'],
      ['Dumbbell Pullover', 1, '4–8'],
      ['Machine Chest Press', 1, '4–8'],
      ['Incline Smith Machine Press', 1, '4–8'],
      ['Smith Machine Shoulder Press', 1, '4–8'],
      ['Wrist Curl', 1, '4–8'],
      ['Finger Flexion', 1, '4–8'],
      ['Reverse Curl', 1, '4–8'],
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
      // Druhý zákopový cvik na hamstringy (vsedě = protažené v kyčli)
      // a hyperextenze na spodní záda a hýždě.
      ['Seated Leg Curl', 1, '5–7'],
      ['45° Hyperextension', 1, '5–7'],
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

// Barva písma na ploše v barvě splitu: na světlých barvách (jantar, zelená,
// tyrkys, ocel) by bílé písmo mělo kontrast pod 3 : 1 — tam tmavé.
export function onAccentText(accent) {
  if (!accent || accent[0] !== '#' || accent.length !== 7) return 'rgb(var(--color-bg))'
  const lin = (i) => {
    const c = parseInt(accent.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5)
  // Kontrast s bílou vs. s téměř černou — vyhraje ta lepší.
  return (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.05) ? '#ffffff' : '#0b0b0f'
}
