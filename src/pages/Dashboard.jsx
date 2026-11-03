// Domovská obrazovka — rank, XP postup, streak, rutiny a rychlý start.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getProfile,
  listWorkouts,
  listRoutines,
  listSplits,
  getNutritionGoal,
  getFoodLog,
  pendingWorkouts,
  OUTBOX_SYNCED,
} from '../lib/backend'
import { useAuth } from '../context/AuthContext'
import { getRank } from '../lib/ranks'
import { isOwner } from '../lib/owner'
import { nextSplitDay } from '../lib/splits'
import RankBadge from '../components/RankBadge'
import XpProgressBar from '../components/XpProgressBar'
import { useCountUp } from '../lib/useCountUp'
import { useTapLaunch } from '../lib/useTapLaunch'
import { Gl } from '../components/glyphs'
import {
  PlayIcon,
  FlameIcon,
  DumbbellIcon,
  ChevronRight,
  TrophyIcon,
  ChartIcon,
  PlusIcon,
} from '../components/icons'

export default function Dashboard() {
  const { user, isGuest } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [workouts, setWorkouts] = useState([])
  const [routines, setRoutines] = useState({ defaults: [], custom: [] })
  const [splits, setSplits] = useState([])
  const [nutrition, setNutrition] = useState(null) // { kcal, goal }
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Zvedne se, když fronta odeslala trénink → načíst znovu (XP, historie).
  const [synced, setSynced] = useState(0)

  useEffect(() => {
    const onSynced = () => setSynced((n) => n + 1)
    window.addEventListener(OUTBOX_SYNCED, onSynced)
    return () => window.removeEventListener(OUTBOX_SYNCED, onSynced)
  }, [])

  useEffect(() => {
    if (!userId) return
    Promise.all([
      getProfile(userId),
      listWorkouts(userId),
      listRoutines(userId),
      getNutritionGoal(userId),
      getFoodLog(userId),
      listSplits(userId),
    ]).then(([p, w, r, g, f, s]) => {
      setSplits(s.data || [])
      // Bez profilu se dá pořád cvičit — split je v appce napevno. Dřív
      // chyba zablokovala celou obrazovku a při výpadku serveru nešlo
      // začít trénink vůbec.
      if (p.error) setError('Server is offline — you can still train, the workout uploads later.')
      else {
        setProfile(p.data)
        setError('')
      }
      setWorkouts(w.data || [])
      setRoutines(r.data || { defaults: [], custom: [] })
      // Dnešní snědené kalorie vs. cíl (jen když je cíl nastavený).
      if (g.data) {
        const t = new Date()
        const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
        const kcal = (f.data || [])
          .filter((x) => x.date === today)
          .reduce((s, x) => s + (x.kcal || 0), 0)
        setNutrition({ kcal, goal: g.data.calories })
      }
      setLoading(false)
    })
  }, [userId, synced])

  const streak = useCountUp(profile?.current_streak ?? 0)

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>

  // Tréninky uložené v telefonu, které ještě nedošly na server.
  const pending = pendingWorkouts(userId).length

  const rankInfo = getRank(profile?.total_xp ?? 0)

  const weekAgo = Date.now() - 7 * 86400000
  const thisWeek = workouts.filter((w) => new Date(w.finished_at) >= weekAgo).length
  const recent = workouts.slice(0, 3)

  // Upper / Lower je Pavlův osobní plán (série do selhání v rozsahu 4–8),
  // ne obecný program — ostatní si skládají vlastní split níž.
  const split = isOwner(user) ? routines.defaults || [] : []
  const custom = routines.custom || []

  // Který den je na řadě: podíváme se, co bylo naposledy odcvičené, a
  // nabídneme ten druhý. Bez historie navrhneme první den splitu.
  const lastSplitName = workouts.find((w) => split.some((r) => r.name === w.name))?.name
  const nextUp = lastSplitName
    ? split.find((r) => r.name !== lastSplitName)?.name || split[0]?.name
    : split[0]?.name

  function startRoutine(routine) {
    navigate('/workout/active', { state: { routine } })
  }

  // Pomocník pro postupný nástup sekcí.
  const delay = (i) => ({ animationDelay: `${i * 60}ms` })

  return (
    <div className="mx-auto max-w-md space-y-6 p-5 pt-7">
      <header className="flex items-center justify-between animate-fade-up">
        <div>
          <p className="text-sm text-gray-500">Welcome back,</p>
          <h1 className="text-3xl font-extrabold tracking-tight">
            <span className="text-gradient">{profile?.username || 'lifter'}</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-2 text-sm font-bold text-white tabular-nums">
          <FlameIcon size={16} className="text-orange-400" />
          {streak}
        </div>
      </header>

      {isGuest && (
        <div className="-mt-2 rounded-xl border border-line bg-card/60 px-4 py-2.5 text-xs text-gray-400 animate-fade-up">
          <Gl name="eye" size={14} /> Browsing as guest — your data is stored in this browser.
        </div>
      )}

      {(error || pending > 0) && (
        <div className="-mt-2 rounded-xl border border-line bg-card px-4 py-2.5 text-xs text-gray-400 animate-fade-up">
          {error && <p>{error}</p>}
          {pending > 0 && (
            <p className={error ? 'mt-1' : ''}>
              {pending === 1 ? '1 workout' : `${pending} workouts`} saved on this phone, waiting to upload.
            </p>
          )}
        </div>
      )}

      {/* HERO — rank karta s rotující aurou (klik → galerie ranků) */}
      <section
        onClick={() => navigate('/ranks')}
        className="tap tap-soft relative cursor-pointer overflow-hidden rounded-3xl border p-7 animate-fade-up edge-light"
        style={{
          ...delay(1),
          borderColor: `${rankInfo.current.color}44`,
          background: `radial-gradient(130% 120% at 50% -10%, ${rankInfo.current.color}2e, rgb(var(--color-card)) 65%)`,
        }}
      >
        <div className="aura" style={{ filter: 'blur(20px)' }} />
        <div className="relative flex flex-col items-center">
          <RankBadge rank={rankInfo.current} size="lg" />
          <div className="mt-6 w-full">
            <XpProgressBar rankInfo={rankInfo} />
          </div>
        </div>
      </section>

      {/* SPLIT — hlavní obsah obrazovky. Dva dny, nic víc; appka má vést
          uživatele k tréninku, ne ho nechat vybírat z deseti plánů. */}
      {split.length > 0 && (
        <section className="space-y-3 animate-fade-up" style={delay(2)}>
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-extrabold tracking-tight text-white">Your split</h2>
            <span className="text-xs text-gray-500">alternate every session</span>
          </div>

          {split.map((r, i) => (
            <SplitCard
              key={r.id}
              routine={r}
              isNext={r.name === nextUp}
              onStart={() => startRoutine(r)}
              style={delay(3 + i)}
            />
          ))}
        </section>
      )}

      {/* Vlastní splity — každý má svou barvu a dny jdou dokola. */}
      {splits.map((s) => {
        const next = nextSplitDay(s, workouts)
        return (
          <section key={s.id} className="space-y-3 animate-fade-up" style={delay(2)}>
            <div className="flex items-center gap-2.5">
              <Gl name={s.icon} size={24} />
              <h2 className="min-w-0 flex-1 truncate text-lg font-extrabold tracking-tight text-white">
                {s.name}
              </h2>
              <button
                onClick={() => navigate(`/split/${s.id}`)}
                className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-gray-300 active:scale-95"
              >
                Edit
              </button>
            </div>
            {s.days
              .filter((d) => d.exercises.length)
              .map((d, i) => {
                const routine = { ...d, id: `${s.id}-${d.id}`, accent: s.accent }
                return (
                  <SplitCard
                    key={routine.id}
                    routine={routine}
                    isNext={s.days.length > 1 && d.id === next}
                    onStart={() => startRoutine(routine)}
                    style={delay(3 + i)}
                  />
                )
              })}
          </section>
        )
      })}

      {/* Vlastní split — bez žádného splitu je to hlavní výzva obrazovky,
          jinak jen nenápadná cesta k dalšímu. */}
      {split.length === 0 && splits.length === 0 ? (
        <button
          onClick={() => navigate('/split/new')}
          className="card tap tap-soft edge-light flex w-full flex-col items-center gap-2 py-8 text-center animate-fade-up"
          style={delay(2)}
        >
          <span
            className="flex h-14 w-14 items-center justify-center rounded-2xl text-bg"
            style={{
              backgroundImage:
                'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
            }}
          >
            <PlusIcon size={28} />
          </span>
          <span className="mt-1 text-xl font-extrabold text-white">Make my own split</span>
          <span className="max-w-[16rem] text-xs text-gray-400">
            Your own days and exercises — name it, pick a color, make it yours.
          </span>
        </button>
      ) : (
        <button
          onClick={() => navigate('/split/new')}
          className="tap flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3 text-sm font-semibold text-gray-300 animate-fade-up"
          style={delay(4)}
        >
          <PlusIcon size={16} />
          Make my own split
        </button>
      )}

      {/* Sekundární cesta — prázdný trénink pro toho, kdo chce vlastní výběr. */}
      <button
        onClick={() => navigate('/workout/new')}
        className="tap flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-card/60 py-3 text-sm font-semibold text-gray-300 animate-fade-up"
        style={delay(5)}
      >
        <PlayIcon size={16} />
        Start an empty workout
      </button>

      {/* Rychlé statistiky */}
      <section className="grid grid-cols-2 gap-3 animate-fade-up" style={delay(3)}>
        <MiniStat icon={<DumbbellIcon size={18} />} label="Total workouts" value={workouts.length} />
        <MiniStat icon={<ChartIcon size={18} />} label="This week" value={thisWeek} />
      </section>

      {/* Výživa dnes */}
      <button
        onClick={() => navigate('/nutrition')}
        className="card tap tap-soft w-full text-left animate-fade-up"
        style={delay(3)}
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Nutrition today</span>
          {nutrition ? (
            <span className="text-xs text-gray-400">
              <span className="font-bold text-white">{nutrition.kcal}</span> / {nutrition.goal} kcal
            </span>
          ) : (
            <span className="flex items-center gap-0.5 text-xs text-gray-400">
              set up <ChevronRight size={13} />
            </span>
          )}
        </div>
        {nutrition && (
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, nutrition.goal ? (nutrition.kcal / nutrition.goal) * 100 : 0)}%`,
                background:
                  nutrition.kcal > nutrition.goal ? '#ef4444' : 'rgb(var(--color-accent))',
              }}
            />
          </div>
        )}
      </button>

      {/* Vlastní rutiny — jen když si nějakou uživatel uložil. */}
      {custom.length > 0 && (
        <section className="space-y-3 animate-fade-up" style={delay(5)}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
            Your routines
          </h2>
          <div className="stagger grid grid-cols-2 gap-3">
            {custom.map((r) => (
              <button
                key={r.id}
                onClick={() => startRoutine(r)}
                className="card tap tap-soft text-left"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-accent">
                  <DumbbellIcon size={18} />
                </span>
                <p className="mt-3 font-bold text-white">{r.name}</p>
                <p className="text-xs text-gray-500">{r.exercises.length} exercises</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Poslední tréninky */}
      {recent.length > 0 && (
        <section className="space-y-3 animate-fade-up" style={delay(5)}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
              Recent workouts
            </h2>
            <button
              onClick={() => navigate('/history')}
              className="flex items-center gap-0.5 text-xs text-gray-400 active:scale-95"
            >
              all <ChevronRight size={14} />
            </button>
          </div>
          <div className="stagger space-y-3">
          {recent.map((w) => (
            <button
              key={w.id}
              onClick={() => navigate(`/history/${w.id}`)}
              className="card tap tap-soft flex w-full items-center gap-3 text-left"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-gold">
                <TrophyIcon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{w.name}</p>
                <p className="text-xs text-gray-500">
                  {new Date(w.finished_at).toLocaleDateString('en')}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-gold">+{w.xp_earned} XP</span>
            </button>
          ))}
          </div>
        </section>
      )}
    </div>
  )
}

// Velká karta jednoho dne splitu (Upper / Lower) — hlavní prvek dashboardu.
// Ukazuje, co se bude dělat (partie), kolik toho je, a který den je na řadě.
function SplitCard({ routine, isNext, onStart, style }) {
  const accent = routine.accent || 'rgb(var(--color-accent))'
  // Tap → karta se stlačí, z play buttonu vyjede vlna, teprve pak trénink.
  const { launching, launch } = useTapLaunch()
  // Partie v pořadí, jak se objevují v tréninku (bez duplicit).
  const groups = [...new Set(routine.exercises.map((e) => e.muscle_group))]
  // Série a cílové opakování bereme z první položky — v rámci dne jsou stejné.
  const sets = routine.exercises[0]?.sets
  const reps = routine.exercises[0]?.reps

  return (
    <button
      onClick={() => launch(onStart)}
      style={{
        ...style,
        borderColor: `${accent}55`,
        // `style` nese animationDelay z postupného nástupu karet. Ten platí
        // pro JAKOUKOLI animaci na prvku — takže by se o stejnou dobu opozdil
        // i zážeh a stihl by se sotva rozjet, než obrazovka odskočí.
        ...(launching ? { animationDelay: '0ms' } : null),
      }}
      className={`card tap tap-soft relative w-full overflow-hidden p-5 text-left animate-fade-up ${
        launching ? 'launching' : ''
      }`}
    >
      {/* Zážeh — vlna v barvě dne vyjede z play buttonu přes celou kartu.
          Vychází přesně z jeho místa (vpravo, na výšku první řádky). */}
      {launching && (
        <span
          className="ignite pointer-events-none absolute h-11 w-11 rounded-full"
          style={{ background: accent, right: '1.25rem', top: '1.625rem' }}
        />
      )}
      {/* Barevná záře v pozadí — dává kartě váhu, ale nekřičí. */}
      <span
        className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full blur-3xl"
        style={{ background: accent, opacity: 0.22 }}
      />

      <div className="relative flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-2xl font-extrabold leading-none tracking-tight text-white">
              {routine.name}
            </h3>
            {isNext && (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                style={{ background: `${accent}26`, color: accent }}
              >
                next up
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-gray-400">
            {routine.exercises.length} exercises
            {sets ? ` · ${sets} sets` : ''}
            {reps ? ` · ${reps} reps` : ''}
          </p>
        </div>

        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-bg transition-all duration-300 ease-out"
          style={{
            background: accent,
            boxShadow: launching
              ? `0 0 0 6px ${accent}33, 0 10px 30px -6px ${accent}`
              : `0 10px 24px -10px ${accent}`,
            transform: launching ? 'scale(1.12)' : 'none',
          }}
        >
          <PlayIcon size={20} />
        </span>
      </div>

      {/* Partie, které den pokrývá. */}
      <div className="relative mt-4 flex flex-wrap gap-1.5">
        {groups.map((g) => (
          <span
            key={g}
            className="rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize text-gray-300"
            style={{ borderColor: `${accent}33`, background: `${accent}12` }}
          >
            {g}
          </span>
        ))}
      </div>

      {routine.note && (
        <p className="relative mt-3 text-[11px] leading-tight text-gray-500">{routine.note}</p>
      )}
    </button>
  )
}

function MiniStat({ icon, label, value }) {
  const shown = useCountUp(value)
  return (
    <div className="card flex items-center gap-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-accent">
        {icon}
      </span>
      <div>
        <p className="text-xl font-bold leading-none text-white tabular-nums">{shown}</p>
        <p className="mt-1 text-xs text-gray-500">{label}</p>
      </div>
    </div>
  )
}
