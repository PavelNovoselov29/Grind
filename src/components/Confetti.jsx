// Konfety — pár padajících kousků při odhalení nového TIERU (RankUpOverlay),
// nikde jinde. Krátké (do ~1,6 s), pak se samy odmontují, ať na stránce
// nezůstává vrstva přes celý displej. S omezeným pohybem se nekreslí vůbec.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// Barvy z tokenů tématu — sedí na tmavém i světlém pozadí.
const DEFAULT = [
  'rgb(var(--color-gold))',
  'rgb(var(--color-accent))',
  'rgb(var(--color-success))',
  'rgb(var(--color-ink))',
]

const MAX_DELAY = 0.25
const MAX_DUR = 1.3

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function Confetti({ count = 28, colors = DEFAULT }) {
  const [on, setOn] = useState(() => !reducedMotion())
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * MAX_DELAY,
      dur: 0.9 + Math.random() * (MAX_DUR - 0.9),
      color: colors[i % colors.length],
    }))
  )

  useEffect(() => {
    const t = setTimeout(() => setOn(false), (MAX_DELAY + MAX_DUR) * 1000 + 100)
    return () => clearTimeout(t)
  }, [])

  if (!on) return null
  // Portál: vrstva je fixed a nesmí skončit pod rodičem s transformem.
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            background: p.color,
            // Než kousku naběhne zpoždění, nesmí viset u horního okraje.
            opacity: 0,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
          }}
        />
      ))}
    </div>,
    document.body
  )
}
