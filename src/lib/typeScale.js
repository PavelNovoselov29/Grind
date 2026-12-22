// =============================================================
//  Dynamic Type ve webview.
//  Appka je web v Capacitoru, takže velikost písma nastavenou v iOS
//  (Nastavení → Zobrazení → Velikost textu) sama nevidí. WebKit ji ale
//  prozradí přes systémové písmo `-apple-system-body`: prvek s tímhle
//  písmem má velikost, jakou si uživatel zvolil (17 px ve výchozím stavu).
//  Tu změříme a nastavíme jako kořenové písmo — všechny velikosti textu
//  jsou v rem, takže porostou s ním. Rozestupy jsou v px a nerostou.
//
//  Rozsah je omezený: největší „přístupnostní" velikosti (až 53 px) by
//  rozbily řádek série, kde vedle sebe musí zůstat váha i opakování.
// =============================================================
const MIN = 15
const MAX = 23
const DEFAULT = 17

function measure() {
  const probe = document.createElement('span')
  probe.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden;pointer-events:none'
  probe.textContent = 'x'
  document.body.appendChild(probe)
  const px = parseFloat(getComputedStyle(probe).fontSize)
  // Mimo WebKit se `font: -apple-system-body` nepozná a prvek zdědí kořen.
  const known = probe.style.font !== ''
  probe.remove()
  return known && px > 0 ? px : null
}

export function applyTypeScale() {
  try {
    if (!document.body) return
    // Měříme proti výchozímu kořeni, ne proti minule nastavené hodnotě.
    document.documentElement.style.fontSize = ''
    const px = measure()
    const size = px ? Math.min(MAX, Math.max(MIN, px)) : DEFAULT
    document.documentElement.style.fontSize = size + 'px'
  } catch {
    /* měření selhalo — zůstane 17 px z index.css */
  }
}

export function initTypeScale() {
  applyTypeScale()
  // Uživatel změnil velikost textu v Nastavení a vrátil se do appky.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') applyTypeScale()
  })
}
