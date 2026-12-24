// =============================================================
//  RANKY CVIKŮ — UI: odznak, proužek do karty cviku, celý žebříček,
//  list s nastavením zásobníku stroje a oslava „RANK UP!" v tréninku.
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
  MIN_STACK,
  MAX_STACK,
} from '../lib/exerciseRanks'
import { haptic } from '../lib/native'
import { fmtWeight, fromUnit, getUnit, kgToText, toUnit, withUnit } from '../lib/units'
import Confetti from './Confetti'

// ---------- Odznak ----------
// Šestihran z kovu v barvě ranku. Skupiny ranků se liší kresbou, ne jen
// barvou: kovy (Bronze–Gold) mají 1–3 krokve, drahokamy (Platinum,
// Diamond) broušený kámen, legendy (Gymbro–Elite) křídla a hvězdy,
// 1 % korunu. Rank se pozná od pohledu i bez barvy.
export function RankBadge({ rank, size = 40, locked = false, glow = false }) {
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
      aria-label={locked ? 'Unranked' : `${r.name} rank`}
      role="img"
      style={glow && !locked ? { filter: `drop-shadow(0 0 ${size / 5}px ${r.color}88)` } : undefined}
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

// Název ranku stylem nápisu na odznaku.
export function RankName({ rank, className = '' }) {
  if (!rank) return <span className={`font-black uppercase tracking-[0.12em] text-gray-500 ${className}`}>Unranked</span>
  return (
    <span className={`font-black uppercase tracking-[0.12em] ${className}`} style={{ color: rank.color }}>
      {rank.name}
    </span>
  )
}

// ---------- Proužek v kartě cviku (trénink) ----------
// Rank, postup k dalšímu a kolik kg chybí. Stroj bez zásobníku → výzva.
export function RankStrip({ info, onSetup, onOpen }) {
  if (!info || info.kind === 'none') return null
  if (info.needsStack) {
    return (
      <button
        type="button"
        onClick={onSetup}
        className="tap flex w-full items-center gap-3 rounded-xl border border-dashed border-line px-3 py-2 text-left"
      >
        <RankBadge locked size={28} />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold text-white">Unlock ranks for this machine</span>
          <span className="block text-[11px] text-gray-500">Tell us how heavy the full stack is</span>
        </span>
        <span className="text-[11px] font-bold text-accent">Set</span>
      </button>
    )
  }
  const { progress } = info
  const color = progress.rank?.color || '#6b7280'
  return (
    <button
      type="button"
      onClick={onOpen}
      className="tap flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left"
      style={{ background: `${color}14`, border: `1px solid ${color}33` }}
      aria-label={`Rank: ${progress.rank?.name || 'Unranked'}`}
    >
      <RankBadge rank={progress.rank} locked={!progress.rank} size={30} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <RankName rank={progress.rank} className="truncate text-[11px]" />
          <span className="shrink-0 text-[11px] tabular-nums text-gray-400">
            {progress.maxed ? (
              'Max rank'
            ) : (
              <>
                <span className="font-bold text-white">{withUnit(progress.next.weight)}</span> → {progress.next.name}
              </>
            )}
          </span>
        </span>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
          <span
            className="block h-full rounded-full transition-[width] duration-700 ease-out"
            style={{
              width: `${progress.pct}%`,
              background: `linear-gradient(90deg, ${color}, ${progress.next?.color || color})`,
            }}
          />
        </span>
      </span>
    </button>
  )
}

// ---------- Celý žebříček (detail cviku) ----------
export function RankLadder({ ladder, best }) {
  const w = Number(best) || 0
  return (
    <ol className="mt-3 space-y-1.5">
      {[...ladder].reverse().map((r) => {
        const got = w + 0.001 >= r.weight
        return (
          <li
            key={r.key}
            className="flex items-center gap-3 rounded-xl px-2.5 py-1.5"
            style={got ? { background: `${r.color}12` } : undefined}
          >
            <RankBadge rank={r} locked={!got} size={28} />
            <span className={`flex-1 text-sm font-bold ${got ? 'text-white' : 'text-gray-500'}`}>{r.name}</span>
            <span className={`text-sm tabular-nums ${got ? 'font-bold' : 'text-gray-500'}`} style={got ? { color: r.color } : undefined}>
              {withUnit(r.weight)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

// ---------- Nastavení stroje (plný zásobník) ----------
const STEPS = { kg: [1, 2.5, 5, 7, 10], lb: [2.5, 5, 10, 15, 20] } // v jednotce uživatele

export function StackSheet({ exercise, setting, suggested, onSave, onClose }) {
  const [kind, setKind] = useState(() => kindOf(exercise, setting))
  const [full, setFull] = useState(() => kgToText(setting?.fullStack || suggested || ''))
  const [step, setStep] = useState(() => Number(setting?.step) || null)
  const fs = fromUnit(String(full).replace(',', '.'))
  const effStep = step || defaultStep(fs)
  const fsValid = fs >= MIN_STACK && fs <= MAX_STACK
  const preview = useMemo(
    () => (kind === 'stack' && fsValid ? stackThresholds(fs, effStep) : null),
    [kind, fs, fsValid, effStep]
  )
  const valid = kind === 'free' || fsValid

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
        className="card max-h-[85vh] w-full max-w-md overflow-y-auto bg-card p-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Machine setup"
      >
        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Machine setup</p>
        <p className="mt-0.5 break-words text-lg font-extrabold text-white">{exercise.name}</p>

        {canBeStack(exercise) && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-line p-1" role="radiogroup" aria-label="How it is loaded">
            {[
              ['stack', 'Weight stack'],
              ['free', 'Plates / free'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${kind === k ? 'bg-white/10 text-white' : 'text-gray-400'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {kind === 'stack' ? (
          <>
            <label htmlFor="full-stack" className="mt-4 block text-xs font-semibold text-gray-300">
              Full stack — the number on the last plate
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-line px-3 focus-within:border-accent">
              <input
                id="full-stack"
                inputMode="decimal"
                autoFocus
                value={full}
                onChange={(e) => setFull(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))}
                placeholder="e.g. 100"
                className="min-w-0 flex-1 bg-transparent py-3 text-2xl font-black tabular-nums text-white outline-none placeholder:text-gray-600"
              />
              <span className="text-sm font-bold text-gray-500">{getUnit()}</span>
            </div>

            <p className="mt-3 text-xs font-semibold text-gray-300">Plate step on the stack</p>
            {full !== '' && !fsValid && (
              <p className="mt-1.5 text-xs text-amber-400/90" role="alert">
                Enter the full stack between {fmtWeight(MIN_STACK)} and {withUnit(MAX_STACK)}.
              </p>
            )}
            <div className="mt-1.5 flex gap-1.5">
              {STEPS[getUnit()].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStep(fromUnit(s))}
                  className={`flex-1 rounded-lg border py-2 text-sm font-semibold tabular-nums ${
                    toUnit(effStep) === s ? 'border-accent bg-accent/10 text-white' : 'border-line text-gray-400'
                  }`}
                  aria-pressed={toUnit(effStep) === s}
                >
                  {s} {getUnit()}
                </button>
              ))}
            </div>

            {preview && (
              <div className="mt-4 rounded-xl border border-line p-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Your ranks on this machine</p>
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 min-[400px]:grid-cols-3">
                  {RANKS.map((r, k) => (
                    <span key={r.key} className="flex items-center gap-1.5 text-[11px]">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: r.color }} />
                      <span className="truncate text-gray-400">{r.name}</span>
                      <span className="ml-auto font-bold tabular-nums text-white">{fmtWeight(preview[k])}</span>
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11px] leading-snug text-gray-500">
                  Ranks past {withUnit(fs)} mean going over the stack — a Gym Pin or a plate on top.
                </p>
              </div>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-gray-400">
            Ranked by the plates you load, like a barbell lift — no stack size needed.
          </p>
        )}

        <div className="mt-5 flex gap-2">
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
            className="flex-1 rounded-2xl py-3 font-bold text-bg transition active:scale-[0.97] disabled:opacity-40"
            style={{ background: 'rgb(var(--color-accent))' }}
          >
            Save
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl border border-line py-3 font-semibold text-gray-200 active:scale-[0.97]"
          >
            Not now
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

// ---------- Oslava „RANK UP!" uprostřed tréninku ----------
// Neblokuje: zmizí sama (~3,6 s) nebo ťuknutím, pauza mezi sériemi běží dál.
// Starý rank → nový, váha, kterou to padlo, a co je další.
export function RankUpCelebration({ up, onDone }) {
  const { exercise, from, to, weight, reps, next } = up
  const [phase, setPhase] = useState(0) // 0 starý odznak, 1 přechod, 2 nový

  useEffect(() => {
    haptic('heavy')
    const t1 = setTimeout(() => setPhase(1), 380)
    const t2 = setTimeout(() => {
      setPhase(2)
      haptic('success')
    }, 760)
    const t3 = setTimeout(onDone, 3600)
    return () => [t1, t2, t3].forEach(clearTimeout)
    // Choreografie běží jednou pro každé povýšení (klíč = povýšení).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-6 backdrop-blur-[2px] animate-fade-up"
      onClick={onDone}
      role="alertdialog"
      aria-label={`Rank up: ${to.name} on ${exercise}`}
    >
      {phase === 2 && <Confetti count={36} colors={[to.color, '#ffffff', to.deep, from?.color || to.color]} />}
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-3xl border p-6 text-center"
        style={{
          borderColor: `${to.color}66`,
          background: `radial-gradient(120% 90% at 50% 0%, ${to.color}33, rgb(var(--color-card)) 70%)`,
          boxShadow: `0 30px 80px -30px ${to.color}`,
        }}
      >
        <p className="text-[11px] font-black uppercase tracking-[0.3em]" style={{ color: to.color }}>
          Congratulations!
        </p>
        <p className="rank-up-title mt-1 text-4xl font-black italic tracking-tight text-white">RANK UP!</p>

        <div className="mt-5 flex items-center justify-center gap-4">
          {from && (
            <span className={`transition-all duration-300 ${phase >= 1 ? 'scale-75 opacity-40' : ''}`}>
              <RankBadge rank={from} size={52} />
            </span>
          )}
          {from && (
            <span className={`text-xl font-black text-gray-500 transition-opacity duration-300 ${phase >= 1 ? 'opacity-100' : 'opacity-0'}`}>
              →
            </span>
          )}
          <span className={`rank-up-badge ${phase >= 2 ? 'is-in' : ''}`}>
            <RankBadge rank={to} size={96} glow />
          </span>
        </div>

        <p className="mt-4 text-2xl font-black uppercase tracking-[0.1em]" style={{ color: to.color }}>
          {to.name}
        </p>
        <p className="mt-1 break-words text-sm text-gray-300">
          {exercise} · <span className="font-bold text-white tabular-nums">{withUnit(weight)}{reps ? ` × ${reps}` : ''}</span>
        </p>
        <p className="mt-3 text-[11px] text-gray-500">
          {next ? (
            <>
              Next: <span className="font-bold" style={{ color: next.color }}>{next.name}</span> at {withUnit(next.weight)}
            </>
          ) : (
            'Top 1%. There is no rank above this.'
          )}
        </p>
        <p className="mt-4 text-[10px] uppercase tracking-widest text-gray-400">Tap to keep lifting</p>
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
