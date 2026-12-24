// =============================================================
//  PROGRESE — co dnes u cviku zvednout a co se počítá jako zlepšení.
//
//  Pravidla majitele (prosinec 2026):
//   - cvik má rozsah opakování (třeba 4–8) a horní hranice padla →
//     přidej váhu a začni zase od spodní hranice,
//   - přidaná váha je VŽDYCKY progress, i když ubylo opakování nebo objem,
//   - regress je jen to, když opakování ubylo a váha se nepřidala.
// =============================================================

import { fromUnit, getUnit, toUnit } from './units.js'

// O krok těžší váha v jednotce, ve které uživatel nakládá: 2.5 kg / 5 lb,
// u lehkých cviků 1 kg / 2.5 lb. Vrací kila.
function nextWeight(kg) {
  const step = getUnit() === 'lb' ? (kg < 20 ? 2.5 : 5) : kg < 20 ? 1 : 2.5
  return fromUnit(Math.round((toUnit(kg) + step) * 2) / 2)
}

// "4-8", "6–10", "8", "8+" → { lo, hi }. Cokoli jiného ("AMRAP", "5x5") → null.
export function parseRepRange(text) {
  const m = /^\s*(\d{1,3})(?:\s*(?:[-–—]|to)\s*(\d{1,3}))?\s*(?:reps?)?\s*\+?\s*$/i.exec(String(text ?? ''))
  if (!m) return null
  const a = Number(m[1])
  const b = m[2] ? Number(m[2]) : a
  if (a <= 0 || b <= 0) return null
  return { lo: Math.min(a, b), hi: Math.max(a, b) }
}

// Série, podle které se výkon porovnává: nejtěžší pracovní, při stejné váze
// ta s víc opakováními. (Odhad 1RM by u 65 × 3 vybral slabší 60 × 8
// a přidaná váha by se ztratila.)
export function heaviestSet(sets) {
  let best = null
  for (const s of sets || []) {
    const weight = Number(s.weight) || 0
    const reps = Number(s.reps) || 0
    if (s.is_warmup || reps <= 0) continue
    if (!best || weight > best.weight || (weight === best.weight && reps > best.reps)) {
      best = { weight, reps, rir: s.rir }
    }
  }
  return best
}

// 'up' | 'same' | 'down' | 'new' — viz pravidla nahoře.
export function compareSets(now, prev) {
  if (!prev) return 'new'
  if (now.weight > prev.weight) return 'up'
  if (now.reps < prev.reps) return 'down'
  return now.weight === prev.weight && now.reps > prev.reps ? 'up' : 'same'
}

// prev = { sets: [{ weight, reps, rir }] } z getLastPerformance (nebo dnešní
// hotové série), repRange = text z rutiny ("4–8").
// Vrací { weight, reps, reason, addWeight } nebo null (není z čeho vyjít).
export function suggestProgression(prev, repRange) {
  const best = heaviestSet(prev?.sets)
  if (!best) return null
  const { weight: w, reps } = best
  const range = parseRepRange(repRange)
  const rir = best.rir == null || best.rir === '' ? null : Number(best.rir)
  const heavier = nextWeight(w)

  if (range) {
    if (reps >= range.hi) {
      return { weight: heavier, reps: range.lo, reason: `you hit ${reps} reps`, addWeight: true }
    }
    return { weight: w, reps: reps + 1, reason: `add weight at ${range.hi} reps`, addWeight: false }
  }

  // Bez rozsahu: přidat, když zbývala síla nebo už bylo opakování dost.
  if ((rir != null && rir >= 2) || reps >= 12) {
    const reason = rir != null && rir >= 2 ? `${rir} left in reserve last time` : `${reps} reps is plenty`
    return { weight: heavier, reps, reason, addWeight: true }
  }
  return { weight: w, reps: reps + 1, reason: 'add a rep, then load', addWeight: false }
}
