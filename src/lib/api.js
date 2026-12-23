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
  // Jiný (nebo žádný) token = jiný uživatel → cizí data z cache pryč.
  if (t !== getToken()) clearCache()
  if (t) localStorage.setItem(TOKEN_KEY, t)
  else localStorage.removeItem(TOKEN_KEY)
}

// ---------- Poslední známá data (offline záloha) ----------
// Když server nejede (Render spí, Neon vyčerpal limit, telefon bez signálu),
// appka dřív ukázala prázdné obrazovky — nebo uživatele rovnou odhlásila —
// a trénink se nedal ani začít. Každá úspěšná GET odpověď se proto odloží
// a při výpadku se vrátí ta poslední. Starší čísla jsou lepší než žádná.
const CACHE_PREFIX = 'gymrat_cache:'
// Velké odpovědi (dlouhá historie) neukládáme — localStorage má ~5 MB
// a plný storage by rozbil i uložení rozdělaného tréninku.
const CACHE_MAX_CHARS = 400000

export function cachedGet(path) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + path)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined
  }
}
function putCache(path, text) {
  if (!text || text.length > CACHE_MAX_CHARS) return
  try {
    localStorage.setItem(CACHE_PREFIX + path, text)
  } catch {
    /* plný storage — cache je bonus */
  }
}
// Ručně odložená odpověď — po přihlášení známe uživatele dřív, než se
// appka na /auth/me vůbec zeptá, a další start pak funguje i bez serveru.
export function rememberGet(path, data) {
  putCache(path, JSON.stringify(data))
}
export function clearCache() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    /* nic */
  }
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

  // GET s odloženou odpovědí nemusí čekat celý cold start: jeden kratší
  // pokus, a když nevyjde, ukáže se poslední známá verze. Bez zálohy se
  // čeká trpělivě jako dřív.
  const isGet = method === 'GET'
  const cached = isGet ? cachedGet(path) : undefined
  const fallback = () => {
    setWaking(false)
    return { data: cached, error: null, stale: true }
  }

  const MAX_ATTEMPTS = cached !== undefined ? 1 : 4
  const ATTEMPT_TIMEOUT = cached !== undefined ? 12000 : 30000 // cold start Renderu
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
      // Render při výpadku služby vrací HTML stránku, ne JSON.
      let data = null
      let garbled = false
      try {
        data = text ? JSON.parse(text) : null
      } catch {
        data = null
        garbled = true
      }
      setWaking(false)
      // 200 s něčím, co není JSON = přihlašovací stránka Wi-Fi v posilovně
      // nebo proxy, ne náš server. Dřív to prošlo jako „prázdná data":
      // historie tvrdila „No workouts yet" a HTML přepsalo dobrou kopii
      // v keši i uložené splity. Bereme to jako výpadek.
      if (res.ok && garbled) {
        if (cached !== undefined) return fallback()
        return {
          data: null,
          error: {
            offline: true,
            message: 'This network is blocking Grind. Sign in to the Wi-Fi or switch to mobile data, then try again.',
          },
        }
      }
      if (!res.ok) {
        // Neplatný / vypršelý token (nebo smazaný účet) → zahodíme ho, ať appka
        // spadne zpět na přihlášení místo mrtvé chyby.
        // Jen když jsme token měli — 401 na špatné heslo při přihlášení
        // nikoho odhlašovat nemá. Událost chytá backend.js a pošle appku
        // na přihlášení; jinak by UI zůstalo „přihlášené" bez tokenu a
        // každé uložení tréninku by končilo nesrozumitelnou chybou.
        if (res.status === 401) {
          setToken(null)
          if (token) window.dispatchEvent(new Event('grind:unauthorized'))
        }
        // 5xx = server žije, ale nemá databázi → stejné jako výpadek.
        if (res.status >= 500 && cached !== undefined) return fallback()
        return {
          data: null,
          error: {
            message: data?.error || `Chyba ${res.status}`,
            status: res.status,
            offline: res.status >= 500,
          },
        }
      }
      if (isGet) putCache(path, text)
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

  if (cached !== undefined && !signal?.aborted) return fallback()
  setWaking(false)
  return {
    data: null,
    error: {
      offline: !signal?.aborted,
      message: signal?.aborted
        ? (networkError?.message || 'The request was cancelled.')
        : 'The server is not responding. Check your connection and try again.',
    },
  }
}
