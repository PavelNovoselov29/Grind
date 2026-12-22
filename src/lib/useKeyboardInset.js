// Výška softwarové klávesnice v px (0 = schovaná).
//
// Ve webview na iPhonu klávesnice stránku nezmenší, jen ji překryje.
// Lišta přilepená dole (`position: fixed`) tak zůstane POD klávesnicí a
// hlavní tlačítko „Log set" není vidět, dokud se klávesnice nezavře.
// visualViewport říká, kolik místa klávesnice zabrala; lišta se o tolik
// zvedne.
import { useEffect, useState } from 'react'

export function useKeyboardInset() {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const hidden = window.innerHeight - vv.height - vv.offsetTop
      // Pár pixelů rozdílu dělá i lišta prohlížeče; klávesnice má stovky.
      setInset(hidden > 80 ? Math.round(hidden) : 0)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return inset
}
