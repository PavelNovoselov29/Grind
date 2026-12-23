// Úvodní obrazovka. Odpovídá na jedinou otázku: „co mám dnes dělat?"
// Nahoře další trénink s jedním hlavním tlačítkem, pod ním to, co pomáhá
// se rozhodnout (týden, poslední trénink, váha), a nic dalšího.
// Dřív tu byla řada stejně velkých karet a obrazovka neměla spodní lištu,
// takže do historie vedla cesta přes další obrazovku.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  getProfile,
  listWorkouts,
  listSplits,
  withRoutineLayout,
  getSplitPrefs,
  allSplits,
  pickActiveSplit,
  getLastPerformance,
  loadDraft,
} from '../lib/backend'
import { DEFAULT_ROUTINES, routineTint } from '../lib/routines'
import { pickNextRoutine } from '../lib/splits'
import { isOwner } from '../lib/owner'
import { getRank } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import BottomNav from '../components/BottomNav'
import { haptic } from '../lib/native'
import { ChevronRight, CheckIcon } from '../components/icons'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Dny aktuálního týdne (pondělí–neděle) jako lokální data. Porovnává se
// přes toDateString — přes UTC by se trénink po půlnoci zapsal na včerejšek.
function thisWeek() {
  const now = new Date()
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return DAY_LABELS.map((label, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    return { label, key: d.toDateString(), isToday: d.toDateString() === now.toDateString() }
  })
}

// Pozdrav podle denní doby — drobnost, ale úvod pak nepůsobí jako formulář.
function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Late session'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function relativeDay(iso) {
  const d = new Date(iso)
  const today = new Date()
  const diff = Math.round(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()) -
      new Date(d.getFullYear(), d.getMonth(), d.getDate())) /
      86400000
  )
  if (diff <= 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff < 7) return `${diff} days ago`
  return d.toLocaleDateString('en', { day: 'numeric', month: 'short' })
}

