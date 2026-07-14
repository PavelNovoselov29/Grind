// =============================================================
//  XP SYSTÉM — výpočet zkušeností za dokončený trénink.
//  Čistá logika bez vazby na databázi → snadno testovatelná
//  a znovupoužitelná (i na mobilu).
// =============================================================

// Pravidla pro získávání XP (na jednom místě, ať se snadno ladí).
export const XP_RULES = {
  workoutBase: 50, // za každý dokončený trénink
  volumePerKg: 1 / 1000, // +1 XP za každých 1000 kg objemu
  streakPerDay: 10, // +10 XP za každý den série
  streakCap: 100, // strop bonusu za sérii
  prBonus: 25, // za každý nový osobní rekord (PR)
}

// Odhad 1RM (jednoopáčkové maximum) podle Epleyho vzorce: w × (1 + r/30).
// Férovější míra síly než holá váha nejtěžšího setu (bere v potaz i opáčka),
// proto se používá na detekci rekordů (PR) i na ranky síly.
export function epley1RM(weight, reps) {
  const w = Number(weight) || 0
  const r = Number(reps) || 0
  if (w <= 0 || r <= 0) return 0
  return w * (1 + r / 30)
}

// Spočítá objem (volume) tréninku = suma (váha × opáčka).
// Rozcvičkové série (is_warmup) se nepočítají.
// `exercises` = pole cviků, každý má pole `sets`.
// opts.bodyweight + opts.isBodyweightExercise → u cviků s vlastní vahou
// (klik, shyby, sklapovačky…) se k zátěži přičte tělesná váha, ať se objem
// nepočítá jako nula. `weight` u takového cviku = přídavná/odlehčovací zátěž.
export function calcVolume(exercises, { bodyweight = 0, isBodyweightExercise } = {}) {
  let volume = 0
  for (const ex of exercises) {
    const bwAdd =
      isBodyweightExercise && isBodyweightExercise(ex) ? Number(bodyweight) || 0 : 0
    for (const set of ex.sets || []) {
      if (set.is_warmup) continue
      const eff = (Number(set.weight) || 0) + bwAdd
      volume += eff * (Number(set.reps) || 0)
    }
  }
  return volume
}

// Spočítá XP za trénink. Vrací rozpis (kvůli zápisu do xp_events)
// i celkový součet.
//  - volume:  objem tréninku (z calcVolume)
//  - streak:  aktuální série dní (current_streak)
//  - prCount: kolik nových rekordů v tréninku padlo
export function calcWorkoutXp({ volume = 0, streak = 0, prCount = 0 }) {
  const base = XP_RULES.workoutBase
  const volumeXp = Math.floor(volume * XP_RULES.volumePerKg)
  const streakXp = Math.min(
    XP_RULES.streakCap,
    streak * XP_RULES.streakPerDay
  )
  const prXp = prCount * XP_RULES.prBonus

  // Rozpis jako jednotlivé "události" — přesně se zapíší do xp_events.
  const breakdown = [
    { reason: 'workout_completed', amount: base },
    { reason: 'volume', amount: volumeXp },
    { reason: 'streak', amount: streakXp },
    { reason: 'pr', amount: prXp },
  ].filter((e) => e.amount > 0)

  const total = breakdown.reduce((sum, e) => sum + e.amount, 0)

  return { total, breakdown }
}
