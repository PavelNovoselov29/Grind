// =============================================================
//  Potvrzovací list — náhrada za confirm() prohlížeče.
//
//  Systémové okno v Capacitoru zablokuje celé webview (appka přestane
//  reagovat, dokud ho někdo neodklepne) a na telefonu navíc vypadá cize.
//  Tenhle list je normální kus UI: dá se stylovat, nic neblokuje a jde
//  zavřít klepnutím vedle.
//
//  Použití:
//    const [ask, setAsk] = useState(null)   // null = zavřeno
//    ...
//    {ask && (
//      <ConfirmSheet
//        title="Delete this entry?"
//        note="This cannot be undone."
//        confirmLabel="Delete"
//        onConfirm={() => { doIt(ask); setAsk(null) }}
//        onCancel={() => setAsk(null)}
//      />
//    )}
// =============================================================
import { useSheetFocus } from '../lib/useSheetFocus'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'

export default function ConfirmSheet({
  title,
  note,
  confirmLabel = 'Delete',
  cancelLabel = 'Keep',
  danger = true,
  onConfirm,
  onCancel,
  // Ťuknutí vedle / Escape. Výchozí = onCancel; jiné, když „Cancel" tlačítko
  // něco dělá (třeba „Just finish") a zavření listu má jen nechat být.
  onDismiss,
}) {
  const dismiss = onDismiss || onCancel
  // Escape zavírá — na desktopu i na klávesnici u tabletu.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') dismiss?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dismiss])

  // Portál do <body>: .route-view má will-change: opacity, což z ní dělá
  // samostatnou vrstvu — z-index uvnitř ní nepřebije spodní lištu, která je
  // vedle ní. Tlačítka listu pak na iPhonu ležela POD lištou a smazání účtu
  // nešlo potvrdit. Spodní padding počítá i se safe-area (domovská linka).
  const focusRef = useSheetFocus()
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 animate-fade-up"
      onClick={dismiss}
      role="presentation"
    >
      <div
        ref={focusRef}
        tabIndex={-1}
        className="sheet w-full max-w-md px-4 pt-6 outline-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <p className="break-words text-lg font-bold text-ink">{title}</p>
        {note && <p className="mt-2 break-words text-sm text-ink2">{note}</p>}

        {/* Pod sebou, ne vedle sebe: dlouhé popisky („Update & finish") se
            do poloviny šířky nevešly a dvě stejně velká tlačítka vedle sebe
            svádí k omylu. Bezpečná volba je dole, nejblíž palci. */}
        <div className="mt-6 flex flex-col gap-2">
          <button onClick={onConfirm} className={danger ? 'btn-danger w-full' : 'btn-primary w-full'}>
            {confirmLabel}
          </button>
          <button onClick={onCancel} className="btn-secondary w-full">
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
