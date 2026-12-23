import { useEffect, useRef } from 'react'

// Fokus do právě otevřeného listu a po zavření zpět na prvek, který ho
// otevřel. Bez toho zůstal fokus pod listem: VoiceOver četl obsah stránky
// za ním a klávesnice na tabletu ovládala zakrytá tlačítka.
// Použití: const ref = useSheetFocus(); <div ref={ref} tabIndex={-1} role="dialog">
export function useSheetFocus() {
  const ref = useRef(null)
  useEffect(() => {
    const before = document.activeElement
    ref.current?.focus({ preventScroll: true })
    return () => {
      if (before && typeof before.focus === 'function' && document.contains(before)) {
        before.focus({ preventScroll: true })
      }
    }
  }, [])
  return ref
}

// „Zpět", které nikdy nevyvede z appky: obrazovka otevřená napřímo (po
// znovunačtení webview) nemá kam couvnout a tlačítko by neudělalo nic.
export function goBackOr(navigate, fallback = '/') {
  if (window.history.state?.idx > 0) navigate(-1)
  else navigate(fallback, { replace: true })
}
