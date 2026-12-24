// =============================================================
//  STREAK — kolik TÝDNŮ v řadě se cvičilo. Jediné místo, kde se počítá.
//
//  Dřív měla úvodní obrazovka 9 dní a historie se stejnými daty 0: každá
//  brala streak jinak a dny volna ho v historii shazovaly. Týden (po–ne)
//  s aspoň jedním tréninkem se počítá; rozjetý týden bez tréninku streak
//  ještě neshodí. Uložený profil a XP se tím nemění.
// =============================================================
const DAY = 86400000

// Pořadí týdne podle MÍSTNÍHO data. Přes UTC, ať den změny času (23/25 h)
// nic neposune; 1. 1. 1970 byl čtvrtek, proto +3 = týden od pondělí.
function weekIndex(date) {
  const d = new Date(date)
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY + 3) / 7)
}

// workouts = [{ finished_at }] v libovolném pořadí.
// Vrací { current, longest, thisWeek } — týdny, týdny, tréninky tento týden.
export function weekStreak(workouts = [], now = new Date()) {
  const thisIdx = weekIndex(now)
  const all = workouts.filter((w) => w?.finished_at).map((w) => weekIndex(w.finished_at))
  const weeks = new Set(all)

  let current = 0
  for (let i = weeks.has(thisIdx) ? thisIdx : thisIdx - 1; weeks.has(i); i--) current++

  let longest = 0
  let run = 0
  let prev = null
  for (const i of [...weeks].sort((a, b) => a - b)) {
    run = prev !== null && i === prev + 1 ? run + 1 : 1
    if (run > longest) longest = run
    prev = i
  }
  return { current, longest, thisWeek: all.filter((i) => i === thisIdx).length }
}
