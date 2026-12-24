// Průvodce appkou — pár obrazovek, které ukážou, jak se s Grindem pracuje:
// další trénink, vlastní split, zápis sérií, jednoruční cviky, změna pořadí
// a ranky. Onboarding (váha, cíl) se ptá na data; tohle jen vysvětluje,
// proto je to zvlášť a jde si to kdykoli pustit znovu z Nastavení.
//
// Ukazuje se jednou na účet, a to až PO onboardingu — dvě celoobrazovková
// okna přes sebe by se prala o z-index i o pozornost. Existující uživatelé ho
// uvidí jednou po aktualizaci; jinak by se o nových funkcích nedozvěděli.
// Náhledy jsou kreslené z tokenů tématu (žádné screenshoty), takže sedí
// ke všem osmi tématům a nezastarají s každou změnou obrazovky.
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Gl } from './glyphs'
import { CheckIcon, ChevronRight } from './icons'
import { TUTORIAL_EVENT, TUTORIAL_KEY } from '../lib/tutorial'
import { getUnit } from '../lib/units'
import { API_MODE } from '../lib/api'

const ONBOARD_KEY = 'grind_onboarded_'

function flag(key) {
  try {
    return !!localStorage.getItem(key)
  } catch {
    return true // bez úložiště radši nic neukazovat, jinak by se ukázal pokaždé
  }
}

const STEPS = [
  {
    glyph: 'flame',
    title: 'Your next workout, one tap away',
    text: 'The home screen always shows what’s next in your split. Tap Start and the workout opens with your exercises, sets and target reps ready.',
    Preview: PreviewNextUp,
  },
  {
    glyph: 'doc',
    title: 'Build your own split',
    text: 'Pick a template (Push / Pull / Legs, Full Body…) or start from scratch. Add exercises, set sets and reps, and give each day its colour and icon.',
    Preview: PreviewSplit,
  },
  {
    glyph: 'check',
    title: 'Log every set',
    text: 'Type the weight and reps, then tick the set. The rest timer starts on its own. Tap “Prev” to copy last time’s numbers, or the target to aim for progress.',
    Preview: PreviewSets,
  },
  {
    glyph: 'arm',
    title: 'One side at a time',
    text: 'For single-arm or single-leg exercises tap “Unilateral”. Every set splits into left and right (1L, 1R), so each side gets its own numbers.',
    Preview: PreviewUnilateral,
  },
  {
    glyph: 'save',
    title: 'Change your day, keep it',
    text: 'Move exercises up or down with the arrows — in the split editor or during a workout. Reordered, added or removed exercises mid-workout? Tap the save button under “Finish workout” and next time the day opens that way.',
    Preview: PreviewOrder,
  },
  {
    glyph: 'crown',
    title: 'Climb the ranks',
    text: 'Every workout earns XP for showing up, volume, streaks and personal records. XP moves you up the ranks, from your first workout to the top tier.',
    Preview: PreviewRanks,
  },
]

