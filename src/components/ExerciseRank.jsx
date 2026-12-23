// =============================================================
//  RANKY CVIKŮ — UI: odznak, proužek do karty cviku, celý žebříček,
//  list s nastavením zásobníku stroje a oslava nového ranku v tréninku.
//  Výpočty žijí v lib/exerciseRanks.js.
// =============================================================
import { Component, useEffect, useId, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  RANKS,
  stackThresholds,
  defaultStep,
  canBeStack,
  kindOf,
  fmtKg,
  MIN_STACK,
  MAX_STACK,
} from '../lib/exerciseRanks'
import { haptic } from '../lib/native'
import { ChevronRight, CheckIcon } from './icons'

// ---------- Odznak ----------
// Šestihran z kovu v barvě ranku. Skupiny ranků se liší kresbou, ne jen
// barvou: kovy (Bronze–Gold) mají 1–3 krokve, drahokamy (Platinum,
// Diamond) broušený kámen, legendy (Gymbro–Elite) křídla a hvězdy,
// 1 % korunu. Rank se pozná od pohledu i bez barvy.
// `decorative` = název ranku stojí hned vedle, čtečka by ho četla dvakrát.
// Prop `glow` volající ještě posílají, ale nic nedělá: záře kolem odznaku
// byla ozdoba a na světlém tématu dělala jen špinavý flek.
export function RankBadge({ rank, size = 40, locked = false, decorative = false }) {
  const uid = useId().replace(/:/g, '')
  const r = rank || RANKS[0]
  const c = locked ? '#3a3f47' : r.color
  const d = locked ? '#1f2329' : r.deep
  const i = locked ? -1 : RANKS.indexOf(RANKS.find((x) => x.key === r.key))
  const ink = locked ? '#5b626c' : 'rgba(0,0,0,0.55)'
  const shine = locked ? 'transparent' : 'rgba(255,255,255,0.55)'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-label={decorative ? undefined : locked ? 'Unranked' : `${r.name} rank`}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : 'img'}
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c} />
          <stop offset="0.55" stopColor={c} stopOpacity="0.85" />
          <stop offset="1" stopColor={d} />
        </linearGradient>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shine} />
          <stop offset="0.5" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>

      {/* Křídla legend (za šestihranem) */}
      {i >= 5 && i <= 7 && (
        <g fill={d} opacity="0.9">
          <path d="M8 26 L1 20 L4 33 L0 38 L10 40 Z" />
          <path d="M56 26 L63 20 L60 33 L64 38 L54 40 Z" />
        </g>
      )}

      <path d="M32 3 L56 17 L56 47 L32 61 L8 47 L8 17 Z" fill={`url(#m${uid})`} stroke={d} strokeWidth="2" />
      <path d="M32 9 L51 20 L51 44 L32 55 L13 44 L13 20 Z" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <path d="M32 3 L56 17 L56 30 L8 30 L8 17 Z" fill={`url(#s${uid})`} opacity="0.5" />

      {/* Kovy: krokve */}
      {i >= 0 && i <= 2 &&
        Array.from({ length: i + 1 }, (_, k) => (
          <path
            key={k}
            d={`M21 ${38 - k * 7} L32 ${31 - k * 7} L43 ${38 - k * 7}`}
            fill="none"
            stroke={ink}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

      {/* Drahokamy: broušený kámen (Diamond navíc lesk) */}
      {(i === 3 || i === 4) && (
        <g>
          <path d="M22 26 L27 20 L37 20 L42 26 L32 44 Z" fill="rgba(255,255,255,0.35)" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M22 26 L42 26 M27 20 L32 26 L37 20 M32 26 L32 44" stroke={ink} strokeWidth="1.4" fill="none" />
          {i === 4 && <path d="M45 15 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 z" fill="#fff" />}
        </g>
      )}

      {/* Legendy: 1–3 hvězdy */}
      {i >= 5 && i <= 7 && (
        <g fill={ink}>
          {Array.from({ length: i - 4 }, (_, k) => {
            const n = i - 4 // počet hvězd (Gymbro 1, Mass Monster 2, Elite 3)
            const x = 32 + (k - (n - 1) / 2) * 11
            return <path key={k} d={star(x, 32, n === 1 ? 9 : 6.5)} />
          })}
        </g>
      )}

      {/* 1 %: koruna + nápis */}
      {i === 8 && (
        <g>
          <path d="M20 30 L23 19 L28 25 L32 16 L36 25 L41 19 L44 30 Z" fill={d} stroke="rgba(0,0,0,0.4)" strokeWidth="1" />
          <text x="32" y="46" textAnchor="middle" fontSize="13" fontWeight="900" fill={d} fontFamily="inherit">
            1%
          </text>
        </g>
      )}

      {/* Bez ranku: zámek */}
      {locked && (
        <g fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round">
          <rect x="24" y="30" width="16" height="12" rx="2.5" />
          <path d="M27 30 v-4 a5 5 0 0 1 10 0 v4" />
        </g>
      )}
    </svg>
  )
}

function star(cx, cy, r) {
  const pts = []
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 ? r * 0.45 : r
    const a = (Math.PI / 5) * k - Math.PI / 2
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`)
  }
  return `M${pts.join(' L')} Z`
}

// Název ranku. Barvu ranku nese odznak, ne písmo: stříbrná a zlatá na bílé
// kartě světlého tématu nebyly k přečtení (kontrast pod 2:1).
export function RankName({ rank, className = '' }) {
  if (!rank) return <span className={`font-bold text-ink2 ${className}`}>Unranked</span>
  return <span className={`font-bold text-ink ${className}`}>{rank.name}</span>
}

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// ---------- Proužek v kartě cviku (trénink) ----------
// Jeden řádek: odznak, rank, „62.5 kg → Gold at 80 kg" a tenký pruh.
// Stroj bez zásobníku → výzva k nastavení.
export function RankStrip({ info, onSetup, onOpen }) {
  if (!info || info.kind === 'none') return null
  const rowCls = 'flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left'
  if (info.needsStack) {
    return (
      <button type="button" onClick={onSetup} className={`${rowCls} border border-dashed border-line active:bg-raised`}>
        <RankBadge locked size={28} decorative />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Set up this machine to see ranks</span>
          <span className="block text-xs text-ink2">Enter the weight of its full stack</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-ink2" aria-hidden="true" />
      </button>
    )
  }
  const { progress } = info
  // Nejlepší váhu proužek nedostává; dá se dopočítat z toho, kolik chybí.
  const best = progress.next ? Math.max(0, progress.next.weight - progress.toNext) : null
  const noLift = !progress.rank && !(best > 0)
  const body = (
    <>
      <RankBadge rank={progress.rank} locked={!progress.rank} size={28} decorative />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <RankName rank={progress.rank} className="text-sm" />
          <span className="text-xs tabular-nums text-ink2">
            {progress.maxed ? (
              'Top rank reached'
            ) : noLift ? (
              // Prázdný pruh bez vysvětlení vypadal jako chyba.
              <>
                No lift logged yet · {progress.next.name} at <span className="whitespace-nowrap">{fmtKg(progress.next.weight)} kg</span>
              </>
            ) : (
              <>
                <span className="whitespace-nowrap font-semibold text-ink">{fmtKg(best)} kg</span>
                <span aria-hidden="true"> → </span>
                <span className="sr-only"> now, </span>
                {progress.next.name} at <span className="whitespace-nowrap">{fmtKg(progress.next.weight)} kg</span>
              </>
            )}
          </span>
        </span>
        {!noLift && !progress.maxed && (
          <span className="mt-1 block h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-ink transition-[width] duration-300 ease-out"
              style={{ width: `${progress.pct}%` }}
            />
          </span>
        )}
      </span>
    </>
  )
  // Bez onOpen není co rozbalit — pak to nesmí vypadat ani se hlásit jako tlačítko.
  if (!onOpen) return <div className={rowCls}>{body}</div>
  return (
    <button type="button" onClick={onOpen} className={`${rowCls} active:bg-raised`}>
      {body}
      <ChevronRight size={18} className="shrink-0 rotate-90 text-ink2" role="img" aria-label="Show all ranks" />
    </button>
  )
}

// ---------- Celý žebříček (detail cviku) ----------
// Řádky oddělené linkou, ne barevné dlaždice. Dosažený rank má fajfku
// (barva není jediný znak), ten nejvyšší dosažený je zvednutý a popsaný.
export function RankLadder({ ladder, best }) {
  const w = Number(best) || 0
  let top = -1
  ladder.forEach((r, k) => {
    if (w + 0.001 >= r.weight) top = k
  })
  return (
    <ol className="mt-3">
      {[...ladder]
        .map((r, k) => ({ r, k }))
        .reverse()
        .map(({ r, k }) => {
          const got = k <= top
          const mine = k === top
          return (
            <li
              key={r.key}
              className={`flex min-h-[44px] items-center gap-3 border-t border-line px-2 py-2 first:border-t-0 ${
                mine ? 'rounded-lg bg-raised' : ''
              }`}
            >
              <RankBadge rank={r} locked={!got} size={28} decorative />
              <span className={`min-w-0 flex-1 break-words text-sm ${got ? 'font-semibold text-ink' : 'text-ink2'}`}>
                {r.name}
                {mine && <span className="font-normal text-ink2"> · your rank</span>}
              </span>
              <span className={`text-sm tabular-nums ${got ? 'font-semibold text-ink' : 'text-ink2'}`}>
                {fmtKg(r.weight)} kg
              </span>
              <span className="flex w-5 shrink-0 justify-center">
                {got ? (
                  <CheckIcon size={16} className="text-success" role="img" aria-label="Reached" />
                ) : (
                  <span className="sr-only">Not reached</span>
                )}
              </span>
            </li>
          )
        })}
    </ol>
  )
}

// ---------- Nastavení stroje (plný zásobník) ----------
const STEPS = [1, 2.5, 5, 7, 10]

export function StackSheet({ exercise, setting, suggested, onSave, onClose }) {
  const [kind, setKind] = useState(() => kindOf(exercise, setting))
  const [full, setFull] = useState(() => String(setting?.fullStack || suggested || ''))
  const [step, setStep] = useState(() => Number(setting?.step) || null)
  const fs = Number(String(full).replace(',', '.'))
  const effStep = step || defaultStep(fs)
  const fsValid = fs >= MIN_STACK && fs <= MAX_STACK
  const preview = useMemo(
    () => (kind === 'stack' && fsValid ? stackThresholds(fs, effStep) : null),
    [kind, fs, fsValid, effStep]
  )
  const valid = kind === 'free' || fsValid
  const showError = kind === 'stack' && full !== '' && !fsValid

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Portál do <body> ze stejného důvodu jako ConfirmSheet: uvnitř .route-view
  // by list ležel pod spodní lištou a tlačítko Uložit by nešlo zmáčknout.
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 animate-fade-up"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="sheet max-h-[90vh] w-full max-w-md overflow-y-auto px-4 pt-6"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Machine setup: ${exercise.name}`}
      >
        <h2 className="sec-title">Machine setup</h2>
        <p className="mt-1 break-words text-sm text-ink2">{exercise.name}</p>

        {canBeStack(exercise) && (
          <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="How it is loaded">
            {[
              ['stack', 'Weight stack'],
              ['free', 'Plates'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={`chip ${kind === k ? 'chip-on' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {kind === 'stack' ? (
          <>
            <label htmlFor="full-stack" className="mt-6 block text-sm font-semibold text-ink">
              Full stack, kg
            </label>
            <p id="full-stack-hint" className="mt-1 text-xs text-ink2">
              The number on the last plate of the stack.
            </p>
            <input
              id="full-stack"
              inputMode="decimal"
              autoFocus
              value={full}
              onChange={(e) => setFull(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))}
              placeholder="100"
              aria-describedby="full-stack-hint"
              aria-invalid={showError}
              className="input mt-2 text-xl font-bold tabular-nums"
            />
            {/* Chyba hned pod polem, kterého se týká (dřív visela až pod
                nadpisem kroku a vypadala, že patří k němu). */}
            {showError && (
              <p className="mt-2 text-sm text-danger" role="alert">
                Enter a full stack between {MIN_STACK} and {MAX_STACK} kg.
              </p>
            )}

            <fieldset className="mt-6">
              <legend className="text-sm font-semibold text-ink">Plate step, kg</legend>
              {/* Jednotka je v nadpisu: pět čipů s „kg" se při velkém písmu
                  na šířku 375 nevešlo. */}
              <div className="mt-2 grid grid-cols-5 gap-1">
                {STEPS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStep(s)}
                    className={`chip px-1 tabular-nums ${effStep === s ? 'chip-on' : ''}`}
                    aria-pressed={effStep === s}
                    aria-label={`${s} kg`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </fieldset>

            {preview && (
              <div className="mt-6 border-t border-line pt-4">
                <p className="text-sm font-semibold text-ink">Ranks on this machine</p>
                <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1">
                  {RANKS.map((r, k) => (
                    <li key={r.key} className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="min-w-0 break-words text-ink2">{r.name}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-ink">{fmtKg(preview[k])} kg</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-ink2">
                  Ranks past {fmtKg(fs)} kg mean going over the stack: a Gym Pin or a plate on top.
                </p>
              </div>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm text-ink2">
            Ranked by the plates you load, like a barbell lift. No stack size needed.
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            disabled={!valid}
            onClick={() =>
              onSave({
                kind,
                fullStack: kind === 'stack' ? fs : setting?.fullStack || null,
                // Nezvolený krok se neukládá — při změně zásobníku se řídí výchozím.
                step: step || null,
              })
            }
            className="btn-primary w-full"
          >
            Save machine setup
          </button>
          <button type="button" onClick={onClose} className="btn-text w-full">
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

// ---------- Oslava nového ranku cviku uprostřed tréninku ----------
// Neblokuje: zmizí sama (~3,6 s), tlačítkem nebo ťuknutím vedle; pauza mezi
// sériemi běží dál. Starý rank → nový, váha, kterou to padlo, a co je další.
// Je to list zdola, ne karta uprostřed: tlačítko je v zóně palce a ruka
// zrovna drží telefon po sérii.
export function RankUpCelebration({ up, onDone }) {
  const { exercise, from, to, weight, next } = up
  // 0 starý odznak, 1 přechod, 2 nový. Bez pohybu rovnou konečný stav.
  const [phase, setPhase] = useState(() => (reducedMotion() ? 2 : 0))

  useEffect(() => {
    haptic('heavy')
    const still = reducedMotion()
    const t1 = still ? null : setTimeout(() => setPhase(1), 380)
    const t2 = setTimeout(
      () => {
        setPhase(2)
        haptic('success')
      },
      still ? 0 : 760
    )
    const t3 = setTimeout(onDone, 3600)
    return () => [t1, t2, t3].forEach(clearTimeout)
    // Choreografie běží jednou pro každé povýšení (klíč = povýšení).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onDone()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  // Jen opacity a scale na obalech odznaků — uvnitř nich žádné fixed okno není.
  const move = 'transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none'

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 animate-fade-up"
      onClick={onDone}
      role="presentation"
    >
      <div
        className="sheet w-full max-w-md px-4 pt-6 text-center"
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-label={`Rank up: ${to.name} on ${exercise}`}
      >
        <p className="text-sm font-semibold text-ink2">Rank up</p>

        <div className="mt-4 flex items-center justify-center gap-4">
          {from && (
            <span className={`${move} ${phase >= 1 ? 'scale-75 opacity-45' : ''}`}>
              <RankBadge rank={from} size={48} />
            </span>
          )}
          {from && (
            <ChevronRight
              size={24}
              aria-hidden="true"
              className={`text-ink2 transition-opacity duration-300 motion-reduce:transition-none ${phase >= 1 ? 'opacity-100' : 'opacity-0'}`}
            />
          )}
          <span className={`${move} ${phase >= 2 ? 'scale-100 opacity-100' : 'scale-75 opacity-0'}`}>
            <RankBadge rank={to} size={96} decorative />
          </span>
        </div>

        <h2 className="mt-4 break-words font-num text-5xl font-extrabold uppercase text-ink">{to.name}</h2>
        <p className="mt-2 break-words text-base text-ink">
          {exercise} · <span className="whitespace-nowrap font-bold tabular-nums">{fmtKg(weight)} kg</span>
        </p>
        <p className="mt-1 text-sm text-ink2">
          {next ? (
            <>
              Next: <span className="font-semibold text-ink">{next.name}</span> at {fmtKg(next.weight)} kg
            </>
          ) : (
            'This is the highest rank for this lift.'
          )}
        </p>
        <button type="button" onClick={onDone} className="btn-primary mt-6 w-full">
          Keep lifting
        </button>
      </div>
    </div>,
    document.body
  )
}

// Pojistka: chyba v kresbě ranku nesmí shodit celý trénink (bílá obrazovka
// a ztracená série). Spadlý kousek se prostě nevykreslí.
export class RankSafe extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err) {
    console.error('[ranks]', err)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
