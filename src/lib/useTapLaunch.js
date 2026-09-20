// =============================================================
//  useTapLaunch — „zmáčkni a teprve pak jdi".
//
//  Bez tohohle se obrazovka přepne v ten samý milisekundový okamžik,
//  kdy se prst dotkne karty — tap a přechod spolu nijak nesouvisí.
//  Tady tap nejdřív přehraje krátkou animaci (karta se stlačí, vyjede
//  vlna) a až pak zavolá navigaci, takže přechod vypadá jako důsledek
//  stisku.
//
//  Použití:
//    const { launching, launch } = useTapLaunch()
//    <button onClick={() => launch(onStart)} className={launching ? 'launching' : ''}>
// =============================================================
import { useCallback, useEffect, useRef, useState } from 'react'

export function useTapLaunch(delay = 300) {
  const [launching, setLaunching] = useState(false)
  const timer = useRef(null)

  // Odklizení: kdyby komponenta zmizela dřív, než časovač dojde.
  useEffect(() => () => clearTimeout(timer.current), [])

  const launch = useCallback(
    (go) => {
      // Druhý tap během animace ignorujeme — jinak by dvojklik spustil
      // trénink dvakrát a v historii zůstal duchový záznam.
      if (timer.current) return

      // Kdo si vypnul animace, ten chce jít rovnou.
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        go()
        return
      }

      setLaunching(true)
      timer.current = setTimeout(() => {
        timer.current = null
        go()
      }, delay)
    },
    [delay],
  )

  return { launching, launch }
}
