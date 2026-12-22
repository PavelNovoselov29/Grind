// Pomocník testů: načte SKUTEČNÝ src/lib/backend.js pod Node — žádné kopie,
// žádný mock modulu. Testuje se tak přesně ten kód, který poběží v telefonu.
//
// Backend je psaný pro Vite, takže mu pod Node chybí tři věci:
//   1) import.meta.env (rozhoduje o režimu lokální × API),
//   2) přípony u relativních importů (`./api` místo `./api.js`),
//   3) prohlížečové globály localStorage, fetch a window.
// Všechny tři doplňujeme tady. Soubory projektu se přitom nemění; text
// modulů se upravuje jen v paměti při načítání.
import { registerHooks } from 'node:module'

const SRC_URL = new URL('../../src/', import.meta.url).href

// Falešný localStorage. Klíče musí být vlastní vyčíslitelné vlastnosti —
// clearCache() v api.js je hledá přes Object.keys(localStorage).
export function makeStorage(initial = {}) {
  const store = {}
  const method = (name, fn) => Object.defineProperty(store, name, { value: fn, enumerable: false })
  method('getItem', (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null))
  method('setItem', (k, v) => {
    store[k] = String(v)
  })
  method('removeItem', (k) => {
    delete store[k]
  })
  for (const [k, v] of Object.entries(initial)) store[k] = String(v)
  return store
}

// Otisk celého úložiště — seřazené dvojice [klíč, hodnota] jako text.
// Dva otisky se rovnají jen tehdy, když se úložiště shoduje bajt po bajtu.
export function snapshot(store) {
  return JSON.stringify(
    Object.keys(store)
      .sort()
      .map((k) => [k, store[k]])
  )
}

// Klíče, které se mezi dvěma otisky liší (přibyly, zmizely nebo se změnily).
export function changedKeys(before, after) {
  const a = new Map(JSON.parse(before))
  const b = new Map(JSON.parse(after))
  const out = []
  for (const k of new Set([...a.keys(), ...b.keys()])) if (a.get(k) !== b.get(k)) out.push(k)
  return out.sort()
}

let hooksInstalled = false

// env = to, co by appka viděla v import.meta.env:
//   {}                                  → lokální režim (localStorage)
//   { VITE_API_URL: 'http://api.test' } → API režim
// Režim se počítá jednou při importu, proto má každý režim vlastní testový
// soubor (node --test pouští každý soubor ve vlastním procesu).
export async function loadBackend({ env = {}, storage, fetch, window } = {}) {
  if (typeof registerHooks !== 'function') {
    throw new Error('Testy potřebují Node 22.15 nebo novější (node:module registerHooks).')
  }
  if (!hooksInstalled) {
    registerHooks({
      resolve(specifier, context, nextResolve) {
        const relative = specifier.startsWith('./') || specifier.startsWith('../')
        const fromApp = context.parentURL?.startsWith(SRC_URL)
        if (relative && fromApp && !/\.[a-z]+$/i.test(specifier)) {
          return nextResolve(specifier + '.js', context)
        }
        return nextResolve(specifier, context)
      },
      load(url, context, nextLoad) {
        const result = nextLoad(url, context)
        if (url.startsWith(SRC_URL) && result.source) {
          return {
            ...result,
            source: result.source.toString().replaceAll('import.meta.env', 'globalThis.__APP_ENV__'),
          }
        }
        return result
      },
    })
    hooksInstalled = true
  }
  globalThis.__APP_ENV__ = env
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
  globalThis.fetch = fetch
  if (window) globalThis.window = window
  return import(SRC_URL + 'lib/backend.js')
}
