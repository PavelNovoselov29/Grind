// =============================================================
//  TÉMATA (barevné motivy appky)
//  Přepínání = nastavení atributu data-theme na <html>.
//  Volba se ukládá do localStorage, takže zůstane i po obnovení.
//  Barvy samotné jsou v src/index.css (CSS proměnné). Tady jsou
//  jen náhledové hodnoty pro přepínač a logika ukládání.
// =============================================================

// `auto` není vlastní sada barev: řídí se vzhledem telefonu a přepíná mezi
// „Iron" (tmavé) a „Chalk" (světlé).
export const THEMES = [
  { id: 'auto',     name: 'Match phone',    bg: '#121315', card: '#f1efe9', accent: '#ff6030', light: null },
  { id: 'black',    name: 'Iron',           bg: '#121315', card: '#1c1e21', accent: '#ff6030' },
  { id: 'chalk',    name: 'Chalk',          bg: '#f1efe9', card: '#ffffff', accent: '#c4300c', light: true },
  { id: 'lead',     name: 'Lead',           bg: '#111113', card: '#1c1c1e', accent: '#ffffff' },
  { id: 'midnight', name: 'Midnight blue',  bg: '#060a14', card: '#0d1526', accent: '#6098fa' },
  { id: 'green',    name: 'Green neon',     bg: '#050a08', card: '#0d1a12', accent: '#22c55e' },
  { id: 'purple',   name: 'Purple',         bg: '#0a0710', card: '#16101f', accent: '#b26ef8' },
  { id: 'orange',   name: 'Orange',         bg: '#0f0a06', card: '#1f1810', accent: '#f97316' },
  { id: 'cyan',     name: 'Cyan',           bg: '#050d10', card: '#0d1a1f', accent: '#22d3ee' },
  { id: 'neon',     name: 'Neon (cyber)',   bg: '#000000', card: '#0a0d0a', accent: '#00ff41' },
]

const STORAGE_KEY = 'gymrat-theme'
// Posluchači změny (status bar v native.js): světlé téma chce tmavé hodiny.
export const THEME_EVENT = 'grind:theme'

function systemIsLight() {
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches
  } catch {
    return false
  }
}

// Sada barev, která se pro danou volbu skutečně použije.
export function resolveTheme(id) {
  if (id === 'auto') return systemIsLight() ? 'chalk' : 'black'
  return THEMES.some((t) => t.id === id) ? id : 'black'
}

export function isLightTheme(id = getSavedTheme()) {
  return resolveTheme(id) === 'chalk'
}

// Použij téma (a ulož volbu).
export function applyTheme(id) {
  const resolved = resolveTheme(id)
  document.documentElement.setAttribute('data-theme', resolved)
  // Barva lišty prohlížeče / PWA a plátna pod stránkou.
  const t = THEMES.find((x) => x.id === resolved)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta && t) meta.setAttribute('content', t.bg)
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* localStorage nedostupné — nevadí, jen se neuloží */
  }
  try {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { id, resolved, light: resolved === 'chalk' } }))
  } catch {
    /* starý prohlížeč bez CustomEvent — status bar zůstane, jak byl */
  }
}

// Načti uložené téma. Kdo si nikdy nevybral, řídí se vzhledem telefonu.
// Dřívější výchozí `black` zůstává tmavé (teď „Iron"), takže stávajícím
// uživatelům se téma samo nepřepne na světlé.
export function getSavedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) || 'auto'
  } catch {
    return 'auto'
  }
}

// Zavolat jednou při startu appky.
export function initTheme() {
  applyTheme(getSavedTheme())
  // Telefon přepnul den/noc za běhu appky → `auto` se má přepnout s ním.
  try {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      if (getSavedTheme() === 'auto') applyTheme('auto')
    })
  } catch {
    /* matchMedia bez addEventListener (starý WebKit) — přepne se při příštím startu */
  }
}
