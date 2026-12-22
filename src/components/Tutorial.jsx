// Průvodce appkou — jedna obrazovka se šesti krátkými body: další trénink,
// vlastní split, zápis sérií, jednoruční cviky, změna pořadí a ranky.
// Onboarding (váha, cíl) se ptá na data; tohle jen vysvětluje, proto je to
// zvlášť a jde si to kdykoli pustit znovu z Nastavení.
//
// Dřív to bylo šest celoobrazovkových kroků s nakreslenými náhledy obrazovek.
// Náhledy vypadaly jako skutečné karty a tlačítka, na která nešlo ťuknout,
// a po každém redesignu zastaraly; šest ťuknutí navíc stálo mezi člověkem
// a prvním tréninkem. Teď je to seznam, který se dá přelétnout očima
// a zavřít jedním tlačítkem (to je pořád na obrazovce, takže „přeskočit"
// není potřeba hledat).
//
// Ukazuje se jednou na účet, a to až PO onboardingu — dvě celoobrazovková
// okna přes sebe by se prala o z-index i o pozornost. Existující uživatelé ho
// uvidí jednou po aktualizaci; jinak by se o nových funkcích nedozvěděli.
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { TUTORIAL_EVENT, TUTORIAL_KEY } from '../lib/tutorial'

const ONBOARD_KEY = 'grind_onboarded_'

function flag(key) {
  try {
    return !!localStorage.getItem(key)
  } catch {
    return true // bez úložiště radši nic neukazovat, jinak by se ukázal pokaždé
  }
}

// Texty popisují, co je na obrazovkách doopravdy (názvy tlačítek sedí
// s appkou). Když se obrazovka změní, oprav i větu tady.
const STEPS = [
  {
    title: 'Your next workout is on Home',
    text: 'Home shows the next day of your split. Tap Start and it opens with your exercises, sets and last numbers filled in.',
  },
  {
    title: 'Build your split once',
    text: 'In Plans, name your training days and pick the exercises, sets and target reps for each. After that, starting a workout is one tap.',
  },
  {
    title: 'Log a set with one tap',
    text: 'Weight and reps are pre-filled from last time. Adjust with − and +, tap Log set, and the rest timer starts on its own.',
  },
  {
    title: 'One side at a time',
    text: 'For single-arm or single-leg work, open the ⋯ menu on the exercise and choose “Log left and right separately”.',
  },
  {
    title: 'Change the day and keep it',
    text: 'Move or remove exercises from the same ⋯ menu. A save button then appears at the bottom, so the day opens that way next time.',
  },
  {
    title: 'Earn XP and ranks',
    text: 'Every workout earns XP for showing up, volume, streaks and records. XP moves you up the ranks.',
  },
]

export default function Tutorial() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [, setTick] = useState(0)

  // Překreslit, když Onboarding skončí nebo Nastavení průvodce pustí znovu.
  useEffect(() => {
    const on = () => setTick((n) => n + 1)
    window.addEventListener(TUTORIAL_EVENT, on)
    return () => window.removeEventListener(TUTORIAL_EVENT, on)
  }, [])

  if (!user) return null
  // Na přihlášení a registraci ne: v lokálním režimu tam už sedí automatický
  // host a průvodce by zakryl formulář, který člověk právě vyplňuje.
  if (pathname === '/login' || pathname === '/register' || pathname === '/rank-preview') return null
  const guest = user.id === 'guest'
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

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-label="How Grind works"
    >
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-md px-4 pb-6 pt-8">
          <h1 className="screen-title">How Grind works</h1>
          <p className="mt-2 text-base text-ink2">
            Six things worth knowing. You can reopen this guide from Profile, then Settings.
          </p>
          <ol className="mt-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 border-t border-line py-4">
                <span className="t-num w-6 shrink-0 text-2xl text-ink2" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-ink">{s.title}</h2>
                  <p className="mt-1 text-sm text-ink2">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Tlačítko je přilepené dole a vidět hned, bez rolování: kdo číst
          nechce, zavře průvodce jedním ťuknutím. */}
      <div className="border-t border-line bg-bg px-4 py-3">
        <div className="mx-auto max-w-md">
          <button onClick={close} className="btn-primary w-full">
            Close guide
          </button>
        </div>
      </div>
    </div>
  )
}
