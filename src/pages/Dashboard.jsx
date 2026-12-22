// Plány — aktivní split a jeho dny, rutiny, správa splitů.
// Úvod (Home) odpovídá na „co dnes"; tahle obrazovka na „co všechno mám
// v plánu a chci spustit něco jiného". Proto je nahoře split se dny a rank
// je jen řádek dole: dřív zabírala karta ranku celou první obrazovku a ke
// dnům se muselo rolovat.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getProfile,
  listWorkouts,
  listRoutines,
  listSplits,
  pendingWorkouts,
  rejectedWorkouts,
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
import { routineTint } from '../lib/routines'
import { haptic } from '../lib/native'
import ConfirmSheet from '../components/ConfirmSheet'
import ActionSheet from '../components/ActionSheet'
import RankBadge from '../components/RankBadge'
import { PlayIcon, ChevronRight, CheckIcon, MoreIcon } from '../components/icons'

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// Co je uvnitř dne / rutiny: pár prvních názvů a kolik jich zbývá. Celý
// seznam by u sedmi cviků udělal z řádku odstavec.
function exerciseSummary(exercises, max = 4) {
  const names = exercises.slice(0, max).map((e) => e.name)
  const more = exercises.length - names.length
  return names.join(', ') + (more > 0 ? ` and ${more} more` : '')
}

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
  const [menuFor, setMenuFor] = useState(null) // split, pro který je otevřená nabídka „⋯"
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
      if (p.error) setError('Server is offline. You can still train, the workout uploads later.')
      else {
        setProfile(p.data)
        setError('')
      }
      setWorkouts(w.data || [])
      setRoutines(r.data || { defaults: [], custom: [] })
      setLoading(false)
    })
  }, [userId, synced])

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-4 pt-6">
        <h1 className="screen-title">Plans</h1>
        <p className="mt-1 text-sm text-ink2">Loading…</p>
      </div>
    )
  }

  // Tréninky uložené v telefonu, které ještě nedošly na server.
  const pending = pendingWorkouts(userId).length
  const rejected = rejectedWorkouts(userId).length

  const rankInfo = getRank(profile?.total_xp ?? 0)
  const streak = profile?.current_streak ?? 0

  const weekAgo = Date.now() - 7 * 86400000
  const thisWeek = workouts.filter((w) => new Date(w.finished_at) >= weekAgo).length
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

  // Start je jedno ťuknutí a hned: dřív tu byla 300ms animace „zážehu",
  // která přechod jen zdržovala.
  function startRoutine(routine) {
    haptic('medium')
    navigate('/workout/active', { state: { routine } })
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-6">
      <h1 className="screen-title">Plans</h1>
      {/* Souhrn (celkem, týden, série) jednou větou — dřív dvě karty s ikonou. */}
      <p className="mt-1 text-sm text-ink2 tabular-nums">
        {workouts.length === 0
          ? 'No workouts logged yet'
          : `${plural(workouts.length, 'workout')} · ${thisWeek} in the last 7 days`}
        {streak > 1 ? ` · ${streak}-day streak` : ''}
      </p>

      {isGuest && (
        <p className="mt-4 rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink2">
          Browsing as guest. Your data is stored on this device only.
        </p>
      )}

      {rejected > 0 && (
        <p className="mt-4 rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink" role="status">
          {rejected === 1 ? '1 workout was' : `${rejected} workouts were`} not accepted by the server and{' '}
          {rejected === 1 ? 'is' : 'are'} kept on this phone. Export your data in Profile → Settings to save a copy.
        </p>
      )}

      {(error || pending > 0) && (
        <div className="mt-4 rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink2" role="status">
          {error && <p>{error}</p>}
          {pending > 0 && (
            <p className={error ? 'mt-1' : ''}>
              {pending === 1 ? '1 workout' : `${pending} workouts`} saved on this phone, waiting to upload.
            </p>
          )}
        </div>
      )}

      {notice && (
        <p className="mt-4 rounded-xl border border-line bg-card px-4 py-3 text-sm text-danger" role="alert">
          {notice}
        </p>
      )}

      {/* AKTIVNÍ SPLIT — hlavní obsah obrazovky. Jen jeden plán, jeho dny
          a který je na řadě; appka má vést k tréninku, ne k vybírání. */}
      {active ? (
        <section className="mt-6" aria-label="Active split">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink2">Active split</p>
              <h2 className="sec-title flex items-center gap-2">
                {/* Barva splitu jako tečka — poznávací znak, ne výzdoba. */}
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ background: routineTint(active.accent, 1) }}
                />
                <span className="min-w-0 break-words">{active.name}</span>
              </h2>
            </div>
            <button onClick={() => editSplit(active)} className="btn-secondary shrink-0 text-sm">
              Edit split
            </button>
          </div>

          {activeDays.length ? (
            <div className="card mt-3 py-0">
              {activeDays.map((d) => {
                const routine = dayRoutine(active, d)
                return (
                  <StartRow
                    key={routine.id}
                    routine={routine}
                    isNext={activeDays.length > 1 && d.id === nextDayId}
                    onStart={() => startRoutine(routine)}
                  />
                )
              })}
            </div>
          ) : (
            <div className="card mt-3">
              <p className="font-semibold text-ink">No exercises in this split yet</p>
              <p className="mt-1 text-sm text-ink2">Add exercises to its days and they show up here, ready to start.</p>
              <button onClick={() => editSplit(active)} className="btn-primary mt-4 w-full">
                Add exercises
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="mt-6">
          <h2 className="sec-title">No split yet</h2>
          <p className="mt-1 text-sm text-ink2">
            Name your training days and pick exercises once. After that, starting a workout is one tap.
          </p>
          <button onClick={() => navigate('/split/new')} className="btn-primary mt-4 w-full">
            Create a split
          </button>
          {canRestore && everySplit.length === 0 && (
            <button onClick={restoreBuiltin} className="btn-text mt-2 w-full">
              Bring back Upper / Lower
            </button>
          )}
        </section>
      )}

      {/* Sekundární cesta — prázdný trénink pro toho, kdo chce vlastní výběr. */}
      <button onClick={() => navigate('/workout/new')} className="btn-secondary mt-3 w-full">
        Start an empty workout
      </button>

      {/* Vlastní rutiny — jen když si nějakou uživatel uložil. */}
      {custom.length > 0 && (
        <section className="mt-8">
          <h2 className="sec-title">Your routines</h2>
          <div className="card mt-3 py-0">
            {custom.map((r) => (
              <StartRow key={r.id} routine={r} onStart={() => startRoutine(r)} />
            ))}
          </div>
        </section>
      )}

      {/* SPRÁVA SPLITŮ — přehled všech, přepnutí aktivního; úprava a smazání
          jsou v nabídce „⋯", ať koš neleží vedle často mačkaného tlačítka. */}
      {everySplit.length > 0 && (
        <section className="mt-8">
          <h2 className="sec-title">Your splits</h2>
          <div className="mt-1">
            {everySplit.map((s) => {
              const isActive = !!active && String(s.id) === String(active.id)
              const exCount = s.days.reduce((n, d) => n + (d.exercises?.length || 0), 0)
              return (
                <div key={s.id} className="row">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: routineTint(s.accent, 1) }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold text-ink">{s.name}</p>
                    <p className="text-sm text-ink2">
                      {plural(s.days.length, 'day')} · {plural(exCount, 'exercise')}
                    </p>
                  </div>
                  {isActive ? (
                    <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-ink">
                      <CheckIcon size={16} /> Active
                    </span>
                  ) : (
                    <button
                      onClick={() => chooseSplit(s)}
                      className="btn-secondary shrink-0 text-sm"
                      aria-label={`Use ${s.name}`}
                    >
                      Use
                    </button>
                  )}
                  <button onClick={() => setMenuFor(s)} className="btn-icon -mr-2" aria-label={`More actions for ${s.name}`}>
                    <MoreIcon size={22} />
                  </button>
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line pt-2">
            <button onClick={() => navigate('/split/new')} className="btn-text -ml-3">
              Create a split
            </button>
            {canRestore && (
              <button onClick={restoreBuiltin} className="btn-text">
                Bring back Upper / Lower
              </button>
            )}
          </div>
        </section>
      )}

      {/* Poslední tréninky. Úvod ukazuje jen ten úplně poslední. */}
      {recent.length > 0 && (
        <section className="mt-8">
          <h2 className="sec-title">Recent workouts</h2>
          <div className="mt-1">
            {recent.map((w) => (
              <button key={w.id} onClick={() => navigate(`/history/${w.id}`)} className="row">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold text-ink">{w.name}</span>
                  <span className="block text-sm text-ink2">
                    {new Date(w.finished_at).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-gold tabular-nums">+{w.xp_earned} XP</span>
                <ChevronRight size={18} className="shrink-0 text-ink3" />
              </button>
            ))}
          </div>
          <div className="border-t border-line pt-2">
            <button onClick={() => navigate('/history')} className="btn-text -ml-3">
              All workouts <ChevronRight size={16} />
            </button>
          </div>
        </section>
      )}

      {/* Rank je odměna, ne úkol: jeden řádek s odkazem do galerie ranků. */}
      <section className="mt-8 border-t border-line">
        <button onClick={() => navigate('/ranks')} className="row">
          <RankBadge rank={rankInfo.current} size={36} glow={false} emblemOnly />
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-ink2">Your rank</span>
            <span className="block break-words font-semibold text-ink">{rankInfo.current.name}</span>
            <span className="block text-sm text-ink2 tabular-nums">
              <span className="text-gold">{rankInfo.totalXp.toLocaleString('en')} XP</span>
              {rankInfo.next
                ? ` · ${rankInfo.xpToNext.toLocaleString('en')} XP to ${rankInfo.next.name}`
                : ' · top rank'}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
      </section>

      {menuFor && (
        <ActionSheet
          title={menuFor.name}
          onClose={() => setMenuFor(null)}
          actions={[
            !(active && String(menuFor.id) === String(active.id)) && {
              label: 'Use this split',
              onSelect: () => chooseSplit(menuFor),
            },
            { label: 'Edit split', onSelect: () => editSplit(menuFor) },
            { label: 'Delete split', danger: true, onSelect: () => setAskDelete(menuFor) },
          ]}
        />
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

// Jeden den splitu nebo rutina: celý řádek je tlačítko, které trénink rovnou
// spustí. Ukazuje, co je uvnitř (počet a první cviky), aby se to nemuselo
// otevírat. Den na řadě nese nápis „Next up" a plné tlačítko — poznat ho jde
// i bez barev.
function StartRow({ routine, isNext, onStart }) {
  const count = routine.exercises.length
  return (
    <button onClick={onStart} className="row" aria-label={`Start ${routine.name}${isNext ? ', next up' : ''}`}>
      <span className="min-w-0 flex-1">
        {isNext && <span className="block text-sm font-bold text-ink">Next up</span>}
        <span className="block break-words font-num text-2xl font-extrabold uppercase leading-none text-ink">
          {routine.name}
        </span>
        <span className="mt-1 block text-pretty break-words text-sm text-ink2">
          {plural(count, 'exercise')}
          {count ? ` · ${exerciseSummary(routine.exercises)}` : ''}
        </span>
        {/* Poznámka dne (třeba „pauzy 3 min") patří k tomu, co je uvnitř. */}
        {routine.note && <span className="mt-1 block break-words text-sm text-ink2">{routine.note}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-bold ${
          isNext ? 'bg-accent text-onAccent' : 'border border-line bg-raised text-ink'
        }`}
      >
        <PlayIcon size={16} /> Start
      </span>
    </button>
  )
}
