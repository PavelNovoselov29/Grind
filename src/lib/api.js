// =============================================================
//  API klient — mluví s naším vlastním serverem nad PostgreSQL.
//  Aktivní, když je v .env nastavené VITE_API_URL. Token (JWT) se
//  drží v localStorage, ať přihlášení přežije refresh.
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

// Zavolá API a vrátí { data, error } — stejný tvar, jaký zbytek appky čeká.
export async function api(path, { method = 'GET', body, signal } = {}) {
  try {
    const token = getToken()
    const res = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    })
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) {
      // Neplatný / vypršelý token (nebo smazaný účet) → zahodíme ho, ať appka
      // spadne zpět na přihlášení místo mrtvé chyby.
      if (res.status === 401) setToken(null)
      return { data: null, error: { message: data?.error || `Chyba ${res.status}` } }
    }
    return { data, error: null }
  } catch (e) {
    return { data: null, error: { message: e.message || 'Server not responding.' } }
  }
}
