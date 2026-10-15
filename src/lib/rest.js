// Pauza mezi sériemi — stav je jen { endAt, total }.
//
// Počítá se z ČASU KONCE, ne odečítáním po vteřině: na iPhonu se při zamčeném
// displeji JavaScript uspí, a stopky, které si samy odečítaly, pak po návratu
// ukazovaly pauzu delší, než ve skutečnosti byla.

const KEY = 'grind.restSeconds'
const DEFAULT = 90

// Délka, kterou si uživatel naposledy nastavil (±15 s). Jen pohodlí jednoho
// zařízení, takže localStorage — a když nejde, platí výchozích 90 s.
export function restSeconds() {
  try {
    const n = Number(localStorage.getItem(KEY))
    return n >= 15 && n <= 600 ? n : DEFAULT
  } catch {
    return DEFAULT
  }
}

export function rememberRestSeconds(sec) {
  try {
    localStorage.setItem(KEY, String(sec))
  } catch {
    // soukromé okno apod. — prostě si to nezapamatujeme
  }
}

export function startRest() {
  const total = restSeconds()
  return { endAt: Date.now() + total * 1000, total }
}
