// Historie tréninků. Odpovídá na otázku „co jsem dělal ten a ten den":
// nahoře kalendář (ťuknutí na den zúží seznam), pod ním tréninky po
// měsících, nejnovější první.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listWorkouts } from '../lib/backend'
import TrainingCalendar from '../components/TrainingCalendar'
import LoadError from '../components/LoadError'
import { ChevronRight } from '../components/icons'
import { countSets, dayKey, formatDay, formatDuration, groupByMonth, toLocalDate } from '../lib/progressSummary'

// Kolik řádků se vykreslí napoprvé a kolik přidá „Show more". Rok tréninku
// je kolem 150 záznamů, ale po pár letech jich je přes tisíc — vykreslit
// je naráz zdrželo otevření obrazovky a každé další překreslení.
const FIRST_PAGE = 40
const NEXT_PAGE = 80

export default function History() {
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [shown, setShown] = useState(FIRST_PAGE)
  const [day, setDay] = useState(null) // den vybraný v kalendáři („YYYY-MM-DD")

  useEffect(() => {
    if (!userId) return
    listWorkouts(userId).then(({ data, error }) => {
      setWorkouts(data || [])
      setFailed(Boolean(error) && !data)
      setLoading(false)
    })
  }, [userId, attempt])

  // Skupiny se počítají jen z vykreslené části seznamu.
  const groups = useMemo(() => groupByMonth(workouts.slice(0, shown)), [workouts, shown])
  const dayItems = useMemo(
    () => (day ? workouts.filter((w) => dayKey(w.finished_at) === day) : []),
    [workouts, day]
  )

  if (loading) return <p className="mx-auto max-w-md px-4 pt-6 text-ink2">Loading…</p>
  if (failed)
    return (
      <div className="mx-auto max-w-md px-4 pt-6">
        <h1 className="screen-title">History</h1>
        <div className="mt-8">
          <LoadError onRetry={() => { setLoading(true); setAttempt((n) => n + 1) }} />
        </div>
      </div>
    )

  const now = new Date()
  const left = workouts.length - shown

  return (
    <div className="mx-auto max-w-md px-4 pt-6">
      <h1 className="screen-title">History</h1>
      <p className="mt-1 text-sm text-ink2 tabular-nums">
        {workouts.length === 0
          ? 'Every finished workout is kept here.'
          : `${workouts.length.toLocaleString('en')} ${workouts.length === 1 ? 'workout' : 'workouts'} · tap a marked day to find one`}
      </p>

      {workouts.length === 0 ? (
        // Prázdný stav: jedna věta a krok, který odpovídá tomu, co je na
        // obrazovce (dřív text posílal na ikonu činky, která dole není).
        <section className="mt-8">
          <h2 className="sec-title">No workouts yet</h2>
          <p className="mt-1 text-base text-ink2">
            Finish your first workout and it shows up here with every set you logged.
          </p>
          <button onClick={() => navigate('/workout/active')} className="btn-primary mt-4 w-full">
            Start a workout
          </button>
          <p className="mt-3 text-sm text-ink2">The + button in the bottom bar does the same from any screen.</p>
        </section>
      ) : (
        <>
          <div className="mt-4">
            <TrainingCalendar workouts={workouts} selectedDay={day} onSelectDay={setDay} />
          </div>

          {day ? (
            <section className="mt-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="sec-title">{formatDay(toLocalDate(day), now)}</h2>
                <button onClick={() => setDay(null)} className="btn-text -mr-3 shrink-0">
                  Show all workouts
                </button>
              </div>
              <div className="mt-2">
                {dayItems.map((w) => (
                  <WorkoutRow key={w.id} w={w} now={now} onOpen={() => navigate(`/history/${w.id}`)} />
                ))}
              </div>
            </section>
          ) : (
            <>
              {groups.map((g) => (
                <section key={g.key} className="mt-6">
                  <h2 className="sec-title">{g.label}</h2>
                  <div className="mt-2">
                    {g.items.map((w) => (
                      <WorkoutRow key={w.id} w={w} now={now} onOpen={() => navigate(`/history/${w.id}`)} />
                    ))}
                  </div>
                </section>
              ))}
              {left > 0 && (
                <button onClick={() => setShown((n) => n + NEXT_PAGE)} className="btn-secondary mt-6 w-full">
                  Show {Math.min(NEXT_PAGE, left)} more · {left.toLocaleString('en')} older
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

// Řádek tréninku: název nejvýrazněji, pod ním den a fakta, vpravo objem.
// XP je součástí vedlejšího řádku, ne zlatý štítek hlasitější než název.
function WorkoutRow({ w, now, onOpen }) {
  const sets = countSets(w)
  const dur = formatDuration(w.started_at, w.finished_at)
  const volume = Math.round(Number(w.total_volume) || 0)
  // Pevné mezery uvnitř každého údaje: řádek se smí zalomit jen mezi údaji
  // (u tečky), ne mezi číslem a jednotkou („1 h 10 / min", „15 / sets").
  const facts = [formatDay(w.finished_at, now), dur, sets ? `${sets} ${sets === 1 ? 'set' : 'sets'}` : null]
    .filter(Boolean)
    .map((f) => f.replace(/ /g, '\u00a0'))
  return (
    <button onClick={onOpen} className="row">
      <span className="min-w-0 flex-1">
        <span className="block break-words font-semibold text-ink">{w.name || 'Workout'}</span>
        <span className="block text-sm text-ink2 tabular-nums">{facts.join(' · ')}</span>
      </span>
      <span className="shrink-0 text-right">
        {volume > 0 && <span className="block whitespace-nowrap text-base font-semibold text-ink tabular-nums">{volume.toLocaleString('en')} kg</span>}
        {Number(w.xp_earned) > 0 && <span className="block text-xs text-ink2 tabular-nums">+{w.xp_earned} XP</span>}
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink3" />
    </button>
  )
}
