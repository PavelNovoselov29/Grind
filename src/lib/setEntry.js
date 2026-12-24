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
