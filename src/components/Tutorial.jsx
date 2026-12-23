// Průvodce appkou — jedna obrazovka se třemi krátkými body, které nový
// člověk potřebuje jako první: kde začít trénink, jak se zapíše série
// a kde si postavit split. Zbytek (jednoruční cviky, změna pořadí, ranky)
// se dá objevit za chodu; šest odstavců před prvním ťuknutím nikdo nečetl
// a šestý bod na malém telefonu zalezl pod tlačítko.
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
// Každý bod: jeden řádek nadpisu a nejvýš jeden řádek textu — všechno se
// musí vejít na 375×667 s největším písmem bez rolování.
const STEPS = [
  { title: 'Start from Home', text: 'Today’s workout opens in one tap.' },
  { title: 'Log a set in one tap', text: 'Weight and reps are already filled in.' },
  { title: 'Build your split once', text: 'Set your days and exercises in Plans.' },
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
          {/* Bez číslic před body: pořadí tu nic neznamená, byla to ozdoba. */}
          <ul className="mt-4">
            {STEPS.map((s) => (
              <li key={s.title} className="border-t border-line py-3 first:border-t-0">
                <h2 className="font-semibold text-ink">{s.title}</h2>
                <p className="text-sm text-ink2">{s.text}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-line pt-3 text-sm text-ink2">Reopen this guide in Settings.</p>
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
