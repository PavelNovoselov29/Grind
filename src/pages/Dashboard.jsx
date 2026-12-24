// Domovská obrazovka — rank, XP postup, streak, rutiny a rychlý start.
import { useEffect, useState } from 'react'
import { weekStreak } from '../lib/streak'
import { useNavigate } from 'react-router-dom'
import {
  getProfile,
  listWorkouts,
  listRoutines,
  listSplits,
  pendingWorkouts,
  OUTBOX_SYNCED,
  deleteSplit,
  getSplitPrefs,
  setSplitPrefs,
  setActiveSplit,
  allSplits,
  pickActiveSplit,
} from '../lib/backend'
import { useAuth } from '../context/AuthContext'
import { getRank } from '../lib/ranks'
import { isOwner } from '../lib/owner'
import { nextSplitDay, dayRoutine } from '../lib/splits'
import { onAccentText, routineTint } from '../lib/routines'
import { fmtDay } from '../lib/dates'
import ConfirmSheet from '../components/ConfirmSheet'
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
  PencilIcon,
  TrashIcon,
  CheckIcon,
} from '../components/icons'

export default function Dashboard() {
  const { user, isGuest } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [workouts, setWorkouts] = useState([])
  const [routines, setRoutines] = useState({ defaults: [], custom: [] })
  const [splits, setSplits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Zvedne se, když fronta odeslala trénink → načíst znovu (XP, historie).
  const [synced, setSynced] = useState(0)
  // Volba aktivního splitu (a skrytý Upper/Lower) — jen v telefonu.
  const [prefs, setPrefs] = useState(() => getSplitPrefs(userId))
  const [askDelete, setAskDelete] = useState(null) // split, který se má smazat
  const [notice, setNotice] = useState('')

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
      listSplits(userId),
    ]).then(([p, w, r, s]) => {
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
      setLoading(false)
    })
  }, [userId, synced])

  const weeks = weekStreak(workouts)
  const streak = useCountUp(weeks.current)

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>

  // Tréninky uložené v telefonu, které ještě nedošly na server.
  const pending = pendingWorkouts(userId).length

  const rankInfo = getRank(profile?.total_xp ?? 0)

  const thisWeek = weeks.thisWeek
  const recent = workouts.slice(0, 3)

  // Všechny splity na výběr: Upper/Lower (Pavlův plán, jen majitel, dokud
  // ho nesmaže) + vlastní. Na obrazovce je vždy jen jeden AKTIVNÍ — jeho dny
  // jdou nahoru, ostatní splity jsou v přehledu níž, odkud se dají přepnout.
  const owner = isOwner(user)
  const everySplit = allSplits({ owner, builtinRoutines: routines.defaults || [], splits, prefs })
  const active = pickActiveSplit(everySplit, prefs)
  const activeDays = (active?.days || []).filter((d) => d.exercises?.length)
  const nextDayId = active ? nextSplitDay({ ...active, days: activeDays }, workouts) : null
  const custom = routines.custom || []

  function chooseSplit(s) {
    setActiveSplit(userId, s.id)
    setPrefs(getSplitPrefs(userId))
  }
  function editSplit(s) {
    navigate(s.builtin ? '/split/builtin' : `/split/${s.id}`)
  }
  async function confirmDelete() {
    const s = askDelete
    setAskDelete(null)
    const { error } = await deleteSplit(userId, s.id)
    if (error) {
      setNotice(`Couldn’t delete ${s.name}: ${error.message || 'try again'}`)
      return
    }
    setNotice('')
    if (!s.builtin) setSplits((list) => list.filter((x) => String(x.id) !== String(s.id)))
    setPrefs(getSplitPrefs(userId))
  }
  function restoreBuiltin() {
    // Vrácený Upper/Lower se zařadí na začátek seznamu — bez uložené volby
    // by se z něj tiše stal aktivní split. Současný aktivní proto zapíšeme.
    setSplitPrefs(userId, { builtinHidden: false, activeId: prefs.activeId ?? active?.id ?? null })
    setPrefs(getSplitPrefs(userId))
  }
  // „Bring back" jen když Upper/Lower opravdu chybí — ne vedle jeho převedené
  // kopie (dvě stejné řádky „Upper / Lower" by nešly rozlišit).
  const canRestore =
    owner && prefs.builtinHidden && !splits.some((x) => String(x.id) === String(prefs.convertedId))
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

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
            <span className="text-white">{profile?.username || 'lifter'}</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-2 text-sm font-bold text-white tabular-nums">
          <FlameIcon size={16} className="text-orange-400" />
          {streak} {weeks.current === 1 ? 'week' : 'weeks'}
        </div>
      </header>

      {isGuest && (
        <button
          onClick={() => navigate('/register')}
          className="tap -mt-2 flex w-full items-center gap-3 rounded-xl border border-line bg-card/60 px-4 py-2.5 text-left text-xs text-gray-400 animate-fade-up"
        >
          <span className="flex-1">Your workouts are only on this phone. Create an account to back them up.</span>
          <ChevronRight size={16} className="shrink-0 text-accent" />
        </button>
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
        className="tap tap-soft rank-shine relative cursor-pointer overflow-hidden rounded-3xl border p-7 animate-fade-up"
        style={{
          ...delay(1),
          borderColor: `${rankInfo.current.color}66`,
          background: `linear-gradient(135deg, color-mix(in srgb, ${rankInfo.current.color} 46%, rgb(var(--color-bg))), color-mix(in srgb, ${rankInfo.current.color} 16%, rgb(var(--color-bg))) 75%)`,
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

      {notice && (
        <p className="-mt-2 rounded-xl border border-line bg-card px-4 py-2.5 text-xs text-danger animate-fade-up">
          {notice}
        </p>
      )}

      {/* AKTIVNÍ SPLIT — hlavní obsah obrazovky. Jen jeden plán, jeho dny
          a který je na řadě; appka má vést k tréninku, ne k vybírání. */}
      {active ? (
        <section className="space-y-3 animate-fade-up" style={delay(2)}>
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
              style={{ borderColor: routineTint(active.accent, 0.4), background: routineTint(active.accent, 0.12) }}
            >
              {!active.icon || active.icon === 'barbell' ? (
                <DumbbellIcon size={22} style={{ color: routineTint(active.accent, 1) }} />
              ) : (
                <Gl name={active.icon} size={22} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: routineTint(active.accent, 1) }}
              >
                Your split
              </p>
              <h2 className="truncate text-lg font-extrabold leading-tight tracking-tight text-white">
                {active.name}
              </h2>
            </div>
            <button
              onClick={() => editSplit(active)}
              className="tap flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold text-gray-200"
              aria-label="Change your split"
            >
              <PencilIcon size={13} /> Change<span className="hidden min-[400px]:inline"> your split</span>
            </button>
          </div>

          {activeDays.length ? (
            activeDays.map((d, i) => {
              const routine = dayRoutine(active, d)
              return (
                <SplitCard
                  key={routine.id}
                  routine={routine}
                  isNext={activeDays.length > 1 && d.id === nextDayId}
                  onStart={() => startRoutine(routine)}
                  style={delay(3 + i)}
                />
              )
            })
          ) : (
            <button
              onClick={() => editSplit(active)}
              className="card tap tap-soft flex w-full flex-col items-center gap-1 py-6 text-center"
            >
              <span className="font-bold text-white">No exercises in this split yet</span>
              <span className="text-xs text-gray-400">Tap to add exercises to its days.</span>
            </button>
          )}
        </section>
      ) : (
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
          <span className="mt-1 text-xl font-extrabold text-white">Make new split</span>
          <span className="max-w-[16rem] text-xs text-gray-400">
            Your own days and exercises — name it, pick a color, make it yours.
          </span>
        </button>
      )}

      {canRestore && everySplit.length === 0 && (
        <button
          onClick={restoreBuiltin}
          className="-mt-3 w-full py-2 text-center text-xs text-gray-500 underline-offset-2 hover:underline"
        >
          Bring back Upper / Lower
        </button>
      )}

      {/* SPRÁVA SPLITŮ — přehled všech, přepnutí aktivního, úprava, smazání
          a založení nového. Jedna karta, ať nepřebíjí samotný trénink. */}
      {everySplit.length > 0 && (
        <section className="animate-fade-up" style={delay(4)}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-400">My splits</h2>
          <div className="card divide-y divide-line p-0">
            {everySplit.map((s) => {
              const isActive = !!active && String(s.id) === String(active.id)
              const dayCount = s.days.length
              const exCount = s.days.reduce((n, d) => n + (d.exercises?.length || 0), 0)
              return (
                <div key={s.id} className="flex items-center gap-2 py-3 pl-4 pr-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: routineTint(s.accent, 1) }}
                  />
                  <div className="ml-1 min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">{s.name}</p>
                    <p className="text-[11px] text-gray-500">
                      {plural(dayCount, 'day')} · {plural(exCount, 'exercise')}
                    </p>
                  </div>
                  {isActive ? (
                    <span
                      className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
                      style={{ background: routineTint(s.accent, 0.15), color: routineTint(s.accent, 1) }}
                    >
                      <CheckIcon size={12} /> Active
                    </span>
                  ) : (
                    <button
                      onClick={() => chooseSplit(s)}
                      className="tap min-h-[32px] rounded-full border border-line px-3.5 text-[11px] font-semibold text-gray-200"
                    >
                      Use
                    </button>
                  )}
                  <button
                    onClick={() => editSplit(s)}
                    className="tap flex h-9 w-9 items-center justify-center rounded-lg text-gray-400"
                    aria-label={`Edit ${s.name}`}
                  >
                    <PencilIcon size={15} />
                  </button>
                  <button
                    onClick={() => setAskDelete(s)}
                    className="tap flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:text-danger"
                    aria-label={`Delete ${s.name}`}
                  >
                    <TrashIcon size={15} />
                  </button>
                </div>
              )
            })}
            <button
              onClick={() => navigate('/split/new')}
              className="tap flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-gray-200"
            >
              <PlusIcon size={16} /> Make new split
            </button>
          </div>
          {canRestore && (
            <button
              onClick={restoreBuiltin}
              className="mt-1 w-full py-2 text-center text-xs text-gray-500 underline-offset-2 hover:underline"
            >
              Bring back Upper / Lower
            </button>
          )}
        </section>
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
                  {fmtDay(w.finished_at)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-gold">+{w.xp_earned} XP</span>
            </button>
          ))}
          </div>
        </section>
      )}

      {askDelete && (
        <ConfirmSheet
          title={`Delete ${askDelete.name}?`}
          note={
            askDelete.builtin
              ? 'Upper / Lower disappears from this phone. Workouts you logged stay in your history, and you can bring it back from this screen.'
              : `${plural(askDelete.days.length, 'day')} and their exercises go away for good. Workouts you logged stay in your history.`
          }
          confirmLabel="Delete split"
          onConfirm={confirmDelete}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </div>
  )
}

// Velká karta jednoho dne splitu (Upper / Lower) — hlavní prvek dashboardu.
// Ukazuje, co se bude dělat (partie), kolik toho je, a který den je na řadě.
function SplitCard({ routine, isNext, onStart, style }) {
  // Karta je černá s neonem tématu; barvu dne nese jen tečka u názvu.
  const accent = routineTint(null, 1)
  const wash = (a) => routineTint(null, a)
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
        borderColor: wash(isNext ? 0.8 : 0.35),
        background: `linear-gradient(110deg, ${wash(isNext ? 0.16 : 0.06)}, ${wash(0.01)} 70%) border-box, rgb(var(--color-card))`,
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
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: routineTint(routine.accent, 1) }} />
            <h3 className="min-w-0 truncate text-2xl font-extrabold leading-tight tracking-tight text-white">
              {routine.name}
            </h3>
            {isNext && (
              <span
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                style={{ background: accent, color: onAccentText(null) }}
              >
                next up
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-gray-400">
            {routine.exercises.length} {routine.exercises.length === 1 ? 'exercise' : 'exercises'}
            {sets ? ` · ${sets} ${sets === 1 ? 'set' : 'sets'}` : ''}
            {reps ? ` · ${reps} reps` : ''}
          </p>
        </div>

        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all duration-300 ease-out"
          style={{
            background: accent,
            color: onAccentText(null),
            boxShadow: launching
              ? `0 0 0 6px ${wash(0.2)}, 0 10px 30px -6px ${accent}`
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
            className="rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize text-gray-200"
            style={{ borderColor: wash(0.35), background: wash(0.14) }}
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
