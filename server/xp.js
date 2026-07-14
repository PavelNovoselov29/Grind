// XP logika — přenesená 1:1 z frontendu (src/lib/xp.js), aby server
// počítal objem a XP přesně stejně jako lokální režim appky.

export const XP_RULES = {
  workoutBase: 50,
  volumePerKg: 1 / 1000,
  streakPerDay: 10,
  streakCap: 100,
  prBonus: 25,
}

export function epley1RM(weight, reps) {
  const w = Number(weight) || 0
  const r = Number(reps) || 0
  if (w <= 0 || r <= 0) return 0
  return w * (1 + r / 30)
}

// exercises = [{ sets:[{weight,reps,is_warmup}], bodyweight?:bool }]
// U cviků s vlastní vahou (bodyweight===true) se k zátěži přičte tělesná váha.
export function calcVolume(exercises, bodyweight = 0) {
  let volume = 0
  for (const ex of exercises) {
    const bwAdd = ex.bodyweight ? Number(bodyweight) || 0 : 0
    for (const set of ex.sets || []) {
      if (set.is_warmup) continue
      const eff = (Number(set.weight) || 0) + bwAdd
      volume += eff * (Number(set.reps) || 0)
    }
  }
  return volume
}

export function calcWorkoutXp({ volume = 0, streak = 0, prCount = 0 }) {
  const base = XP_RULES.workoutBase
  const volumeXp = Math.floor(volume * XP_RULES.volumePerKg)
  const streakXp = Math.min(XP_RULES.streakCap, streak * XP_RULES.streakPerDay)
  const prXp = prCount * XP_RULES.prBonus
  const breakdown = [
    { reason: 'workout_completed', amount: base },
    { reason: 'volume', amount: volumeXp },
    { reason: 'streak', amount: streakXp },
    { reason: 'pr', amount: prXp },
  ].filter((e) => e.amount > 0)
  const total = breakdown.reduce((sum, e) => sum + e.amount, 0)
  return { total, breakdown }
}

// Série dní — stejná pravidla jako backend.js (pauza do 7 dní sérii drží).
export function computeStreak(prevStreak, lastDate, today) {
  if (!lastDate) return 1
  const diff = Math.round((new Date(today) - new Date(lastDate)) / 86400000)
  if (diff <= 0) return Math.max(prevStreak, 1)
  if (diff <= 7) return prevStreak + 1
  return 1
}
