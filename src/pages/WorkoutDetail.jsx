// Detail jednoho tréninku — cviky a jejich série.
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getWorkout, listWorkouts, renameWorkout, deleteWorkout, updateWorkoutSets, canEditWorkout } from '../lib/backend'
import ConfirmSheet from '../components/ConfirmSheet'
import WorkoutEditor from '../components/WorkoutEditor'
import SessionReview from '../components/SessionReview'
import { buildReview } from '../lib/sessionReview'
import { ChevronRight, PencilIcon, DumbbellIcon, ClockIcon, TrophyIcon } from '../components/icons'
import { setLabel } from '../lib/setEntry'
import { useCountUp } from '../lib/useCountUp'
import { fmtDayTime } from '../lib/dates'
import { getUnit, toUnit, withUnit } from '../lib/units'

// Sjednotí tvar dat z lokálního i online režimu na [{ name, sets }].
function normalizeExercises(workout) {
  if (!workout) return []
  // Lokální režim: workout.exercises = [{ name, sets }]
  if (Array.isArray(workout.exercises)) return workout.exercises
  // Online režim: workout.workout_exercises = [{ exercises:{name}, sets }]
  if (Array.isArray(workout.workout_exercises)) {
    return workout.workout_exercises
      .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
      .map((we) => ({
        name: we.exercises?.name || 'Exercise',
        sets: (we.sets || []).sort((a, b) => a.set_number - b.set_number),
      }))
  }
  return []
}

function duration(w) {
  if (!w.started_at || !w.finished_at) return null
  const min = Math.round((new Date(w.finished_at) - new Date(w.started_at)) / 60000)
  if (min <= 0) return null
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
}

