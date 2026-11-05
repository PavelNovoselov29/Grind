// =============================================================
//  ODZNAKY ZA MILNÍKY (achievements)
//
//  Všechno se počítá z historie tréninků a profilu, které appka už má —
//  nic se neukládá, takže to funguje v API i v lokálním režimu bez změny
//  serveru a nemůže se to rozejít s historií (smazaný trénink odznak
//  sebere stejně jako rekord).
//
//  Každý odznak má tři stupně (bronz / stříbro / zlato) s prahy. Rozcvičky
//  se nikde nepočítají. Vzhled je schválně jiný než u ranků: všechny mají
//  stejnou minci a stupeň se pozná podle barvy prstence (jako Apple Fitness
//  Awards) — ranky jsou emblémy, odznaky jsou sbírka.
// =============================================================
import { epley1RM } from './xp'
import { EXERCISES } from './exercises'

// Barvy prstenců stupňů (kreslení odznaku, ne téma appky).
export const LEVEL_COLORS = ['', '#CD7F32', '#C9D2DC', '#F5B50A']
export const LEVEL_NAMES = ['Locked', 'Bronze', 'Silver', 'Gold']

const LEG_NAMES = new Set(EXERCISES.filter((e) => e.muscle_group === 'legs').map((e) => e.name))

export const ACHIEVEMENTS = [
  { id: 'iron-habit', name: 'Iron Habit', glyph: 'barbell', unit: 'workouts', tiers: [10, 50, 200], desc: 'Finish workouts.' },
  { id: 'unbroken', name: 'Unbroken', glyph: 'flame', unit: 'streak', tiers: [7, 30, 100], desc: 'Longest streak of workouts.' },
  { id: 'perfect-week', name: 'Perfect Week', glyph: 'target', unit: 'weeks', tiers: [4, 12, 52], desc: 'Weeks with 3 or more workouts.' },
  { id: 'heavy-session', name: 'Heavy Session', glyph: 'scale', unit: 'kg', tiers: [5000, 10000, 20000], desc: 'Volume in a single workout.' },
  { id: 'lifetime-load', name: 'Lifetime Load', glyph: 'chart', unit: 't', tiers: [100, 1000, 5000], desc: 'Total volume ever lifted.' },
  { id: 'record-breaker', name: 'Record Breaker', glyph: 'trophy', unit: 'PRs', tiers: [10, 50, 150], desc: 'Beat your best estimated 1RM.' },
  { id: 'plate-club', name: 'Plate Club', glyph: 'arm', unit: 'kg', tiers: [100, 140, 180], desc: 'Heaviest working set.' },
  { id: 'rep-machine', name: 'Rep Machine', glyph: 'gear', unit: 'reps', tiers: [150, 250, 400], desc: 'Reps in a single workout.' },
  { id: 'leg-day', name: 'Leg Day', glyph: 'leg', unit: 'workouts', tiers: [10, 50, 150], desc: 'Workouts that hit your legs.' },
  { id: 'explorer', name: 'Explorer', glyph: 'flask', unit: 'exercises', tiers: [10, 25, 50], desc: 'Different exercises tried.' },
  { id: 'early-bird', name: 'Early Bird', glyph: 'up', unit: 'workouts', tiers: [5, 25, 100], desc: 'Workouts started before 7:00.' },
  { id: 'night-owl', name: 'Night Owl', glyph: 'eye', unit: 'workouts', tiers: [5, 25, 100], desc: 'Workouts started after 21:00.' },
  { id: 'marathon', name: 'Marathon', glyph: 'link', unit: 'workouts', tiers: [1, 10, 50], desc: 'Workouts longer than 90 minutes.' },
  { id: 'payday', name: 'Payday', glyph: 'star', unit: 'XP', tiers: [150, 200, 250], desc: 'XP earned in a single workout.' },
  { id: 'comeback', name: 'Comeback', glyph: 'celebrate', unit: '', tiers: [1, 1, 1], desc: 'Back in the gym after 14+ days off.', single: true },
]

// Pondělí týdne jako klíč (lokální čas).
function weekKey(d) {
  const x = new Date(d)
  const monday = new Date(x.getFullYear(), x.getMonth(), x.getDate() - ((x.getDay() + 6) % 7))
  return monday.toDateString()
}

