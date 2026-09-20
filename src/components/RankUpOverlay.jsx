// Celoobrazovková oslava postupu na nový rank.
// Sekvence: nabíjecí kruh → odhalení odznaku + konfety + CTA.
import { useEffect, useState } from 'react'
import { Gl } from './glyphs'
import RankBadge from './RankBadge'
import Confetti from './Confetti'

// closeLabel: po tréninku oslava nekončí odchodem, ale pokračuje souhrnem —
// tlačítko tedy nesmí slibovat návrat na rozcestník.
export default function RankUpOverlay({ rank, onClose, closeLabel = 'Back to overview' }) {
  const [phase, setPhase] = useState('charge') // 'charge' → 'reveal'
  const [copied, setCopied] = useState(false) // krátká zpětná vazba po kopírování

  useEffect(() => {
    if (navigator.vibrate) navigator.vibrate([20, 40, 80, 40, 120])
    const t = setTimeout(() => setPhase('reveal'), 800)
    return () => clearTimeout(t)
  }, [])

  function share() {
    const text = `Just hit ${rank.name} rank in Grind! 💪🔥`
    if (navigator.share) {
      navigator.share({ title: 'Grind', text }).catch(() => {})
    } else if (navigator.clipboard) {
      // Krátká zpětná vazba na tlačítku místo systémového alertu — ten by
      // v Capacitoru zablokoval celé webview.
      navigator.clipboard.writeText(text).then(
        () => {
          setCopied(true)
          setTimeout(() => setCopied(false), 2200)
        },
        () => {}
      )
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-6 text-center">
      {phase === 'charge' ? (
        // Nabíjecí kruh
        <div
          className="h-28 w-28 rounded-full border-2"
          style={{ borderColor: `${rank.color}33` }}
        >
          <div
            className="animate-spin-fast h-full w-full rounded-full border-t-2"
            style={{ borderTopColor: rank.color }}
          />
        </div>
      ) : (
        <>
          <Confetti colors={[rank.color, '#ffffff', '#fbbf24']} />

          <p className="animate-rise text-xs uppercase tracking-[0.3em] text-gray-400">
            New rank unlocked
          </p>

          <div className="my-8 animate-pop">
            <RankBadge rank={rank} size="lg" />
          </div>

          <div
            className="animate-rise w-full max-w-xs space-y-3"
            style={{ animationDelay: '0.2s' }}
          >
            <button onClick={share} className="btn-primary w-full text-lg">
              {copied ? (
                <>
                  <Gl name="check" size={18} /> Copied
                </>
              ) : (
                <>
                  <Gl name="share" size={18} /> Share it
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="tap w-full rounded-xl border border-line py-3 text-gray-300"
            >
              {closeLabel}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