export default function WorkoutDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [workout, setWorkout] = useState(null)
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [editError, setEditError] = useState('')
  const [reloads, setReloads] = useState(0) // po opravě načti trénink znovu

  useEffect(() => {
    if (!userId) return
    // Detail + historie naráz: z historie se počítá rozbor (porovnání se
    // starším tréninkem, stagnace). Bereme jen tréninky STARŠÍ než tenhle,
    // ať se do porovnání nepletou pozdější.
    Promise.all([getWorkout(userId, id), listWorkouts(userId)]).then(([w, all]) => {
      setWorkout(w.data)
      setName(w.data?.name || '')
      if (w.data) {
        const older = (all.data || []).filter(
          (x) => x.id !== w.data.id && new Date(x.finished_at) < new Date(w.data.finished_at)
        )
        // Rozbor je bonus — když spadne, detail tréninku se má ukázat i bez něj.
        try {
          setReview(buildReview({ ...w.data, exercises: normalizeExercises(w.data) }, older))
        } catch {
          setReview(null)
        }
      }
      setLoading(false)
    })
  }, [userId, id, reloads])

  // Narolování souhrnných čísel (hooky voláme vždy, před early returny).
  const volShown = useCountUp(Math.round(workout?.total_volume ?? 0), 900)
  const xpShown = useCountUp(workout?.xp_earned ?? 0)

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>
  if (!workout) return <p className="p-6 text-accent">Workout not found.</p>

  const exercises = normalizeExercises(workout)
  const totalSets = exercises.reduce((n, ex) => n + ex.sets.length, 0)
  const dur = duration(workout)

  async function saveEdit(next) {
    setSaving(true)
    setEditError('')
    const { data, error: err } = await updateWorkoutSets(userId, workout, next)
    setSaving(false)
    if (err) {
      setEditError(err.message)
      return
    }
    setEditing(false)
    // Na serveru dostane opravený trénink nové id.
    if (String(data.id) !== String(id)) navigate(`/history/${data.id}`, { replace: true })
    else setReloads((n) => n + 1)
  }

  if (editing) {
    return (
      <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Edit workout</h1>
          <p className="mt-1 text-sm text-gray-500">
            {workout.name} · {fmtDayTime(workout.finished_at)}
          </p>
        </header>
        <WorkoutEditor
          exercises={exercises}
          saving={saving}
          error={editError}
          onSave={saveEdit}
          onCancel={() => {
            setEditing(false)
            setEditError('')
          }}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
      <header className="animate-fade-up">
        <button
          onClick={() => navigate('/history')}
          className="mb-3 flex items-center gap-1 text-sm text-gray-400 active:scale-95"
        >
          <ChevronRight size={16} className="rotate-180" /> History
        </button>
        {/* Název jde přepsat rovnou tady — žádný zvláštní režim úprav.
            Ukládá se, až když pole opustíš, ať se nepíše do databáze
            na každé písmeno. */}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={async () => {
            const clean = name.trim()
            if (!clean || clean === workout.name) {
              setName(workout.name)
              return
            }
            setSaving(true)
            const { error: err } = await renameWorkout(userId, workout.id, clean)
            setSaving(false)
            if (err) {
              setError(err.message || 'Couldn’t rename the workout.')
              setName(workout.name)
              return
            }
            setError('')
            setWorkout({ ...workout, name: clean })
          }}
          aria-label="Workout name"
          maxLength={80}
          className="w-full bg-transparent text-3xl font-extrabold tracking-tight text-white outline-none focus:text-accent"
        />
        <p className="mt-1 text-sm text-gray-500">
          {fmtDayTime(workout.finished_at)}
          {saving && ' · saving…'}
        </p>
        {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      </header>

      {/* Souhrn */}
      <section className="grid grid-cols-3 gap-3 animate-fade-up" style={{ animationDelay: '60ms' }}>
        <Stat icon={<DumbbellIcon size={16} />} value={Math.round(toUnit(volShown)).toLocaleString('en')} unit={getUnit()} />
        <Stat icon={<ClockIcon size={16} />} value={dur || '—'} unit="" />
        <Stat icon={<TrophyIcon size={16} />} value={`+${xpShown}`} unit="XP" gold />
      </section>

      {review && (
        <div className="animate-fade-up" style={{ animationDelay: '100ms' }}>
          <SessionReview review={review} />
        </div>
      )}

      <div className="flex items-center justify-between animate-fade-up" style={{ animationDelay: '120ms' }}>
        <p className="text-xs uppercase tracking-wide text-gray-500">
          {exercises.length} exercises · {totalSets} sets
        </p>
        {canEditWorkout(workout) && (
          <button
            onClick={() => setEditing(true)}
            className="tap flex min-h-[2.75rem] items-center gap-1.5 rounded-xl border border-line px-4 text-sm font-semibold text-accent"
          >
            <PencilIcon size={15} /> Edit sets
          </button>
        )}
      </div>

      {/* Cviky */}
      {exercises.map((ex, i) => {
        const work = ex.sets.filter((s) => !s.is_warmup)
        const top = Math.max(0, ...work.map((s) => Number(s.weight) || 0))
        return (
          <section
            key={i}
            className="card animate-fade-up"
            style={{ animationDelay: `${160 + i * 50}ms` }}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="font-bold text-white">{ex.name}</h2>
                {ex.note && (
                  <p className="mt-0.5 text-xs italic text-gray-500">„{ex.note}"</p>
                )}
              </div>
              {top > 0 && (
                <span className="shrink-0 text-xs text-gray-500">
                  top <span className="font-semibold text-white">{withUnit(top)}</span>
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {ex.sets.map((s, j) => (
                <div
                  key={j}
                  className="flex items-center gap-3 rounded-lg bg-bg/40 px-2.5 py-2 text-sm"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                      s.is_warmup
                        ? 'border border-line text-gray-500'
                        : 'bg-white/10 text-white'
                    }`}
                  >
                    {setLabel(ex.sets, j)}
                  </span>
                  <span className="flex-1 font-medium text-gray-200">
                    {/* Cvik s vlastní vahou: „0 kg" nic neříká. */}
                    {Number(s.weight) ? withUnit(s.weight) : 'Bodyweight'}{' '}
                    <span className="text-gray-500">× {Number(s.reps)}</span>
                  </span>
                  {s.rir != null && s.rir !== '' && (
                    <span className="rounded-md border border-line px-1.5 py-0.5 text-xs text-gray-400">
                      RIR {s.rir}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )
      })}

      {/* Smazání tréninku — až úplně dole a odděleně, ať se neplete
          s běžnou prací se stránkou. */}
      <div className="pt-4 animate-fade-up" style={{ animationDelay: '160ms' }}>
        <button
          onClick={() => setAskDelete(true)}
          className="tap w-full rounded-xl border border-line/60 py-3 text-sm text-gray-500 transition-colors hover:border-danger/40 hover:text-danger"
        >
          Delete workout
        </button>
        <p className="mt-2 text-center text-[11px] text-gray-600">
          Removes this session and takes its {workout.xp_earned ?? 0} XP back off your total.
        </p>
      </div>

      {askDelete && (
        <ConfirmSheet
          title="Delete this workout?"
          note={`${exercises.length} exercise${exercises.length === 1 ? '' : 's'}, ${totalSets} set${totalSets === 1 ? '' : 's'} and ${workout.xp_earned ?? 0} XP will be gone. Your rank drops accordingly. This cannot be undone.`}
          confirmLabel="Delete"
          cancelLabel="Keep it"
          onConfirm={async () => {
            setAskDelete(false)
            const { error: err } = await deleteWorkout(userId, workout.id)
            if (err) {
              setError(err.message || 'Couldn’t delete the workout.')
              return
            }
            navigate('/history', { replace: true })
          }}
          onCancel={() => setAskDelete(false)}
        />
      )}
    </div>
  )
}

function Stat({ icon, value, unit, gold }) {
  return (
    <div className="card flex flex-col items-center gap-1 py-3 text-center">
      <span className={gold ? 'text-gold' : 'text-accent'}>{icon}</span>
      <p className={`text-base font-bold leading-tight ${gold ? 'text-gold' : 'text-white'}`}>
        {value}
        {unit && <span className="ml-0.5 text-xs font-normal text-gray-500">{unit}</span>}
      </p>
    </div>
  )
}