// Všechna čísla, ze kterých se odznaky počítají — jeden průchod historií.
export function computeStats(workouts = [], profile = {}) {
  const list = [...workouts]
    .filter((w) => w?.finished_at)
    .sort((a, b) => new Date(a.finished_at) - new Date(b.finished_at))

  const perWeek = new Map()
  const names = new Set()
  const best = new Map() // cvik → nejlepší e1RM dosud
  let prs = 0
  let maxSession = 0
  let lifetime = 0
  let heaviest = 0
  let maxReps = 0
  let legDays = 0
  let early = 0
  let night = 0
  let marathon = 0
  let maxXp = 0
  let comeback = 0

  list.forEach((w, i) => {
    const vol = Number(w.total_volume) || 0
    maxSession = Math.max(maxSession, vol)
    lifetime += vol
    maxXp = Math.max(maxXp, Number(w.xp_earned) || 0)
    perWeek.set(weekKey(w.finished_at), (perWeek.get(weekKey(w.finished_at)) || 0) + 1)

    const start = w.started_at ? new Date(w.started_at) : null
    if (start && Number.isFinite(start.getTime())) {
      if (start.getHours() < 7) early++
      if (start.getHours() >= 21) night++
      if (new Date(w.finished_at) - start >= 90 * 60000) marathon++
    }
    if (i > 0 && new Date(w.finished_at) - new Date(list[i - 1].finished_at) >= 14 * 86400000) comeback = 1

    let reps = 0
    let hitLegs = false
    for (const ex of w.exercises || []) {
      if (!ex?.name) continue
      names.add(ex.name)
      if (LEG_NAMES.has(ex.name)) hitLegs = true
      let top = 0
      for (const s of ex.sets || []) {
        if (s.is_warmup || !(Number(s.reps) > 0)) continue
        reps += Number(s.reps)
        heaviest = Math.max(heaviest, Number(s.weight) || 0)
        top = Math.max(top, epley1RM(s.weight, s.reps))
      }
      const prev = best.get(ex.name) || 0
      if (top > prev) {
        if (prev > 0) prs++ // překonaný rekord, ne první zápis cviku
        best.set(ex.name, top)
      }
    }
    maxReps = Math.max(maxReps, reps)
    if (hitLegs) legDays++
  })

  return {
    'iron-habit': list.length,
    unbroken: Math.max(Number(profile?.longest_streak) || 0, Number(profile?.current_streak) || 0),
    'perfect-week': [...perWeek.values()].filter((n) => n >= 3).length,
    'heavy-session': Math.round(maxSession),
    'lifetime-load': Math.floor(lifetime / 1000),
    'record-breaker': prs,
    'plate-club': heaviest,
    'rep-machine': maxReps,
    'leg-day': legDays,
    explorer: names.size,
    'early-bird': early,
    'night-owl': night,
    marathon,
    payday: maxXp,
    comeback,
  }
}

// Odznaky se stupněm a postupem k dalšímu stupni.
export function computeAchievements(workouts, profile) {
  const stats = computeStats(workouts, profile)
  return ACHIEVEMENTS.map((a) => {
    const value = stats[a.id] || 0
    const level = a.single ? (value >= 1 ? 3 : 0) : a.tiers.filter((t) => value >= t).length
    const next = level < 3 && !a.single ? a.tiers[level] : null
    const prevT = level > 0 && !a.single ? a.tiers[level - 1] : 0
    const progress = next ? Math.min(1, Math.max(0, (value - prevT) / (next - prevT))) : 1
    return { ...a, value, level, next, progress }
  })
}

// Co se tímhle tréninkem odemklo: porovnání stupňů před a po.
export function newlyUnlocked(before, after) {
  const old = new Map(before.map((a) => [a.id, a.level]))
  return after.filter((a) => a.level > (old.get(a.id) || 0))
}

// Krátký popis hodnoty (5 000 kg, 12 workouts …).
export function formatValue(a, v) {
  if (a.unit === 't') return `${v.toLocaleString('en')} t`
  if (a.unit === 'kg') return `${v.toLocaleString('en')} kg`
  return `${v.toLocaleString('en')}${a.unit ? ` ${a.unit}` : ''}`
}
