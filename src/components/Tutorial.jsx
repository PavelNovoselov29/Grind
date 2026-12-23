// Průvodce appkou — jedna obrazovka, která novému člověku ukáže to jediné,
// co potřebuje vědět před prvním tréninkem: jak vypadá zápis série. Zbytek
// (split v Plans, jednoruční cviky, změna pořadí, ranky) se dá objevit za
// chodu; šest odstavců před prvním ťuknutím nikdo nečetl.
// Onboarding (váha, cíl) se ptá na data; tohle jen vysvětluje, proto je to
// zvlášť a jde si to kdykoli pustit znovu z Nastavení.
//
// Historie: nejdřív šest celoobrazovkových kroků s nakreslenými náhledy
// obrazovek (zastaraly po každém redesignu a šest ťuknutí stálo mezi člověkem
// a prvním tréninkem), potom seznam tří vět — ten nechal 60 % obrazovky
// prázdných a slovy popisoval něco, co je rychlejší vidět. Teď je tu JEDEN
// náhled, složený ze stejných tříd jako skutečná série (.step-btn, .t-num),
// takže se s redesignem mění sám, a jedna věta pod ním.
//
// Hlavní tlačítko říká další krok, ne „zavřít": kdo ještě necvičil, jde
// rovnou do prvního tréninku. Při puštění z Nastavení (nebo když už člověk
// tréninky má) není kam vést, tam je to „Got it".
//
// Ukazuje se jednou na účet, a to až PO onboardingu — dvě celoobrazovková
// okna přes sebe by se prala o z-index i o pozornost. Existující uživatelé ho
// uvidí jednou po aktualizaci; jinak by se o nových funkcích nedozvěděli.
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listWorkouts } from '../lib/backend'
import { TUTORIAL_EVENT, TUTORIAL_KEY } from '../lib/tutorial'
import { MinusIcon, PlusIcon } from './icons'

const ONBOARD_KEY = 'grind_onboarded_'

function flag(key) {
  try {
    return !!localStorage.getItem(key)
  } catch {
    return true // bez úložiště radši nic neukazovat, jinak by se ukázal pokaždé
  }
}

// Příklad v náhledu. Jedna sada čísel na třech místech (váha, opakování,
// tlačítko), ať je vidět, že tlačítko zapisuje právě to, co je nad ním.
const DEMO = { weight: 60, reps: 8 }

// Neklikací obraz jedné číslice s kroky — stejné třídy jako Stepper
// v components/workout/ExerciseCard.jsx, jen bez pole a bez tlačítek.
function DemoStepper({ value, unit }) {
  return (
    <div className="grid grid-cols-[56px_1fr_56px] items-center gap-2">
      <span className="step-btn">
        <MinusIcon size={24} />
      </span>
      <span className="block min-w-0 text-center">
        <span className="t-num block text-6xl text-ink">{value}</span>
        <span className="block text-xs font-semibold text-ink2">{unit}</span>
      </span>
      <span className="step-btn">
        <PlusIcon size={24} />
      </span>
    </div>
  )
}

export default function Tutorial() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [, setTick] = useState(0)
  // { userId, count } — počet tréninků toho, komu se průvodce ukazuje.
  // Dokud není znát (nebo se dotaz nepovedl), bere se, jako by tréninky byly:
  // „Got it" jen zavře, kdežto omylem nabídnutý „první trénink" by lhal.
  const [workouts, setWorkouts] = useState(null)

  // Překreslit, když Onboarding skončí nebo Nastavení průvodce pustí znovu.
  useEffect(() => {
    const on = () => setTick((n) => n + 1)
    window.addEventListener(TUTORIAL_EVENT, on)
    return () => window.removeEventListener(TUTORIAL_EVENT, on)
  }, [])

  const userId = user?.id
  const [closed, setClosed] = useState(false)
  const guest = userId === 'guest'
  // Na přihlášení a registraci ne: v lokálním režimu tam už sedí automatický
  // host a průvodce by zakryl formulář, který člověk právě vyplňuje.
  // Host onboarding nemá, takže na něj nečekáme.
  const visible =
    Boolean(userId) &&
    pathname !== '/login' &&
    pathname !== '/register' &&
    pathname !== '/rank-preview' &&
    (guest || flag(ONBOARD_KEY + userId)) &&
    !closed &&
    !flag(TUTORIAL_KEY + userId)

  // Ptáme se, jen když je průvodce vidět — při běžném startu appky žádný
  // dotaz navíc.
  useEffect(() => {
    if (!visible) return
    let alive = true
    listWorkouts(userId)
      .then((res) => {
        if (alive && Array.isArray(res?.data)) setWorkouts({ userId, count: res.data.length })
      })
      .catch(() => {
        // bez odpovědi zůstane „Got it"
      })
    return () => {
      alive = false
    }
  }, [visible, userId])

  if (!visible) return null

  // Znovu puštěný průvodce se pozná podle místa: pouští ho jen Nastavení.
  const replay = pathname === '/settings'
  const firstWorkout = !replay && workouts?.userId === userId && workouts.count === 0

  function close() {
    try {
      localStorage.setItem(TUTORIAL_KEY + userId, '1')
    } catch {
      /* ignore */
    }
    // Plné úložiště příznak neuloží — bez tohohle by průvodce nešel zavřít
    // a zůstal by přes celou appku. Takhle se nanejvýš ukáže příště znovu.
    setClosed(true)
    setTick((n) => n + 1)
  }

  // Stejná cesta jako „+" ve spodní liště (BottomNav): rovnou trénink.
  function startFirstWorkout() {
    close()
    navigate('/workout/active')
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-label="How Grind works"
    >
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-md px-4 pb-4 pt-6">
          <h1 className="screen-title">How Grind works</h1>

          {/* Obraz zápisu série. Pro čtečku skrytý (všechno říká věta pod
              ním) a bez reakce na dotyk, ať se nikdo nesnaží ťukat na kroky.
              „Tlačítko" dole má tvar hlavního tlačítka, ale ne jeho barvu:
              akcent smí mít na obrazovce jen to skutečné, na které se dá
              ťuknout. */}
          <div aria-hidden="true" className="pointer-events-none mt-4 select-none space-y-3 rounded-xl bg-raised p-3">
            <p className="text-xs font-semibold text-ink2">Example</p>
            <DemoStepper value={DEMO.weight} unit="kg" />
            <DemoStepper value={DEMO.reps} unit="reps" />
            <div className="flex min-h-[56px] items-center justify-center rounded-xl border border-line bg-card px-4 text-center font-bold tabular-nums text-ink">
              Log set · {DEMO.weight} kg × {DEMO.reps}
            </div>
          </div>

          <p className="mt-4 text-base text-ink">Weight and reps come filled in. One tap logs the set.</p>
          {!replay && <p className="mt-2 pb-4 text-sm text-ink2">Reopen this guide in Settings.</p>}
        </div>
      </div>

      {/* Tlačítka jsou přilepená dole a vidět hned, bez rolování: kdo číst
          nechce, je jedním ťuknutím pryč. */}
      <div className="border-t border-line bg-bg px-4 py-3">
        <div className="mx-auto max-w-md">
          {firstWorkout ? (
            <>
              <button type="button" onClick={startFirstWorkout} className="btn-primary w-full">
                Start first workout
              </button>
              <button type="button" onClick={close} className="btn-text mt-1 w-full">
                Not now
              </button>
            </>
          ) : (
            <button type="button" onClick={close} className="btn-primary w-full">
              Got it
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
