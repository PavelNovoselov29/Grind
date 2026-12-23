// Oslava nového TIERU (Silver → Gold …). Ukazuje se jen při změně tieru
// (6× za celou hru), posun o divizi (Gold III → II) má jen krátký řádek
// v souhrnu tréninku — jinak by ceremonie zevšedněla.
//
// Choreografie (ms): 0 starý odznak a jeho XP pruh · 200 pruh se dopní ·
// 650 starý zhasne a odhalí se nový (+ konfety) · 950 název · 1200 XP.
// Každý prvek se hýbe nejdéle 300 ms; celé to trvá sekundu a půl, protože
// člověk chce vidět souhrn tréninku, ne čekat na animaci. Tlačítka jsou
// k dispozici od začátku — animace nikdy neblokuje vstup.
//
// Animuje se jen opacity a scale VNITŘNÍCH prvků; kořen je fixed a nemá
// žádný transform (jinak by se rozbily fixed potomky — viz CLAUDE.md).
// Ťuknutí kamkoli skočí rovnou na konec; s omezeným pohybem se ukáže hned
// konečný stav.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import RankBadge from './RankBadge'
import Confetti from './Confetti'
import { ChevronRight } from './icons'
import { haptic } from '../lib/native'
import { getRank } from '../lib/ranks'

const STEPS = [0, 200, 650, 950, 1200]
const FINAL = STEPS.length - 1

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function RankUpOverlay({ rank, from, xp = 0, totalXp, onClose, closeLabel = 'Back to overview' }) {
  const [step, setStep] = useState(() => (reducedMotion() ? FINAL : 0))
  const [copied, setCopied] = useState(false)
  // Na nízkém displeji (iPhone SE, 667 pt) je odznak menší, ať se pod něj
  // vejde název i XP bez rolování. Stačí změřit jednou při otevření.
  const [short] = useState(() => typeof window !== 'undefined' && window.innerHeight < 700)
  const badge = short ? 112 : 150

  useEffect(() => {
    if (step === FINAL) {
      haptic('heavy')
      return
    }
    haptic('medium')
    const timers = STEPS.slice(1).map((ms, i) =>
      setTimeout(() => {
        setStep((s) => Math.max(s, i + 1))
        if (i + 1 === 2) haptic('heavy')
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

  const fade = (on) => ({ opacity: on ? 1 : 0, transition: 'opacity 300ms var(--ease-out)' })

  // Portál do <body>: uvnitř .route-view by vrstva ležela pod spodní lištou
  // (stejný důvod jako u ConfirmSheet). Pozadí je plná barva tématu, ne
  // černá — na světlém tématu se černá plocha tloukla se vším ostatním.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col bg-bg"
      style={{ animation: 'fadeIn 200ms ease-out both' }}
      onClick={() => step < FINAL && setStep(FINAL)}
      role="dialog"
      aria-modal="true"
      aria-label={`New tier unlocked: ${rank.name}`}
    >
      {at(2) && <Confetti />}
      {/* Roluje jen obsah; tlačítka jsou v pevném bloku pod ním. Dřív byla
          na konci rolovaného obsahu a na 375×667 s velkým písmem „Share"
          uřízl spodní okraj.
          Vnitřní obal s min-h-full: když se obsah nevejde, musí jít rolovat
          od začátku (centrování přímo na rolovaném prvku by vršek uřízlo). */}
      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-4 pb-6 pt-[calc(1.5rem+env(safe-area-inset-top))] text-center">

        <p className="text-sm font-semibold text-ink2">{at(2) ? 'New tier unlocked' : 'Ranking up'}</p>

        {/* Místo odznaku: starý a nový přes sebe. Záře kolem je vypnutá —
            odznak je sám dost výrazný a na světlém pozadí dělala flek. */}
        <div
          className={`relative flex shrink-0 items-center justify-center ${short ? 'mt-4 h-[150px] w-[150px]' : 'mt-8 h-[200px] w-[190px]'}`}
          aria-hidden="true"
        >
          {from && (
            <div
              className="absolute"
              style={{
                opacity: at(2) ? 0 : 1,
                transform: `scale(${at(2) ? 0.9 : 1})`,
                transition: 'opacity 250ms var(--ease-out), transform 250ms var(--ease-out)',
              }}
            >
              <RankBadge rank={from} size={short ? 96 : 120} glow={false} emblemOnly />
            </div>
          )}
          <div
            className="absolute"
            style={{
              opacity: at(2) ? 1 : 0,
              transform: `scale(${at(2) ? 1 : 0.85})`,
              transition: 'opacity 300ms var(--ease-out), transform 300ms var(--ease-out)',
            }}
          >
            <RankBadge rank={rank} size={badge} glow={false} emblemOnly />
          </div>
        </div>

        {/* XP pruh starého ranku se dopní a zhasne. Místo drží pořád, ať
            název pod ním při odhalení neposkočí. */}
        <div className={`h-2 w-full max-w-[220px] shrink-0 ${short ? 'mt-4' : 'mt-6'}`} style={fade(!at(2) && !!before)} aria-hidden="true">
          {before && (
            <div className="h-2 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-gold"
                style={{ width: at(1) ? '100%' : `${before.progress}%`, transition: 'width 300ms var(--ease-out)' }}
              />
            </div>
          )}
        </div>

        <h1 className="mt-4 break-words text-5xl uppercase text-ink" style={fade(at(3))}>
          {rank.name}
        </h1>

        {/* Řada starý → nový */}
        {from && (
          <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-ink2" style={fade(at(3))}>
            {/* Odznak se od svého názvu při zalomení nesmí odtrhnout. */}
            <span className="inline-flex items-center gap-2">
              <RankBadge rank={from} size={26} emblemOnly glow={false} />
              {from.name}
            </span>
            <ChevronRight size={16} role="img" aria-label="to" />
            <span className="inline-flex items-center gap-2 font-semibold text-ink">
              <RankBadge rank={rank} size={26} emblemOnly glow={false} />
              {rank.name}
            </span>
          </p>
        )}

        <p className="mt-4 text-base text-ink2" style={fade(at(4))}>
          <span className="font-bold tabular-nums text-gold">+{xp} XP</span> this session
          {after?.next && (
            <>
              {' · '}
              <span className="tabular-nums">{after.xpToNext.toLocaleString('en')}</span> XP to {after.next.name}
            </>
          )}
        </p>

      </div>
      </div>

      {/* Stejný vzhled jako .dock (linka nahoře, podklad stránky), jen není
          fixed: je to poslední řádek flex sloupce, takže obsah nikdy
          nepřekryje a sám nikdy nezmizí pod okrajem. */}
      <div className="shrink-0 border-t border-line bg-bg px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex w-full max-w-md flex-col gap-1">
          <button onClick={onClose} className="btn-primary w-full">
            {closeLabel}
          </button>
          <button onClick={share} className="btn-text w-full" aria-live="polite">
            {copied ? 'Copied to clipboard' : 'Share'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
