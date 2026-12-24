// =============================================================
//  TÉMATA (barevné motivy appky)
//  Přepínání = nastavení atributu data-theme na <html>.
//  Volba se ukládá do localStorage, takže zůstane i po obnovení.
//  Barvy samotné jsou v src/index.css (CSS proměnné). Tady jsou
//  jen náhledové hodnoty pro přepínač a logika ukládání.
// =============================================================

export const THEMES = [
  { id: 'grind',    name: 'Grind neon',     bg: '#040913', card: '#0c1526', accent: '#22d6f5' },
  { id: 'black',    name: 'Black',          bg: '#080808', card: '#1a1a1a', accent: '#e8e8e8' },
  { id: 'lead',     name: 'Lead',           bg: '#111113', card: '#1c1c1e', accent: '#ffffff' },
  { id: 'midnight', name: 'Midnight blue',  bg: '#060a14', card: '#0d1526', accent: '#3b82f6' },
  { id: 'green',    name: 'Green neon',     bg: '#050a08', card: '#0d1a12', accent: '#22c55e' },
  { id: 'purple',   name: 'Purple',         bg: '#0a0710', card: '#16101f', accent: '#a855f7' },
  { id: 'orange',   name: 'Orange',         bg: '#0f0a06', card: '#1f1810', accent: '#f97316' },
  { id: 'cyan',     name: 'Cyan',           bg: '#050d10', card: '#0d1a1f', accent: '#22d3ee' },
  { id: 'neon',     name: 'Neon (cyber)',   bg: '#000000', card: '#0a0d0a', accent: '#00ff41' },
]

const STORAGE_KEY = 'gymrat-theme'
// Nový vzhled má být vidět i po aktualizaci: `black` se dřív ukládalo samo
// jako výchozí, takže ho jednou převedeme. Kdo si Black vybere znovu, tomu zůstane.
const LOOK_KEY = 'gymrat-look'

// Použij téma (a ulož volbu).
export function applyTheme(id) {
  document.documentElement.setAttribute('data-theme', id)
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* localStorage nedostupné — nevadí, jen se neuloží */
  }
}

// Načti uložené téma (výchozí: Grind neon).
export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!localStorage.getItem(LOOK_KEY)) {
      localStorage.setItem(LOOK_KEY, '2')
      if (!saved || saved === 'black') return 'grind'
    }
    return saved || 'grind'
  } catch {
    return 'grind'
  }
}

// Zavolat jednou při startu appky.
export function initTheme() {
  applyTheme(getSavedTheme())
}
