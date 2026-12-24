// Uvítací onboarding pro nový účet: 3 kroky (vítej → tělesná váha → cíl výživy).
// Ukáže se jen jednou (localStorage flag). Rovnou nastaví váhu (pro ranky síly)
// a denní kalorický cíl (spočítaný z váhy), ať appka není po registraci prázdná.
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { API_MODE, updateProfile, setNutritionGoal } from '../lib/backend'
import { calcGoal } from '../lib/foods'
import { DumbbellIcon, AppleIcon, TrophyIcon } from './icons'
import { Gl } from './glyphs'
import { notifyOnboarded } from '../lib/tutorial'
import { fromUnit, getUnit, setUnit } from '../lib/units'
import UnitToggle from './UnitToggle'

function seen(userId) {
  try {
    return !!localStorage.getItem('grind_onboarded_' + userId)
  } catch {
    return true
  }
}

// Text v jednotce uživatele → kila na setiny (tak je drží profil i server).
const kgOf = (text) => Math.round(fromUnit(text) * 100) / 100

export default function Onboarding() {
  const { user } = useAuth()
  const [dismissed, setDismissed] = useState(false)
  const [step, setStep] = useState(0)
  const [weight, setWeight] = useState('')
  const [unit, setUnitState] = useState(getUnit)
  const [mode, setMode] = useState('maintain')

  // Vyhodnocuje se při KAŽDÉM renderu — reaguje na to, až se user (session)
  // načte. (Kdyby to bylo v useState, uzamklo by se to na null user při startu.)
  if (dismissed || !user || (user.id === 'guest' && !API_MODE) || seen(user.id)) return null

  function finish() {
    try {
      localStorage.setItem('grind_onboarded_' + user.id, '1')
    } catch {
      /* ignore */
    }
    const w = kgOf(weight)
    if (w > 0) {
      updateProfile(user.id, { bodyweight: w })
      setNutritionGoal(user.id, calcGoal(w, mode))
    }
    setDismissed(true)
    // Hned po onboardingu nastoupí průvodce appkou (components/Tutorial.jsx).
    notifyOnboarded()
  }

  const goal = Number(weight) > 0 ? calcGoal(kgOf(weight), mode) : null

  return (
    <div className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      {/* Ambientní záře */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: 'rgb(var(--color-accent) / 0.2)' }}
      />

      {/* Krokový indikátor */}
      <div className="relative flex items-center justify-center gap-2 pt-10">
        {[0, 1, 2].map((s) => (
          <span
            key={s}
            className="h-1.5 rounded-full transition-all"
            style={{
              width: s === step ? 28 : 8,
              background: s <= step ? 'rgb(var(--color-accent))' : 'rgb(255 255 255 / 0.15)',
            }}
          />
        ))}
      </div>

      <div className="relative flex flex-1 flex-col justify-center px-6">
        {step === 0 && (
          <div className="animate-fade-up">
            <div
              className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl text-bg"
              style={{
                backgroundImage:
                  'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
                boxShadow: '0 14px 34px -10px rgb(var(--color-accent) / 0.7)',
              }}
            >
              <DumbbellIcon size={32} />
            </div>
            <h1 className="text-4xl font-black tracking-tight text-white">
              Welcome to <span className="text-gradient">Grind</span>
            </h1>
            <p className="mt-2 text-gray-400">Log hard. Eat right. Climb the ranks.</p>
            <div className="mt-8 space-y-4">
              <Feature icon={<DumbbellIcon size={20} />} title="Log every workout"
                sub="Sets, reps, RIR, PRs and progressive-overload targets." />
              <Feature icon={<AppleIcon size={20} />} title="Track your food"
                sub="Calories & macros with a huge online food database." />
              <Feature icon={<TrophyIcon size={20} />} title="Rank up every lift"
                sub="Each exercise has its own ranks — Bronze all the way to the top 1%." />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="animate-fade-up">
            <h1 className="text-3xl font-black tracking-tight text-white">Your body weight</h1>
            <p className="mt-2 text-gray-400">
              Used for your calorie and protein targets, and for the weight trend. You can skip
              and add it later.
            </p>
            <div className="mt-8">
              <UnitToggle
                unit={unit}
                onChange={(u) => {
                  setUnit(u)
                  setUnitState(u)
                }}
              />
              <label className="mb-1 mt-4 block text-xs text-gray-500">Body weight ({unit})</label>
              <input
                autoFocus
                className="input text-center text-2xl font-bold"
                type="number"
                inputMode="decimal"
                placeholder={unit === 'lb' ? 'e.g. 175' : 'e.g. 80'}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade-up">
            <h1 className="text-3xl font-black tracking-tight text-white">What’s your goal?</h1>
            <p className="mt-2 text-gray-400">We’ll set a starting daily calorie target.</p>
            <div className="mt-8 grid grid-cols-3 gap-3">
              {[
                ['cut', 'Cut', 'down'],
                ['maintain', 'Maintain', 'scale'],
                ['bulk', 'Bulk', 'up'],
              ].map(([id, label, glyph]) => (
                <button
                  key={id}
                  onClick={() => setMode(id)}
                  className="card tap flex flex-col items-center gap-1 py-4"
                  style={
                    mode === id
                      ? {
                          borderColor: 'rgb(var(--color-accent))',
                          boxShadow:
                            '0 0 0 1px rgb(var(--color-accent)), 0 10px 30px -12px rgb(var(--color-accent) / 0.5)',
                        }
                      : { opacity: 0.9 }
                  }
                >
                  <Gl name={glyph} size={28} className="glyph-tilt" />
                  <span className="text-sm font-semibold text-white">{label}</span>
                </button>
              ))}
            </div>
            {goal ? (
              <p className="mt-6 text-center text-sm text-gray-400">
                Starting target:{' '}
                <span className="font-bold text-accent">{goal.calories} kcal</span> · P{' '}
                {goal.protein} · C {goal.carbs} · F {goal.fat}
              </p>
            ) : (
              <p className="mt-6 text-center text-xs text-gray-500">
                Add your body weight to auto-calculate a target.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Akce */}
      <div className="relative space-y-3 p-6 pb-10">
        {step < 2 ? (
          <button onClick={() => setStep(step + 1)} className="btn-primary w-full text-lg">
            {step === 0 ? 'Get started' : 'Continue'}
          </button>
        ) : (
          <button onClick={finish} className="btn-primary w-full text-lg">
            Start lifting
          </button>
        )}
        <div className="flex items-center justify-between text-sm">
          <button
            onClick={() => (step === 0 ? finish() : setStep(step - 1))}
            className="px-2 py-1 text-gray-500 active:scale-95"
          >
            {step === 0 ? 'Skip' : 'Back'}
          </button>
          {step > 0 && (
            <button onClick={finish} className="px-2 py-1 text-gray-500 active:scale-95">
              Skip
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Feature({ icon, title, sub }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-accent">
        {icon}
      </span>
      <div>
        <p className="font-semibold text-white">{title}</p>
        <p className="text-sm text-gray-400">{sub}</p>
      </div>
    </div>
  )
}
