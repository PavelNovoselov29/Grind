// =============================================================
//  JEDNOTKY — kila, nebo libry.
//
//  Data (telefon, server, draft, export) jsou VŽDY v kilech. Libry jsou jen
//  převod při zobrazení a při psaní, takže přepnutí nikdy nesáhne na historii.
//  Čte se při každém vykreslení, konstanty s jednotkou v textu nedělat.
// =============================================================
const KEY = 'grind_unit'
export const KG_PER_LB = 0.45359237

export function getUnit() {
  try {
    return localStorage.getItem(KEY) === 'lb' ? 'lb' : 'kg'
  } catch {
    return 'kg'
  }
}
export function setUnit(unit) {
  try {
    localStorage.setItem(KEY, unit === 'lb' ? 'lb' : 'kg')
  } catch {
    /* bez úložiště zůstanou kila */
  }
}

const isLb = () => getUnit() === 'lb'

/** Kila → číslo v jednotce uživatele (libry na desetinu, kila na setiny). */
export function toUnit(kg) {
  const n = Number(kg) || 0
  return isLb() ? Math.round((n / KG_PER_LB) * 10) / 10 : Math.round(n * 100) / 100
}
/** Číslo v jednotce uživatele → kila (na setiny, stejně je ukládá server). */
export function fromUnit(value) {
  const n = Number(value) || 0
  return isLb() ? Math.round(n * KG_PER_LB * 100) / 100 : n
}

export const fmtWeight = (kg) => String(toUnit(kg)) // „62.5"
export const withUnit = (kg) => `${fmtWeight(kg)} ${getUnit()}` // „62.5 kg"
export const fmtVolume = (kg) => `${Math.round(toUnit(kg)).toLocaleString('en')} ${getUnit()}`

/** Text z políčka váhy → text v kilech pro sérii. V kilech beze změny („62." při psaní). */
export function textToKg(text) {
  if (!isLb()) return text
  return Number.isFinite(parseFloat(text)) ? String(fromUnit(parseFloat(text))) : ''
}
/** Kila ze série → text do políčka. */
export const kgToText = (kg) => (!isLb() ? String(kg ?? '') : String(kg ?? '').trim() === '' ? '' : fmtWeight(kg))
