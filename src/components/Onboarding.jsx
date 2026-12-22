// Uvítání nového účtu: JEDNA obrazovka (dřív tři kroky: vítej → váha → cíl).
// Ptá se jen na tělesnou váhu a směr (cut / maintain / bulk) — z nich se
// spočítá výchozí denní cíl kalorií. Obojí je nepovinné a jde přeskočit;
// k prvnímu tréninku nic z toho potřeba není.
// Ukáže se jen jednou (localStorage flag).
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { updateProfile, setNutritionGoal } from '../lib/backend'
import { calcGoal } from '../lib/foods'
import { notifyOnboarded } from '../lib/tutorial'
import { useKeyboardInset } from '../lib/useKeyboardInset'

function seen(userId) {
  try {
    return !!localStorage.getItem('grind_onboarded_' + userId)
  } catch {
    return true
  }
}

const MODES = [
  ['cut', 'Lose fat'],
  ['maintain', 'Maintain'],
  ['bulk', 'Build muscle'],
]

export default function Onboarding() {
  const { user } = useAuth()
  const [dismissed, setDismissed] = useState(false)
  const [weight, setWeight] = useState('')
  const [mode, setMode] = useState('maintain')
  const keyboard = useKeyboardInset()

  // Vyhodnocuje se při KAŽDÉM renderu — reaguje na to, až se user (session)
  // načte. (Kdyby to bylo v useState, uzamklo by se to na null user při startu.)
  if (dismissed || !user || user.id === 'guest' || seen(user.id)) return null

  // Čárka místo tečky je na evropské klávesnici běžná; bez převodu by
  // „81,5" tiše skončilo jako neplatné číslo.
  const w = Number(String(weight).replace(',', '.'))
  // Stejné rozumné meze jako u trackeru váhy: překlep „815" nemá nastavit
  // cíl 27 000 kcal.
  const valid = w >= 20 && w <= 400
  const goal = valid ? calcGoal(w, mode) : null

  function finish(save) {
    try {
      localStorage.setItem('grind_onboarded_' + user.id, '1')
    } catch {
      /* ignore */
    }
    // „Skip" neukládá nic, ani rozepsanou váhu — přeskočit znamená přeskočit.
    if (save && valid) {
      updateProfile(user.id, { bodyweight: w })
      setNutritionGoal(user.id, calcGoal(w, mode))
    }
    setDismissed(true)
    // Hned po onboardingu nastoupí průvodce appkou (components/Tutorial.jsx).
    notifyOnboarded()
  }

  return (
    <div
      className="fixed inset-0 z-[60] overflow-y-auto bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-label="Set up Grind"
      // Klávesnice na iPhonu stránku nezmenší, jen překryje: odsazení dovolí
      // dorolovat k tlačítkům, i když je vysunutá.
      style={keyboard ? { paddingBottom: keyboard } : undefined}
    >
      <form
        className="mx-auto max-w-md px-4 pb-6 pt-8"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) finish(true)
        }}
      >
        <h1 className="screen-title">Welcome to Grind</h1>
        <p className="mt-2 text-base text-ink2">
          Optional setup before your first workout. Your body weight and goal set a starting calorie and
          protein target.
        </p>

        <label htmlFor="onb-weight" className="mt-8 block text-sm font-semibold text-ink">
          Body weight (kg)
        </label>
        <input
          id="onb-weight"
          className="input mt-1 text-xl font-bold tabular-nums"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="e.g. 80"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          aria-describedby="onb-weight-hint"
        />
        <p id="onb-weight-hint" className={`mt-1 text-sm ${weight && !valid ? 'text-danger' : 'text-ink2'}`}>
          {weight && !valid ? 'Enter a weight between 20 and 400 kg, or skip.' : 'You can change it any time.'}
        </p>

        <fieldset className="mt-6">
          <legend className="text-sm font-semibold text-ink">Goal</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {MODES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                aria-pressed={mode === id}
                className={`chip flex-1 ${mode === id ? 'chip-on' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        {/* Výsledek výpočtu: skutečná čísla, která se uloží, ne ukázka. */}
        <p className="mt-4 text-sm text-ink2 tabular-nums" aria-live="polite">
          {goal
            ? `Starting target: ${goal.calories.toLocaleString('en')} kcal a day · protein ${goal.protein} g · carbs ${goal.carbs} g · fat ${goal.fat} g`
            : 'Enter your weight to see a starting calorie target.'}
        </p>

        <button type="submit" disabled={!valid} className="btn-primary mt-8 w-full">
          Save and start
        </button>
        <button type="button" onClick={() => finish(false)} className="btn-text mt-2 w-full">
          Skip for now
        </button>
      </form>
    </div>
  )
}
