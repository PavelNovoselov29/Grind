// Nabídka akcí zespodu (menu „…"). Stejné chování jako ConfirmSheet: portál
// do <body>, zavře ji ťuknutí vedle nebo Escape. actions = [{ label, Icon,
// onClick, danger, disabled }]; akce menu sama zavře.
import { useEffect } from 'react'
import { createPortal } from 'react-dom'

export default function ActionSheet({ title, actions, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="card max-h-[80vh] w-full max-w-md overflow-y-auto bg-card p-2"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <p className="truncate px-3 pb-1 pt-2 text-sm font-bold text-gray-400">{title}</p>
        {actions.filter(Boolean).map(({ label, Icon, onClick, danger, disabled, iconClass = '' }) => (
          <button
            key={label}
            type="button"
            disabled={disabled}
            onClick={() => {
              onClose()
              onClick()
            }}
            className={`tap flex min-h-[3rem] w-full items-center gap-3 rounded-xl px-3 text-left font-semibold disabled:opacity-30 ${
              danger ? 'text-danger' : 'text-white'
            }`}
          >
            <span className={`flex w-6 shrink-0 justify-center ${danger ? '' : 'text-accent'}`}>
              <Icon size={19} className={iconClass} />
            </span>
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={onClose}
          className="tap mt-1 min-h-[3rem] w-full rounded-xl border border-line font-semibold text-gray-300"
        >
          Close
        </button>
      </div>
    </div>,
    document.body
  )
}