export default function Tutorial() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [, setTick] = useState(0)
  const [step, setStep] = useState(0)

  // Překreslit, když Onboarding skončí nebo Nastavení průvodce pustí znovu.
  useEffect(() => {
    const on = () => {
      setStep(0)
      setTick((n) => n + 1)
    }
    window.addEventListener(TUTORIAL_EVENT, on)
    return () => window.removeEventListener(TUTORIAL_EVENT, on)
  }, [])

  if (!user) return null
  // Na přihlášení a registraci ne: v lokálním režimu tam už sedí automatický
  // host a průvodce by zakryl formulář, který člověk právě vyplňuje.
  if (pathname === '/login' || pathname === '/register' || pathname === '/rank-preview') return null
  const guest = user.id === 'guest' && !API_MODE
  // Host onboarding nemá, takže na něj nečekáme.
  if (!guest && !flag(ONBOARD_KEY + user.id)) return null
  if (flag(TUTORIAL_KEY + user.id)) return null

  function close() {
    try {
      localStorage.setItem(TUTORIAL_KEY + user.id, '1')
    } catch {
      /* ignore */
    }
    setTick((n) => n + 1)
  }

  const s = STEPS[step]
  const last = step === STEPS.length - 1
  const { Preview } = s

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-label="How Grind works"
    >
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: 'rgb(var(--color-accent) / 0.18)' }}
      />

      <div className="relative flex items-center justify-between px-6 pt-6">
        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
          How Grind works · {step + 1}/{STEPS.length}
        </span>
        <button onClick={close} className="px-2 py-1 text-sm text-gray-500 active:scale-95">
          Skip
        </button>
      </div>

      {/* key = krok: animace nástupu se spustí u každé obrazovky znovu */}
      <div key={step} className="relative flex flex-1 flex-col justify-center px-6 animate-fade-up">
        <div className="mb-6">
          <Preview />
        </div>
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-card">
          <Gl name={s.glyph} size={28} />
        </div>
        <h1 className="text-3xl font-black leading-tight tracking-tight text-white">{s.title}</h1>
        <p className="mt-2 text-gray-400">{s.text}</p>
      </div>

      <div className="relative space-y-4 p-6 pb-10">
        <div className="flex items-center justify-center gap-2">
          {STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: i === step ? 28 : 8,
                background: i <= step ? 'rgb(var(--color-accent))' : 'rgb(255 255 255 / 0.15)',
              }}
              aria-label={`Step ${i + 1}`}
            />
          ))}
        </div>
        <div className="flex gap-3">
          {step > 0 && (
            <button
              onClick={() => setStep(step - 1)}
              className="rounded-2xl border border-line px-5 py-3 font-semibold text-gray-300 active:scale-95"
            >
              Back
            </button>
          )}
          <button
            onClick={() => (last ? close() : setStep(step + 1))}
            className="btn-primary flex-1 text-lg"
          >
            {last ? 'Let’s go' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------- Náhledy (zjednodušené kousky skutečných obrazovek) ----------

const accent = (a) => `rgb(var(--color-accent) / ${a})`

function Frame({ children }) {
  return <div className="card space-y-2 p-4">{children}</div>
}

function PreviewNextUp() {
  return (
    <Frame>
      <p className="text-[0.65rem] font-bold uppercase tracking-wide text-gray-500">Next up</p>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line">
          <Gl name="barbell" size={24} />
        </span>
        <div className="flex-1">
          <p className="font-extrabold text-white">Push</p>
          <p className="text-xs text-gray-500">6 exercises · 18 sets</p>
        </div>
        <span className="rounded-xl px-4 py-2 text-sm font-bold text-bg" style={{ background: accent(1) }}>
          Start
        </span>
      </div>
    </Frame>
  )
}

function ExerciseLine({ name, sub, arrows, highlight }) {
  return (
    <div
      className="flex items-center gap-2 rounded-xl border px-3 py-2"
      style={{ borderColor: highlight ? accent(0.7) : 'rgb(var(--color-line))', background: highlight ? accent(0.08) : undefined }}
    >
      {arrows && (
        <span className="flex flex-col text-gray-500">
          <ChevronRight size={12} className="-rotate-90" />
          <ChevronRight size={12} className="rotate-90" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{name}</p>
        {sub && <p className="text-[11px] text-gray-500">{sub}</p>}
      </div>
    </div>
  )
}

function PreviewSplit() {
  return (
    <Frame>
      <div className="flex items-center justify-between">
        <p className="font-extrabold text-white">Push / Pull / Legs</p>
        <span className="text-xs text-gray-500">3 days</span>
      </div>
      <ExerciseLine name="Machine Chest Press" sub="3 sets · 8–12 reps" arrows />
      <ExerciseLine name="Pec Deck" sub="3 sets · 8–12 reps" arrows />
      <div className="rounded-xl border border-dashed border-line py-2 text-center text-xs text-gray-400">
        + Add exercise
      </div>
    </Frame>
  )
}

function SetRow({ label, kg, reps, done }) {
  return (
    <div
      className="grid grid-cols-[2rem_1fr_1fr_2.5rem] items-center gap-2 rounded-xl px-1 py-1"
      style={done ? { background: 'rgb(var(--color-success) / 0.15)' } : undefined}
    >
      <span className={`text-center text-xs font-bold ${done ? 'text-success' : 'text-gray-400'}`}>{label}</span>
      <span className="rounded-lg border border-line py-1.5 text-center text-sm text-white">{kg}</span>
      <span className="rounded-lg border border-line py-1.5 text-center text-sm text-white">{reps}</span>
      <span
        className={`flex h-8 items-center justify-center rounded-lg ${done ? 'text-black' : 'border border-line text-gray-500'}`}
        style={done ? { background: 'rgb(var(--color-success))' } : undefined}
      >
        <CheckIcon size={16} />
      </span>
    </div>
  )
}

function PreviewSets() {
  return (
    <Frame>
      <p className="font-extrabold text-white">Lat Pulldown</p>
      <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem] gap-2 px-1 text-[0.6rem] font-bold uppercase tracking-wide text-gray-500">
        <span className="text-center">Set</span>
        <span className="text-center">{getUnit()}</span>
        <span className="text-center">Reps</span>
        <span />
      </div>
      <SetRow label="1" kg="60" reps="10" done />
      <SetRow label="2" kg="60" reps="8" />
      <p className="pt-1 text-center text-xs" style={{ color: accent(1) }}>
        Rest timer starts after each tick
      </p>
    </Frame>
  )
}

function PreviewUnilateral() {
  return (
    <Frame>
      <div className="flex items-center gap-2">
        <p className="flex-1 font-extrabold text-white">Single-Arm Cable Row</p>
        <span
          className="rounded-full border px-2 py-0.5 text-[0.6rem] font-bold uppercase"
          style={{ borderColor: accent(0.7), color: accent(1), background: accent(0.12) }}
        >
          L / R
        </span>
      </div>
      <SetRow label="1L" kg="30" reps="10" done />
      <SetRow label="1R" kg="30" reps="9" done />
      <SetRow label="2L" kg="30" reps="" />
    </Frame>
  )
}

function PreviewOrder() {
  return (
    <Frame>
      <ExerciseLine name="Cable Lateral Raise" arrows highlight />
      <ExerciseLine name="Lat Pulldown" arrows />
      <ExerciseLine name="Machine Chest Press" arrows />
      <div
        className="flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold"
        style={{ borderColor: accent(0.6), color: accent(1) }}
      >
        <Gl name="save" size={13} /> Save these exercises and order to Push
      </div>
    </Frame>
  )
}

function PreviewRanks() {
  return (
    <Frame>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line">
          <Gl name="trophy" size={26} />
        </span>
        <div className="flex-1">
          <p className="font-extrabold text-white">+120 XP</p>
          <p className="text-xs text-gray-500">Workout · volume · streak · PR</p>
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: '64%', background: accent(1) }} />
      </div>
      <p className="text-right text-[11px] text-gray-500">64% to the next rank</p>
    </Frame>
  )
}
