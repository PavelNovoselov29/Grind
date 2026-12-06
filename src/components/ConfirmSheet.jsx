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
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up"
      onClick={dismiss}
      role="presentation"
    >
      <div
        className="card w-full max-w-md bg-card p-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <p className="break-words font-bold text-white">{title}</p>
        {note && <p className="mt-1 break-words text-sm text-gray-400">{note}</p>}

        <div className="mt-4 flex gap-2">
          <button
            onClick={onConfirm}
            className="flex-1 rounded-2xl py-3 font-bold transition active:scale-[0.97]"
            style={
              danger
                ? { background: 'rgb(var(--color-danger))', color: 'rgb(var(--color-bg))' }
                : { background: 'rgb(var(--color-accent))', color: 'rgb(var(--color-bg))' }
            }
          >
            {confirmLabel}
          </button>
          <button
            onClick={onCancel}
            className="flex-1 rounded-2xl border border-line py-3 font-semibold text-gray-200 transition active:scale-[0.97]"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
