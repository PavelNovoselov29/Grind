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

// Běžící pauza přežije zavření appky. iOS webview při nedostatku paměti
// (nebo hovoru) zabije a po návratu načte znovu — trénink se obnovil
// z draftu, ale pauza zmizela a člověk nevěděl, kolik mu zbývá.
const RUN_KEY = 'grind.rest'

export function saveRest(rest) {
  try {
    if (rest) localStorage.setItem(RUN_KEY, JSON.stringify(rest))
    else localStorage.removeItem(RUN_KEY)
  } catch {
    // bez úložiště pauza jen nepřežije restart
  }
}

// Vrátí uloženou pauzu, jen pokud ještě běží.
export function loadRest(now = Date.now()) {
  try {
    const r = JSON.parse(localStorage.getItem(RUN_KEY) || 'null')
    if (r && Number(r.endAt) > now && Number(r.total) >= 15 && Number(r.total) <= 600) {
      return { endAt: Number(r.endAt), total: Number(r.total) }
    }
  } catch {
    // poškozený záznam — bereme, jako by pauza neběžela
  }
  return null
}
