// Oslava nového TIERU (Silver → Gold …) — prémiová „achievement" choreografie
// místo konfet. Ukazuje se jen při změně tieru (6× za celou hru), posun
// o divizi (Gold III → II) má jen krátký řádek v souhrnu tréninku — jinak
// by ceremonie zevšedněla.
//
// Choreografie (ms): 0 naběhne starý odznak · 250 jeho XP pruh se dopní ·
// 900 starý zhasne · 1100 rozsvítí se světlo v barvě nového tieru ·
// 1250 odhalí se nový odznak · 1550 název · 1900 XP · 2300 tlačítka.
// Animuje se jen opacity a scale VNITŘNÍCH prvků; kořen je fixed a nemá
// žádný transform (jinak by se rozbily fixed potomky — viz CLAUDE.md).
// Ťuknutí kamkoli skočí rovnou na konec; s omezeným pohybem se ukáže hned
// konečný stav.
import { useEffect, useState } from 'react'
import RankBadge from './RankBadge'
import { Gl } from './glyphs'
import { haptic } from '../lib/native'
import { getRank } from '../lib/ranks'

const STEPS = [0, 250, 900, 1100, 1250, 1550, 1900, 2300]
const FINAL = STEPS.length - 1

const tint = (hex, a) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function RankUpOverlay({ rank, from, xp = 0, totalXp, onClose, closeLabel = 'Back to overview' }) {
  const [step, setStep] = useState(() => (reducedMotion() ? FINAL : 0))
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (step === FINAL) {
      haptic('heavy')
      return
    }
    haptic('medium')
    const timers = STEPS.slice(1).map((ms, i) =>
      setTimeout(() => {
        setStep(i + 1)
        if (i + 1 === 3) haptic('heavy')
      }, ms)
    )
    return () => timers.forEach(clearTimeout)
    // Choreografie se spouští jednou při otevření.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const after = totalXp != null ? getRank(totalXp) : null
  const before = totalXp != null ? getRank(Math.max(0, totalXp - xp)) : null
  const at = (n) => step >= n

  function share() {
    const text = `Just hit ${rank.name} rank in Grind. On to the next one.`
    if (navigator.share) {
      navigator.share({ title: 'Grind', text }).catch(() => {})
    } else if (navigator.clipboard) {
      // Zpětná vazba na tlačítku místo alertu — ten by v Capacitoru
      // zablokoval celé webview.
      navigator.clipboard.writeText(text).then(
        () => {
          setCopied(true)
          setTimeout(() => setCopied(false), 2200)
        },
        () => {}
      )
    }
  }

  const fade = (on, ms = 400) => ({
    opacity: on ? 1 : 0,
    transition: `opacity ${ms}ms ease-out, transform ${ms}ms cubic-bezier(.2,.9,.3,1.2), letter-spacing ${ms}ms ease-out`,
  })

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] text-center"
      style={{ animation: 'fadeIn 200ms ease-out both' }}
      onClick={() => step < FINAL && setStep(FINAL)}
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-gray-500" style={fade(true)}>
        {at(4) ? 'New tier unlocked' : 'Ranking up'}
      </p>

      {/* Místo odznaku: starý a nový přes sebe, světlo za nimi */}
      <div className="relative my-8 flex h-[190px] w-[190px] items-center justify-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[-40px] rounded-full blur-2xl"
          style={{
            background: `radial-gradient(circle, ${tint(rank.color, 0.55)}, transparent 68%)`,
            opacity: at(3) ? 0.9 : 0,
            transform: `scale(${at(3) ? 1 : 0.6})`,
            transition: 'opacity 500ms ease-out, transform 500ms ease-out',
          }}
        />
        {from && (
          <div
            className="absolute"
            style={{ opacity: at(2) ? 0 : 1, transform: `scale(${at(2) ? 0.9 : 1})`, transition: 'opacity 250ms ease-in, transform 250ms ease-in' }}
          >
            <RankBadge rank={from} size={120} showName={false} emblemOnly />
          </div>
        )}
        <div
          className="absolute"
          style={{
            opacity: at(4) ? 1 : 0,
            transform: `scale(${at(4) ? 1 : 0.82})`,
            transition: 'opacity 450ms ease-out, transform 600ms cubic-bezier(.2,.9,.3,1.2)',
          }}
        >
          <RankBadge rank={rank} size={150} showName={false} emblemOnly />
        </div>
      </div>

      {/* XP pruh starého ranku se dopní — pak ho nahradí název nového */}
      {!at(4) && before && (
        <div className="w-full max-w-[220px]">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: at(1) ? '100%' : `${before.progress}%`,
                background: from?.color,
                transition: 'width 650ms ease-out',
              }}
            />
          </div>
        </div>
      )}

      <h1
        className="text-4xl font-black uppercase"
        style={{
          ...fade(at(5)),
          color: rank.color,
          letterSpacing: at(5) ? '0.06em' : '0.4em',
        }}
      >
        {rank.name}
      </h1>

      {/* Řada starý → nový */}
      {from && (
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-gray-400" style={fade(at(5))}>
          <RankBadge rank={from} size={26} emblemOnly glow={false} />
          {from.name}
          <span className="text-gray-600">→</span>
          <RankBadge rank={rank} size={26} emblemOnly glow={false} />
          <span className="text-white">{rank.name}</span>
        </div>
      )}

      <p className="mt-4 text-sm text-gray-400" style={fade(at(6))}>
        <span className="font-bold text-gold tabular-nums">+{xp} XP</span> this session
        {after?.next && (
          <>
            {' · '}
            <span className="tabular-nums">{after.xpToNext.toLocaleString('en')}</span> XP to {after.next.name}
          </>
        )}
      </p>

      <div className="mt-8 w-full max-w-xs space-y-2" style={{ ...fade(at(7)), pointerEvents: at(7) ? 'auto' : 'none' }}>
        <button onClick={onClose} className="btn-primary w-full text-lg">
          {closeLabel}
        </button>
        <button onClick={share} className="tap w-full py-2.5 text-sm font-semibold text-gray-400">
          {copied ? (
            <>
              <Gl name="check" size={15} /> Copied
            </>
          ) : (
            <>
              <Gl name="share" size={15} /> Share
            </>
          )}
        </button>
      </div>
    </div>
  )
}
