// =============================================================
//  PROGRESIVNÍ PŘETÍŽENÍ — návrh, co dnes u cviku zvednout.
//  Vychází z minulého výkonu (Previous). Jednoduché, čitelné pravidlo:
//   - když minule zbývala síla (RIR ≥ 2) nebo bylo hodně opakování →
//     přidej zátěž,
//   - jinak přidej jedno opakování (opakování rosteme dřív než zátěž).
// =============================================================
import { epley1RM } from './xp'

// Zaokrouhlí zátěž na půlkilo (běžný krok kotoučů 1.25 kg / pár = 2.5 kg).
function roundWeight(w) {
  return Math.round(w * 2) / 2
}

// prev = { sets: [{ weight, reps, rir }], date } z getLastPerformance.
// Vrací { weight, reps, reason } nebo null (když není z čeho vyjít).
export function suggestProgression(prev) {
  if (!prev || !prev.sets || prev.sets.length === 0) return null

  // Reprezentativní série = ta s nejvyšším odhadem 1RM (nejsilnější výkon).
  const best = prev.sets.reduce((a, b) =>
    epley1RM(b.weight, b.reps) > epley1RM(a.weight, a.reps) ? b : a
  )
  const w = Number(best.weight) || 0
  const reps = Number(best.reps) || 0
  if (reps <= 0) return null

  const rir = best.rir == null ? null : Number(best.rir)
  const inc = w < 20 ? 1 : 2.5 // menší krok u lehkých cviků (izolace, kladky)

  // Přidat zátěž: buď zbývala síla, nebo už bylo opakování dost.
  if ((rir != null && rir >= 2) || reps >= 12) {
    const reason =
      rir != null && rir >= 2
        ? `${rir} left in reserve last time`
        : `${reps} reps is plenty — add load`
    return { weight: roundWeight(w + inc), reps, reason }
  }

  // Otherwise add one rep at the same load.
  return { weight: w, reps: reps + 1, reason: 'add a rep, then load' }
}