export default function Home() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const owner = isOwner(user)
  const [data, setData] = useState(null) // { profile, workouts, splits, prev }
  // Rozdělaný trénink leží jen v telefonu — čte se hned, bez čekání na síť.
  const [attempt, setAttempt] = useState(0)
  const [draft] = useState(() => (userId ? loadDraft(userId) : null))

  useEffect(() => {
    if (!userId) return
    Promise.all([getProfile(userId), listWorkouts(userId), listSplits(userId), getLastPerformance(userId)]).then(
      ([p, w, s, prev]) => {
        setData({
          profile: p.data || {},
          workouts: w.data || [],
          splits: s.data || [],
          prev: prev || {},
          // Nenačteno ≠ prázdné: bez téhle značky Home tvrdil „žádný trénink".
          failed: (Boolean(w.error) && !w.data) || (Boolean(p.error) && !p.data),
        })
      }
    )
  }, [userId, attempt])

  const profile = data?.profile || {}
  const workouts = data?.workouts || []
  const rankInfo = getRank(profile.total_xp ?? 0)

  const week = thisWeek()
  const trainedDays = new Set(workouts.map((w) => new Date(w.finished_at).toDateString()))
  // Počet TRÉNINKŮ v týdnu, ne dnů: dva tréninky v jeden den jsou dva.
  const weekKeys = new Set(week.map((d) => d.key))
  const weekCount = workouts.filter((w) => weekKeys.has(new Date(w.finished_at).toDateString())).length
  const last = workouts[0]
  const streakDays = profile.current_streak ?? 0

  // „Next up" jde z aktivního splitu (volí se v Tréninku). Bez volby je
  // aktivní první split — u majitele Upper/Lower, dokud ho nesmaže.
  const active = data
    ? pickActiveSplit(
        allSplits({
          owner,
          builtinRoutines: withRoutineLayout(user?.id, DEFAULT_ROUTINES),
          splits: data.splits,
          prefs: getSplitPrefs(user?.id),
        }),
        getSplitPrefs(user?.id)
      )
    : null
  const next = active ? pickNextRoutine({ split: active, workouts }) : null
  // Aktivní split bez cviků se má doplnit, ne zakládat vedle něj další.
  const fillActive = active && !next ? (active.builtin ? '/split/builtin' : `/split/${active.id}`) : null

  const draftSets = draft ? draft.exercises.reduce((n, ex) => n + ex.sets.length, 0) : 0
  const draftDone = draft ? draft.exercises.reduce((n, ex) => n + ex.sets.filter((x) => x.done).length, 0) : 0

  const start = (routine) => {
    haptic('medium')
    navigate('/workout/active', routine ? { state: { routine } } : undefined)
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-6 pb-[calc(112px+env(safe-area-inset-bottom))]">
      {/* Pozdrav + rank. Rank je tu malý: je to odměna, ne úkol dne. */}
      <header className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-ink2">
          {greeting()}, <span className="font-semibold text-ink">{profile.username || user?.username || 'lifter'}</span>
        </p>
        <button
          onClick={() => navigate('/ranks')}
          className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl pl-1 pr-2 active:bg-raised"
          aria-label={`Your rank: ${rankInfo.current.name}. Open ranks.`}
        >
          <RankBadge rank={rankInfo.current} size={30} emblemOnly />
          <span className="text-sm font-semibold text-ink">{rankInfo.current.name}</span>
        </button>
      </header>

      {data?.failed && (
        <div role="alert" className="mt-3 rounded-xl border border-line px-4 py-3 text-sm text-ink">
          <span className="font-semibold">Couldn't load your workouts.</span> Nothing is lost. Check your connection
          and try again.
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn-secondary mt-3 w-full">
            Try again
          </button>
        </div>
      )}

      {/* HLAVNÍ BLOK — co dělat dnes. Jediné akcentové tlačítko obrazovky. */}
      <section className="mt-4" aria-label="Today">
        {!data && !draft ? (
          // Kostra stejné výšky jako obsah, ať po načtení nic neposkočí.
          <div className="h-[260px]" aria-hidden="true" />
        ) : draft ? (
          <>
            <p className="text-sm font-semibold text-ink2">Workout in progress</p>
            <h1 className="mt-1 break-words text-5xl uppercase text-ink">{draft.name || 'Workout'}</h1>
            <p className="mt-2 text-base text-ink2 tabular-nums">
              {draftDone} of {draftSets} sets done · started {relativeDay(draft.started_at).toLowerCase()}
            </p>
            <button onClick={() => start()} className="btn-primary mt-6 w-full">
              Continue workout
            </button>
          </>
        ) : next ? (
          <NextUp routine={next} prev={data.prev} onStart={() => start(next)} />
        ) : (
          <>
            <p className="text-sm font-semibold text-ink2">{fillActive ? 'Your plan is empty' : 'No plan yet'}</p>
            <h1 className="mt-1 break-words text-5xl uppercase text-ink">
              {fillActive ? `Fill ${active.name}` : 'Build your split'}
            </h1>
            <p className="mt-2 text-base text-ink2">
              {fillActive
                ? 'Add exercises to its days and the next workout will be waiting here.'
                : 'Name your training days and pick exercises once. After that, starting a workout is one tap.'}
            </p>
            <button onClick={() => navigate(fillActive || '/split/new')} className="btn-primary mt-6 w-full">
              {fillActive ? 'Add exercises' : 'Create a split'}
            </button>
          </>
        )}
        {data && !draft && (
          <button onClick={() => navigate('/workout/new')} className="btn-text mt-2 w-full">
            Start an empty workout instead
          </button>
        )}
      </section>

      {/* Týden: sedm značek, hotové dny vyplněné a s fajfkou (ne jen barvou). */}
      <section className="mt-6 border-t border-line pt-4" aria-label="This week">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="sec-title whitespace-nowrap">This week</h2>
          <p className="text-sm text-ink2 tabular-nums">
            {weekCount === 0 ? 'Nothing logged yet' : `${weekCount} ${weekCount === 1 ? 'workout' : 'workouts'}`}
            {streakDays > 1 ? ` · ${streakDays}-day streak` : ''}
          </p>
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-1">
          {week.map((d) => {
            const done = trainedDays.has(d.key)
            return (
              <li key={d.key} className="flex flex-col items-center gap-1" aria-label={`${d.label}: ${done ? 'trained' : d.isToday ? 'today' : 'no workout'}`}>
                <span
                  className={`flex h-9 w-full items-center justify-center rounded-lg ${
                    done ? 'bg-ink text-bg' : d.isToday ? 'border-2 border-ink' : 'border border-line'
                  }`}
                  aria-hidden="true"
                >
                  {done && <CheckIcon size={16} />}
                </span>
                <span className={`text-xs ${d.isToday ? 'font-bold text-ink' : 'text-ink2'}`} aria-hidden="true">
                  {d.label}
                </span>
              </li>
            )
          })}
        </ol>
      </section>

      {/* Řádky, ne karty: tři různé věci, které nepotřebují tři rámečky. */}
      <section className="mt-6 border-t border-line">
        {last && (
          <button onClick={() => navigate(`/history/${last.id}`)} className="row">
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-ink2">Last workout</span>
              <span className="block break-words font-semibold text-ink">
                {last.name} · {relativeDay(last.finished_at)}
              </span>
            </span>
            {last.total_volume ? (
              <span className="shrink-0 text-sm text-ink2 tabular-nums">
                {Math.round(last.total_volume).toLocaleString('en')} kg
              </span>
            ) : null}
            <ChevronRight size={18} className="shrink-0 text-ink3" />
          </button>
        )}
        {/* Vstup do trackeru váhy. Data váhy se tu nenačítají (rozcestník se
            kvůli nim nesmí zpomalit) — číslo je z profilu, který už máme. */}
        <div className="row">
          <button onClick={() => navigate('/weight')} className="min-w-0 flex-1 text-left">
            <span className="block text-sm text-ink2">Body weight</span>
            <span className="block break-words font-semibold text-ink tabular-nums">
              {Number(profile.bodyweight) > 0 ? `${profile.bodyweight} kg · see trend` : 'Track it to see your trend'}
            </span>
          </button>
          <button onClick={() => navigate('/weight', { state: { log: true } })} className="btn-secondary shrink-0 text-sm">
            Log weight
          </button>
        </div>
        <button onClick={() => navigate('/dashboard')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-ink2">Plans</span>
            <span className="block break-words font-semibold text-ink">
              {active ? active.name : 'Splits and routines'}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
      </section>

      <BottomNav />
    </div>
  )
}

