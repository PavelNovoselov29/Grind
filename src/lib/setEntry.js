// Pravidla zápisu série: co se odškrtne, to se uloží — a nic jiného bez ptaní.

export const hasReps = (s) => Number(s.reps) > 0

// Odškrtnutí série s prázdnými poli potvrdí šedá čísla, která v nich člověk
// vidí (váha z minula, přesný cíl opakování). Rozsah „8–12" číslo není —
// pak vrací null a opakování se musí napsat.
export function commitSet(s, prev) {
  const out = { ...s }
  if (String(s.weight).trim() === '' && prev && Number(prev.weight)) out.weight = String(prev.weight)
  if (!hasReps(s)) {
    const shown = s.target ? String(s.target).trim() : prev ? String(prev.reps) : ''
    if (!/^\d+$/.test(shown) || Number(shown) <= 0) return null
    out.reps = shown
  }
  out.done = true
  return out
}

// Co čeká na rozhodnutí při dokončení tréninku:
//   unticked — série s opakováními bez fajfky (uložit, nebo vynechat?)
//   blank    — odškrtnutá série bez opakování { name, set } (nemá co uložit)
export function openSets(exercises) {
  let unticked = 0
  let blank = null
  for (const ex of exercises) {
    ex.sets.forEach((s, j) => {
      if (!s.done && hasReps(s)) unticked++
      if (s.done && !hasReps(s) && !blank) blank = { name: ex.name, set: j + 1 }
    })
  }
  return { unticked, blank }
}

// Kolikátá pracovní série to je (od 0), rozcvičky se nepočítají. U jednoruční
// se počítá v rámci své strany. Podle toho se páruje i minulý výkon.
export function workIndex(sets, j) {
  let n = 0
  for (let k = 0; k < j; k++) if (!sets[k].is_warmup && sets[k].side === sets[j].side) n++
  return n
}

// Popisek série: „W" rozcvička, „2" pracovní, „2L" / „2R" jednoruční.
export function setLabel(sets, j) {
  const s = sets[j]
  return `${s.is_warmup ? 'W' : workIndex(sets, j) + 1}${s.side || ''}`
}

// Minulý výkon téže série. `prevSets` jsou jen pracovní série bez stran,
// u jednoručního cviku jdou v pořadí L, R, L, R.
export function prevFor(sets, j, prevSets) {
  if (sets[j].is_warmup) return undefined
  let n = 0
  for (let k = 0; k < j; k++) if (!sets[k].is_warmup) n++
  return prevSets[n]
}

// Skupina supersetu, do které cvik i patří: [první, poslední] index.
export function supersetRange(exercises, i) {
  let a = i
  let b = i
  while (a > 0 && exercises[a - 1].supersetWithNext) a--
  while (b < exercises.length - 1 && exercises[b].supersetWithNext) b++
  return [a, b]
}

// Série na řadě: { i, j } nebo null. V supersetu se střídají cviky po kolech
// (A1, B1, A2, B2), jinak jde cvik po cviku.
export function nextOpenSet(exercises) {
  const start = exercises.findIndex((ex) => ex.sets.some((s) => !s.done))
  if (start < 0) return null
  const [a, b] = supersetRange(exercises, start)
  let best = null
  for (let i = a; i <= b; i++) {
    const sets = exercises[i].sets
    const j = sets.findIndex((s) => !s.done)
    if (j < 0) continue
    // Kolo podle počtu hotových; pár L+R je jedno kolo.
    const round = exercises[i].unilateral ? Math.floor(j / 2) : j
    if (!best || round < best.round) best = { i, j, round }
  }
  return { i: best.i, j: best.j }
}

// Pauza po odškrtnutí? V supersetu až po posledním cviku kola.
export function restAfter(exercises, i, j) {
  const after = exercises.map((ex, x) =>
    x !== i ? ex : { ...ex, sets: ex.sets.map((s, k) => (k === j ? { ...s, done: true } : s)) }
  )
  const [a, b] = supersetRange(exercises, i)
  if (a === b) return true
  const round = (ex, k) => (ex.unilateral ? Math.floor(k / 2) : k)
  const mine = round(exercises[i], j)
  for (let x = a; x <= b; x++) if (x !== i && after[x].sets.some((s, k) => !s.done && round(after[x], k) === mine)) return false
  return true
}
