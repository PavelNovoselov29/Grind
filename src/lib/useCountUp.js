import { useEffect, useRef, useState } from 'react'

// Plynulé „narolování" čísla z 0 na cílovou hodnotu — dopaminový detail
// u statistik (streak, počet tréninků, XP, kalorie). Používá requestAnimationFrame
// a easeOutCubic. Respektuje prefers-reduced-motion (rovnou vrátí cíl).
export function useCountUp(target, duration = 900) {
  const to = Number(target) || 0
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [value, setValue] = useState(reduce ? to : 0)
  const rafRef = useRef(0)

  useEffect(() => {
    // Bez animace (redukovaný pohyb) vracíme cíl přímo, viz return níže.
    if (reduce || to === 0) return
    const start = performance.now()
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration)
      setValue(Math.round(to * easeOutCubic(p)))
      if (p < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [to, duration, reduce])

  return reduce ? to : value
}