// Další trénink: název dne velkým písmem, první cviky s tím, co se zvedalo
// minule, a jedno tlačítko. Čísla jsou skutečná (z posledního tréninku);
// u cviku bez historie se ukáže plán sérií.
function NextUp({ routine, prev, onStart }) {
  const groups = [...new Set(routine.exercises.map((e) => e.muscle_group).filter(Boolean))]
  const shown = routine.exercises.slice(0, 3)
  const more = routine.exercises.length - shown.length
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-semibold text-ink2">
        {/* Barva dne jako tečka u popisku — poznávací znak, ne výzdoba. */}
        {routine.accent && (
          <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: routineTint(routine.accent, 1) }} />
        )}
        Next up
      </p>
      <h1 className="mt-1 break-words text-6xl uppercase text-ink">{routine.name}</h1>
      <p className="mt-2 text-base text-ink2">
        {routine.exercises.length} {routine.exercises.length === 1 ? 'exercise' : 'exercises'}
        {groups.length ? ` · ${groups.slice(0, 3).join(', ')}` : ''}
      </p>
      <ul className="mt-4">
        {shown.map((e, i) => {
          const top = prev[e.name]?.sets?.[0]
          return (
            <li key={i} className="flex items-baseline justify-between gap-3 border-t border-line py-2">
              <span className="min-w-0 break-words text-base text-ink">{e.name}</span>
              <span className="shrink-0 text-sm text-ink2 tabular-nums">
                {top ? (Number(top.weight) > 0 ? `${top.weight} kg × ${top.reps}` : `${top.reps} reps`) : e.sets ? `${e.sets} sets` : ''}
              </span>
            </li>
          )
        })}
        {more > 0 && (
          <li className="border-t border-line py-2 text-sm text-ink2">
            and {more} more
          </li>
        )}
      </ul>
      <button onClick={onStart} className="btn-primary mt-4 w-full">
        Start {routine.name}
      </button>
    </>
  )
}
