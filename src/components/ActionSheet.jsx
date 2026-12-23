// Sheet s nabídkou akcí (zdola). Sem patří věci, které se dělají zřídka —
// přesunout cvik, odebrat cvik — aby vedle často mačkaných tlačítek
// neležela malá ikona koše.
//
//   <ActionSheet title="Bench Press" onClose={…} actions={[
//     { label: 'Move up', onSelect: …, disabled: false },
//     { label: 'Remove exercise', danger: true, onSelect: … },
//   ]} />
import { useSheetFocus } from '../lib/useSheetFocus'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'

export default function ActionSheet({ title, actions, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Portál do <body> ze stejného důvodu jako ConfirmSheet: uvnitř
  // .route-view by sheet nepřebil spodní lištu.
  const focusRef = useSheetFocus()
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 animate-fade-up"
      onClick={onClose}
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
        <p className="mb-2 break-words text-lg font-bold text-ink">{title}</p>
        <div>
          {actions.filter(Boolean).map((a) => (
            <button
              key={a.label}
              type="button"
              disabled={a.disabled}
              onClick={() => {
                onClose?.()
                a.onSelect()
              }}
              className={`row font-semibold disabled:opacity-40 ${a.danger ? 'text-danger' : 'text-ink'}`}
            >
              <span className="flex-1">{a.label}</span>
              {a.hint && <span className="text-sm font-normal text-ink2">{a.hint}</span>}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="btn-secondary mt-4 w-full">
          Close
        </button>
      </div>
    </div>,
    document.body
  )
}
