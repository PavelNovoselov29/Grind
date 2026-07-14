// =============================================================
//  RANKY CVIKŮ podle SÍLY (strength ranks, styl LiftOff)
//  Rank u konkrétního cviku se počítá z poměru:
//      poměr = nejlepší zvednutá váha / tělesná váha
//  Lehčí člověk s velkým výkonem tak má vyšší rank — je to fér
//  porovnání. Příklad: vážíš 60 kg, benchneš 200 kg → poměr 3,33×
//  → nejvyšší rank (Mr. Olympia 👑).
//  Každý cvik má jinou obtížnost (na dřep zvedneš víc než na biceps),
//  proto má svůj "násobič" (factor).
// =============================================================
import { TIER_LIST } from './ranks'
import { EXERCISES } from './exercises'

// Minimální poměr (násobek tělesné váhy) pro každý tier. Pořadí i POČET
// odpovídá TIER_LIST (7 tierů): Bronze, Silver, Gold, Diamond, Gym Bro,
// Mass Monster, Mr. Olympia. Laťky platí pro REFERENČNÍ cvik (factor = 1).
// (Dřív tu byl 8. práh 3.3, který na 7 tierů „přetékal" a byl mrtvý —
//  Mr. Olympia se dával už od 3.0. Teď prahy sedí 1:1 s tiery.)
const BASE_THRESHOLDS = [0, 0.75, 1.0, 1.5, 2.0, 2.5, 3.0]

// Násobič obtížnosti podle cviku (větší = laťky výš, těžší na rank).
// Klíče odpovídají názvům v knihovně cviků (supabase/schema.sql).
const EXERCISE_FACTOR = {
  // nohy — nejtěžší váhy
  Squat: 1.4,
  'Front Squat': 1.15,
  'Smith Machine Squat': 1.5,
  'Hack Squat': 1.8,
  'Leg Press': 2.2,
  'Romanian Deadlift': 1.35,
  'Stiff-leg Deadlift': 1.3,
  'Bulgarian Split Squat': 0.9,
  'Walking Lunge': 0.9,
  'Goblet Squat': 0.9,
  'Leg Extension': 1.0,
  'Lying Leg Curl': 0.8,
  'Seated Leg Curl': 0.8,
  'Calf Raise': 2.0,
  'Seated Calf Raise': 1.6,
  'Hip Thrust': 2.0,
  'Hip Abduction': 1.2,
  'Hip Adduction': 1.2,
  // hrudník
  'Bench Press': 1.0, // referenční cvik
  'Incline Bench Press': 0.85,
  'Machine Chest Press': 1.1,
  'Incline Machine Chest Press': 0.95,
  'Pec Deck': 0.9,
  'Dumbbell Press': 0.8,
  'Incline Dumbbell Press': 0.7,
  'Dumbbell Fly': 0.55,
  'Cable Crossover': 0.6,
  'Low-to-High Cable Fly': 0.55,
  Dips: 1.1,
  // záda
  Deadlift: 1.6,
  'Barbell Row': 1.0,
  'T-Bar Row': 1.1,
  'Dumbbell Row': 0.85,
  'Chest-Supported Row': 1.0,
  'Seated Cable Row': 0.9,
  'Sagittal Plane Row': 0.9,
  'Lat Pulldown': 0.9,
  'Pull-up': 1.0,
  'Chin-up': 1.0,
  'Straight-arm Pulldown': 0.5,
  'Cable Pullover': 0.5,
  Shrugs: 1.5,
  // ramena
  'Overhead Press': 0.6,
  'Dumbbell Shoulder Press': 0.5,
  'Arnold Press': 0.5,
  'Machine Shoulder Press': 0.7,
  'Lateral Raise': 0.25,
  'Machine Lateral Raise': 0.3,
  'Cable Lateral Raise': 0.25,
  'Cable Y-Raise': 0.25,
  'Rear Delt Fly': 0.25,
  'Reverse Pec Deck': 0.35,
  'Face Pull': 0.4,
  // ruce
  'Barbell Curl': 0.5,
  'EZ-bar Curl': 0.5,
  'Dumbbell Curl': 0.45,
  'Incline Dumbbell Curl': 0.4,
  'Hammer Curl': 0.5,
  'Preacher Curl': 0.45,
  'Cable Curl': 0.5,
  'Triceps Pushdown': 0.5,
  'Rope Pushdown': 0.45,
  'Overhead Triceps Extension': 0.4,
  Skullcrusher: 0.5,
  'Close-grip Bench Press': 0.85,
  'Triceps Dips': 1.1,
  // břicho
  'Cable Crunch': 0.6,
  'Cable Woodchopper': 0.4,
}
const DEFAULT_FACTOR = 1.0

