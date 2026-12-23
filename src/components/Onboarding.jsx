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
// Stejné meze jako tracker váhy (jen čtení): dřív tu bylo 20–400 kg, takže
// váhu uloženou tady by tracker o obrazovku dál označil za neplatnou.
import { MIN_WEIGHT_KG, MAX_WEIGHT_KG } from '../lib/weightTrend'

function seen(userId) {
  try {
    return !!localStorage.getItem('grind_onboarded_' + userId)
  } catch {
    return true
  }
}

// Stejná slova jako v trackeru váhy (Cut / Maintain / Bulk) — jeden cíl se
// v appce nesmí jmenovat dvěma způsoby.
const MODES = [
  ['cut', 'Cut'],
  ['maintain', 'Maintain'],
  ['bulk', 'Bulk'],
]

export default function Onboarding() {
  const { user } = useAuth()
  const [dismissed, setDismissed] = useState(false)
  const [weight, setWeight] = useState('')
  const [mode, setMode] = useState('maintain')
  // Chyba se ukáže až po ťuknutí na „Save and start", ne během psaní.
  const [tried, setTried] = useState(false)
  const keyboard = useKeyboardInset()

  // Vyhodnocuje se při KAŽDÉM renderu — reaguje na to, až se user (session)
  // načte. (Kdyby to bylo v useState, uzamklo by se to na null user při startu.)
  if (dismissed || !user || user.id === 'guest' || seen(user.id)) return null

  // Čárka místo tečky je na evropské klávesnici běžná; bez převodu by
  // „81,5" tiše skončilo jako neplatné číslo.
  const w = Number(String(weight).replace(',', '.'))
  // Překlep „815" nemá nastavit cíl 27 000 kcal.
  const valid = w >= MIN_WEIGHT_KG && w <= MAX_WEIGHT_KG
  const goal = valid ? calcGoal(w, mode) : null
  // Hlavní tlačítko je pořád zapnuté (vypnuté vypadalo jako rozbité: kalná
  // oranžová bez vysvětlení). Co chybí, řekne až po ťuknutí tenhle text.
  const error = !tried || valid
    ? ''
    : String(weight).trim() === ''
      ? 'Enter your body weight, or tap Skip for now.'
      : `Enter a weight between ${MIN_WEIGHT_KG} and ${MAX_WEIGHT_KG} kg, or tap Skip for now.`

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
      className="fixed inset-0 z-[60] overflow-y-auto bg-bg pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-label="Set up Grind"
      // Klávesnice na iPhonu stránku nezmenší, jen překryje: odsazení dovolí
      // dorolovat k poslednímu řádku, i když je vysunutá.
      style={keyboard ? { paddingBottom: keyboard } : undefined}
    >
      {/* Spodní odsazení = výška lišty s tlačítky (12 + 56 + 4 + 44 + 12)
          a rezerva, ať lišta nezakryje poslední řádek textu. */}
      <form
        className="mx-auto max-w-md px-4 pb-[calc(152px+env(safe-area-inset-bottom))] pt-8"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) finish(true)
          else {
            setTried(true)
            // Chyba je u pole, tak tam vrať i kurzor.
            document.getElementById('onb-weight')?.focus()
          }
        }}
      >
        <h1 className="screen-title">Welcome to Grind</h1>
        <p className="mt-2 text-base text-ink2">
          Optional. Your body weight and goal set a starting calorie and protein target.
        </p>

        <label htmlFor="onb-weight" className="mt-6 block text-sm font-semibold text-ink">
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
          aria-invalid={error ? true : undefined}
          aria-describedby="onb-weight-hint"
        />
        {error ? (
          <p id="onb-weight-hint" className="mt-1 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : (
          <p id="onb-weight-hint" className="mt-1 text-sm text-ink2">
            You can change it any time.
          </p>
        )}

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

        {/* Obě tlačítka v liště přilepené dole: na 375×667 s velkým písmem
            dřív „Save and start" uřízl spodní okraj a „Skip for now" nebylo
            vidět vůbec. Lišta je uvnitř formuláře, takže Enter i tlačítko
            odesílají stejně; nad klávesnici ji zvedá useKeyboardInset. */}
        <div className="dock" style={keyboard ? { bottom: keyboard, paddingBottom: 12 } : undefined}>
          <div className="mx-auto max-w-md">
            <button type="submit" className="btn-primary w-full">
              Save and start
            </button>
            <button type="button" onClick={() => finish(false)} className="btn-text mt-1 w-full">
              Skip for now
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
