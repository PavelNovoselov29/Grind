// Úvodní obrazovka — první, co člověk po zapnutí vidí. Celoobrazovková,
// bez spodní lišty. Stavěná podle toho, jak to dělají Hevy, Strong a
// LiftOff: pozdrav s rankem → týden a streak → HLAVNÍ AKCE „další trénink"
// jedním ťuknutím → pár čísel → poslední trénink → vstup do celého Tréninku.
// Dřív tu byla jen obří dlaždice „Training", která vedla na další
// obrazovku — půl displeje na to, aby řekla „jdi jinam".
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
} from '../lib/backend'
import { DEFAULT_ROUTINES, onAccentText, routineTint } from '../lib/routines'
import { fmtDay } from '../lib/dates'
import { pickNextRoutine } from '../lib/splits'
import { isOwner } from '../lib/owner'
import { getRank } from '../lib/ranks'
import { useTapLaunch } from '../lib/useTapLaunch'
import { useCountUp } from '../lib/useCountUp'
import RankBadge from '../components/RankBadge'
import { RoutineGlyph } from '../components/glyphs'
import { haptic } from '../lib/native'
import {
  FlameIcon,
  PlayIcon,
  PlusIcon,
  CheckIcon,
  DumbbellIcon,
  ScaleIcon,
} from '../components/icons'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Dny aktuálního týdne (pondělí–neděle) jako lokální data. Porovnává se
// přes toDateString — přes UTC by se trénink po půlnoci zapsal na včerejšek.
function thisWeek() {
  const now = new Date()
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return DAY_LABELS.map((label, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    return { label, date: d.getDate(), key: d.toDateString(), isToday: d.toDateString() === now.toDateString() }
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
  return fmtDay(iso)
}

export default function Home() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const owner = isOwner(user)
  const [data, setData] = useState(null) // { profile, workouts, splits }

  useEffect(() => {
    if (!userId) return
    Promise.all([getProfile(userId), listWorkouts(userId), listSplits(userId)]).then(([p, w, s]) => {
      const list = w.data || []
      // Počítá se tady, ne v renderu: Date.now() v renderu by dával při
      // každém překreslení jiný výsledek (a lint to právem hlídá).
      const weekAgo = Date.now() - 7 * 86400000
      setData({
        profile: p.data || {},
        workouts: list,
        splits: s.data || [],
        thisWeekCount: list.filter((x) => new Date(x.finished_at) >= weekAgo).length,
      })
    })
  }, [userId])

  const profile = data?.profile || {}
  const workouts = data?.workouts || []
  const rankInfo = getRank(profile.total_xp ?? 0)
  const streak = useCountUp(profile.current_streak ?? 0)
  const toNext = useCountUp(rankInfo.xpToNext)

  const week = thisWeek()
  const trainedDays = new Set(workouts.map((w) => new Date(w.finished_at).toDateString()))
  const thisWeekCount = data?.thisWeekCount ?? 0
  const last = workouts[0]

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

  // Postupný nástup bloků — krátký, ať se dá hned ťuknout.
  const rise = (i) => ({ animation: `fadeUp 0.38s ${i * 60}ms both` })

  return (
    // Výška minus pruh pod hodinkami — ten už odsadil #root, jinak by
    // úvodní obrazovka šla o kousek rolovat.
    <div className="relative mx-auto flex min-h-[calc(100dvh-env(safe-area-inset-top))] max-w-md flex-col gap-5 overflow-hidden px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6">
      {/* Ambientní záře v barvě aktuálního tématu */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: 'rgb(var(--color-accent) / 0.05)' }}
      />

      {/* 1) Pozdrav + mini rank */}
      <header className="relative flex items-center justify-between gap-3" style={rise(0)}>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            {greeting()} · {new Date().toLocaleDateString('en', { weekday: 'long' })}
          </p>
          <h1 className="truncate text-2xl font-extrabold tracking-tight text-gradient">
            {profile.username || user?.username || 'Lifter'}
          </h1>
        </div>
        <button
          onClick={() => navigate('/ranks')}
          className="tap flex shrink-0 items-center gap-2 rounded-full border border-line bg-card py-1 pl-1 pr-3"
          aria-label={`Rank ${rankInfo.current.name}`}
        >
          <RankBadge rank={rankInfo.current} size={34} emblemOnly />
          <span className="text-xs font-bold text-white">{rankInfo.current.name}</span>
        </button>
      </header>

      {/* 2) Týden + streak — vyplní prázdno daty, která appka má */}
      <section className="card edge-light relative" style={rise(1)}>
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-sm font-bold text-white">
            <FlameIcon size={18} className="text-orange-400" />
            <span className="tabular-nums">{streak}</span>
            {(profile.current_streak ?? 0) === 1 ? 'day' : 'days'} streak
          </p>
          <span className="text-xs text-gray-500 tabular-nums">
            {thisWeekCount} this week · best {profile.longest_streak ?? 0}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {week.map((d) => {
            const done = trainedDays.has(d.key)
            return (
              <div key={d.key} className="flex flex-col items-center gap-1">
                <span className={`text-[10px] font-semibold ${d.isToday ? 'text-white' : 'text-gray-500'}`}>
                  {d.label}
                </span>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold min-[360px]:h-9 min-[360px]:w-9 tabular-nums ${
                    done ? 'bg-accent text-bg' : `border border-line ${d.isToday ? 'text-white' : 'text-gray-500'}`
                  } ${d.isToday ? 'ring-2 ring-accent/40 ring-offset-2 ring-offset-card' : ''}`}
                >
                  {done ? <CheckIcon size={16} /> : d.date}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      {/* 3) HRDINA — další trénink jedním ťuknutím */}
      {data && <NextUpCard routine={next} onStart={(r) => navigate('/workout/active', { state: { routine: r } })} onCreate={() => navigate(fillActive || '/split/new')} fillName={fillActive ? active.name : null} style={rise(2)} />}
      {/* 4) Rychlé dlaždice. Data váhy se tu nenačítají — rozcestník se kvůli
          tomu nezpomalí. */}
      <nav className="relative grid grid-cols-3 gap-3" style={rise(3)}>
        <Tile label="Empty workout" onClick={() => navigate('/workout/new')}>
          <PlusIcon size={24} />
        </Tile>
        <Tile label="Weight" onClick={() => navigate('/weight')}>
          <ScaleIcon size={24} />
        </Tile>
        <Tile label="All training" onClick={() => navigate('/dashboard')}>
          <DumbbellIcon size={24} />
        </Tile>
      </nav>

      {/* 5) Rank v barvě tieru + kolik chybí do dalšího */}
      <button
        onClick={() => navigate('/ranks')}
        className="tap tap-soft rank-shine relative flex w-full items-center gap-4 overflow-hidden rounded-2xl border p-4 text-left"
        style={{
          ...rise(4),
          borderColor: `${rankInfo.current.color}66`,
          background: `linear-gradient(135deg, color-mix(in srgb, ${rankInfo.current.color} 46%, rgb(var(--color-bg))), color-mix(in srgb, ${rankInfo.current.color} 16%, rgb(var(--color-bg))) 75%)`,
        }}
      >
        <span className="relative">
          <RankBadge rank={rankInfo.current} size={84} emblemOnly />
        </span>
        <span className="relative block min-w-0 flex-1">
          <span className="block truncate text-xl font-black tracking-tight text-white">{rankInfo.current.name}</span>
          <span className="mt-2.5 block h-2 overflow-hidden rounded-full bg-black/45">
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.max(rankInfo.progress, 3)}%`, background: rankInfo.current.color }}
            />
          </span>
          <span className="mt-1.5 block truncate text-xs text-white/80 tabular-nums">
            {rankInfo.next ? (
              <>
                <span className="font-bold text-white">{toNext.toLocaleString('en')} XP</span> to {rankInfo.next.name}
              </>
            ) : (
              'Top rank'
            )}
          </span>
        </span>
      </button>

      {/* 6) Poslední trénink */}
      {last && (
        <button
          onClick={() => navigate(`/history/${last.id}`)}
          className="card tap tap-soft flex w-full items-center gap-3 text-left"
          style={rise(5)}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <DumbbellIcon size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-white">{last.name}</p>
            <p className="text-xs text-gray-500">
              {relativeDay(last.finished_at)}
              {last.total_volume ? ` · ${Math.round(last.total_volume).toLocaleString('en')} kg` : ''}
            </p>
          </div>
          {last.xp_earned != null && (
            <span className="shrink-0 text-sm font-bold text-gold tabular-nums">+{last.xp_earned} XP</span>
          )}
        </button>
      )}
    </div>
  )
}

function Tile({ label, onClick, children }) {
  return (
    <button onClick={onClick} className="card tap tap-soft flex flex-col items-center gap-2 px-2 py-3.5">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/40 bg-accent/15 text-accent">
        {children}
      </span>
      <span className="text-center text-xs font-semibold leading-tight text-white">{label}</span>
    </button>
  )
}

// Velká karta „Next up" v neonu tématu; barvu dne nesou tečky u cviků.
// Start je jediná plná barevná plocha na obrazovce. Bez splitu nabídne jeho založení.
// fillName: aktivní split existuje, jen nemá cviky → výzva ho doplnit.
function NextUpCard({ routine, onStart, onCreate, fillName, style }) {
  const { launching, launch } = useTapLaunch()
  const accent = null // null = barva tématu (viz routineTint)
  const dayColor = routineTint(routine?.accent, 1)
  const groups = routine ? [...new Set(routine.exercises.map((e) => e.muscle_group))] : []
  const setCount = routine ? routine.exercises.reduce((n, e) => n + (Number(e.sets) || 0), 0) : 0

  return (
    <button
      onClick={() => {
        // Start tréninku má „cvaknout" — stejné střední cuknutí jako odškrtnutí série.
        haptic('medium')
        launch(() => (routine ? onStart(routine) : onCreate()))
      }}
      className={`card tap tap-soft relative w-full overflow-hidden rounded-3xl p-6 text-left shadow-e2 ${
        launching ? 'launching' : ''
      }`}
      style={{
        ...style,
        borderColor: routineTint(accent, 0.6),
        // border-box: přechod začíná už pod rámečkem, jinak se na kraji zopakuje.
        background: `linear-gradient(150deg, ${routineTint(accent, 0.16)}, ${routineTint(accent, 0.02)} 60%) border-box, rgb(var(--color-card))`,
        ...(launching ? { animationDelay: '0ms' } : null),
      }}
    >
      <span
        className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full blur-3xl"
        style={{ background: routineTint(accent, 0.18) }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: routineTint(accent, 1) }}>
            {routine ? 'Next up' : 'Get started'}
          </span>
          <h2
            className={`mt-1 text-4xl font-black leading-tight tracking-tight text-white ${routine ? 'truncate' : ''}`}
          >
            {routine ? routine.name : fillName || 'Build your split'}
          </h2>
          {routine ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                `${routine.exercises.length} ${routine.exercises.length === 1 ? 'exercise' : 'exercises'}`,
                setCount ? `${setCount} ${setCount === 1 ? 'set' : 'sets'}` : null,
                ...groups.filter(Boolean).slice(0, 2).map((g) => g[0].toUpperCase() + g.slice(1)),
              ]
                .filter(Boolean)
                .map((c) => (
                  <span key={c} className="rounded-lg bg-white/10 px-2 py-1 text-xs font-semibold text-gray-100">
                    {c}
                  </span>
                ))}
            </div>
          ) : (
            <p className="mt-1 text-sm text-gray-400">
              {fillName ? 'This split has no exercises yet' : 'Name it, pick your days and exercises'}
            </p>
          )}
        </div>
        {/* Ikona dne (ruka u Upper, noha u Lower, ikona vlastního splitu).
            Bez splitu ji vynecháme — nadpis „Build your split" potřebuje
            celou šířku, jinak se uřízne. */}
        {routine && (
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border"
            style={{ borderColor: routineTint(accent, 0.5), background: routineTint(accent, 0.2) }}
          >
            {!routine.emoji || routine.emoji === 'barbell' ? (
              <DumbbellIcon size={32} className="text-accent" />
            ) : (
              <RoutineGlyph value={routine.emoji} size={34} />
            )}
          </span>
        )}
      </div>

      {/* Náhled prvních cviků — jako rutina v Hevy: hned vidíš, co tě čeká. */}
      {routine && (
        <ul className="relative mt-4 space-y-1.5">
          {routine.exercises.slice(0, 3).map((e, i) => (
            <li key={`${e.name}-${i}`} className="flex items-center gap-2.5 text-sm text-gray-300">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: dayColor }}
              />
              <span className="min-w-0 flex-1 truncate">{e.name}</span>
              {e.sets ? (
                <span className="shrink-0 text-xs text-gray-400 tabular-nums">
                  {e.sets} × {e.reps || '–'}
                </span>
              ) : null}
            </li>
          ))}
          {routine.exercises.length > 3 && (
            <li className="pl-4 text-xs text-gray-500">+{routine.exercises.length - 3} more</li>
          )}
        </ul>
      )}
      <span
        className="relative mt-5 flex h-14 items-center justify-center gap-2 rounded-2xl text-lg font-extrabold"
        style={{
          background: 'linear-gradient(120deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
          color: onAccentText(accent),
          boxShadow: `0 10px 28px -8px ${routineTint(accent, 0.75)}`,
        }}
      >
        {routine ? <PlayIcon size={18} /> : <PlusIcon size={18} />}
        {routine ? 'Start workout' : fillName ? 'Add exercises' : 'Make new split'}
      </span>
    </button>
  )
}
