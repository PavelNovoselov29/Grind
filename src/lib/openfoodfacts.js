// =============================================================
//  JÍDLO online (Open Food Facts) — přes NÁŠ server (/food/*).
//  Proxy na serveru řeší CORS i flakiness OFF a funguje i z desktopu
//  (file://). Vrací tvar { name, kcal, protein, carbs, fat } / 100 g.
// =============================================================
import { api, API_MODE } from './api'

// Fulltextové hledání potravin online. Vrací pole (může být prázdné).
export async function searchFoods(query, { signal } = {}) {
  const q = query.trim()
  if (q.length < 2 || !API_MODE) return [] // bez serveru (LOCAL_MODE) online nejede
  const { data } = await api(`/food/search?q=${encodeURIComponent(q)}`, { signal })
  return Array.isArray(data) ? data : []
}

// Vyhledá produkt podle čárového kódu (EAN/UPC). Vrací potravinu nebo null.
export async function lookupBarcode(barcode) {
  const code = String(barcode).replace(/\D/g, '')
  if (!code || !API_MODE) return null
  const { data } = await api(`/food/barcode/${code}`)
  return data || null
}
