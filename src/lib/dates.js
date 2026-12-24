// Datum v celé appce ve stejném tvaru: „21 Dec", u jiného roku i s rokem.
// Dřív měla každá obrazovka svůj formát (12/21/2026, 21.12., December 21…).
export function fmtDay(iso) {
  const d = new Date(iso)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

// „Mon 21 Dec · 18:12"
export function fmtDayTime(iso) {
  const d = new Date(iso)
  const day = d.toLocaleDateString('en-GB', { weekday: 'short' })
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${day} ${fmtDay(iso)} · ${time}`
}