export function getExerciseFactor(name) {
  return EXERCISE_FACTOR[name] ?? DEFAULT_FACTOR
}

// Spočítá rank pro jeden cvik.
//  bestWeight   – nejtěžší zvednutá váha v daném cviku (kg)
//  bodyweight   – tělesná váha uživatele (kg)
//  exerciseName – název cviku (kvůli obtížnosti)
// Vrací: { rank, next, ratio, progress, ranked }
export function getExerciseRank(bestWeight, bodyweight, exerciseName) {
  const bw = Number(bodyweight)
  const w = Number(bestWeight)
  const factor = getExerciseFactor(exerciseName)

  // Bez tělesné váhy nebo bez výkonu rank neurčíme.
  if (!bw || bw <= 0 || !w || w <= 0) {
    return { rank: TIER_LIST[0], next: TIER_LIST[1], ratio: 0, progress: 0, ranked: false }
  }

  const ratio = w / bw
  const adjusted = ratio / factor // přepočet vůči referenčnímu cviku

  // Najdi nejvyšší tier, jehož laťku překonáš.
  let idx = 0
  for (let i = 0; i < BASE_THRESHOLDS.length; i++) {
    if (adjusted >= BASE_THRESHOLDS[i]) idx = i
  }
  // Prahů je víc než tierů — index nesmí přetéct za poslední tier (jinak undefined).
  idx = Math.min(idx, TIER_LIST.length - 1)
  const rank = TIER_LIST[idx]
  const next = TIER_LIST[idx + 1] || null

  // Postup do dalšího tieru (0–100 %).
  let progress = 100
  if (next) {
    const lo = BASE_THRESHOLDS[idx]
    const hi = BASE_THRESHOLDS[idx + 1]
    progress = Math.min(100, Math.max(0, Math.round(((adjusted - lo) / (hi - lo)) * 100)))
  }

  return { rank, next, ratio, progress, ranked: true }
}

// Barva pro „bez ranku" (partie, kterou jsi ještě netrénoval s váhou).
export const UNRANKED_COLOR = '#3a4048'

export const MUSCLE_GROUPS = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core']

// Rank pro každou svalovou partii = NEJVYŠŠÍ tier mezi jejími cviky
// (tvůj nejlepší výkon určuje úroveň partie — jako v LiftOff).
//  lifts      – mapa název cviku → nejlepší váha
//  bodyweight – tělesná váha (kg)
// Vrací: { chest: { ranked, tier, color, index }, back: {...}, ... }
export function getMuscleRanks(lifts, bodyweight) {
  const best = {} // group -> nejvyšší index tieru
  for (const ex of EXERCISES) {
    const w = Number(lifts?.[ex.name]) || 0
    if (w <= 0) continue
    const r = getExerciseRank(w, bodyweight, ex.name)
    if (!r.ranked) continue
    const idx = TIER_LIST.findIndex((t) => t.name === r.rank.name)
    if (idx < 0) continue
    if (best[ex.muscle_group] == null || idx > best[ex.muscle_group]) {
      best[ex.muscle_group] = idx
    }
  }
  const out = {}
  for (const g of MUSCLE_GROUPS) {
    const idx = best[g]
    out[g] =
      idx == null
        ? { ranked: false, tier: null, color: UNRANKED_COLOR, index: -1 }
        : { ranked: true, tier: TIER_LIST[idx], color: TIER_LIST[idx].color, index: idx }
  }
  return out
}
