// =============================================================
//  API klient — mluví s naším vlastním serverem nad PostgreSQL.
//  Aktivní, když je v .env nastavené VITE_API_URL. Token (JWT) se
//  drží v localStorage, ať přihlášení přežije refresh.
//
//  Backend běží na Renderu (free tier), který server USPÍ po ~15 min
//  nečinnosti — studený start pak trvá 30-50 s. Proto tenhle klient:
//   1) umí server předem probudit (warmUp) hned při startu appky,
//   2) požadavek trpělivě několikrát zopakuje (cold start / výpadek sítě),
//   3) hlásí stav „probouzím server", ať to UI nevypadá zamrzle.
// =============================================================
export const API_URL = import.meta.env.VITE_API_URL || ''
// API režim je zapnutý když:
//  - máme absolutní URL (dev: localhost:4000, nebo tunel), NEBO
//  - VITE_API_MODE='1' (produkce — server oddává i frontend, takže API je
//    na STEJNÉM originu a stačí relativní cesty; API_URL zůstane '').
export const API_MODE = !!API_URL || import.meta.env.VITE_API_MODE === '1'

const TOKEN_KEY = 'gymrat_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(t) {
  if (t) localStorage.setItem(TOKEN_KEY, t)
  else localStorage.removeItem(TOKEN_KEY)
}

// ---------- Stav „server se probouzí" ----------
// UI (Login/Register) na tohle poslouchá přes onWaking(), aby místo
// zdánlivého zamrznutí ukázalo hlášku. Cold start Renderu = klidně 30-50 s.
let waking = false
const wakeListeners = new Set()
export function onWaking(cb) {
  wakeListeners.add(cb)
  cb(waking) // rovnou pošli aktuální stav
  return () => wakeListeners.delete(cb)
}
function setWaking(v) {
  if (waking === v) return
  waking = v
  wakeListeners.forEach((cb) => cb(v))
}

// Jeden pokus o fetch s časovým limitem. Aborte se, když vyprší timeout
// NEBO když volající zruší požadavek přes vlastní signal (např. našeptávač
// jídel při dalším písmenu).
async function fetchOnce(path, opts, timeoutMs, externalSignal) {
  const ctrl = new AbortController()
  const onAbort = () => ctrl.abort()
  if (externalSignal) {
    if (externalSignal.aborted) ctrl.abort()
    else externalSignal.addEventListener('abort', onAbort, { once: true })
  }
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    return await fetch(API_URL + path, { ...opts, signal: ctrl.signal })
  } finally {
    clearTimeout(timer)
    if (externalSignal) externalSignal.removeEventListener('abort', onAbort)
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Probuzení serveru — pingne /health. Voláme při startu appky a při otevření
// přihlašovacích obrazovek, ať je server nažhavený dřív, než uživatel odešle
// formulář. Fire-and-forget: neblokuje UI a případnou chybu spolkne.
export async function warmUp() {
  if (!API_MODE) return
  setWaking(true)
  try {
    // Dlouhý timeout — necháme Renderu čas nastartovat (cold start).
    await fetchOnce('/health', { method: 'GET' }, 60000)
  } catch {
    /* server nejspíš spí; probudí se při dalším skutečném požadavku */
  } finally {
    setWaking(false)
  }
}

// Zavolá API a vrátí { data, error } — stejný tvar, jaký zbytek appky čeká.
// Při selhání spojení / timeoutu (typicky cold start Renderu) to trpělivě
// zopakuje, dokud se server neprobudí (dohromady ~90 s).
export async function api(path, { method = 'GET', body, signal } = {}) {
  const token = getToken()
  const headers = {
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
  const payload = body ? JSON.stringify(body) : undefined

  const MAX_ATTEMPTS = 4
  const ATTEMPT_TIMEOUT = 30000 // 30 s na pokus (cold start běží na pozadí Renderu)
  let networkError = null

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetchOnce(
        path,
        { method, headers, body: payload },
        ATTEMPT_TIMEOUT,
        signal
      )
      const text = await res.text()
      const data = text ? JSON.parse(text) : null
      setWaking(false)
      if (!res.ok) {
        // Neplatný / vypršelý token (nebo smazaný účet) → zahodíme ho, ať appka
        // spadne zpět na přihlášení místo mrtvé chyby.
        if (res.status === 401) setToken(null)
        return { data: null, error: { message: data?.error || `Chyba ${res.status}` } }
      }
      return { data, error: null }
    } catch (e) {
      networkError = e
      // Volající zrušil požadavek sám (ne náš timeout) → nezkoušet znovu.
      if (signal?.aborted) break
      // Nejspíš cold start Renderu nebo dočasný výpadek sítě → ukázat hlášku
      // a po krátké pauze to zkusit znovu.
      setWaking(true)
      if (attempt < MAX_ATTEMPTS - 1) await sleep(2000)
    }
  }

  setWaking(false)
  return {
    data: null,
    error: {
      message: signal?.aborted
        ? (networkError?.message || 'Požadavek zrušen.')
        : 'Server neodpovídá. Zkontroluj připojení a zkus to prosím znovu.',
    },
  }
}
