// Detail jednoho tréninku — cviky a jejich série.
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getWorkout, listWorkouts } from '../lib/backend'
import SessionReview from '../components/SessionReview'
import { buildReview } from '../lib/sessionReview'
import { ChevronRight, DumbbellIcon, ClockIcon, TrophyIcon } from '../components/icons'
import { useCountUp } from '../lib/useCountUp'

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

  useEffect(() => {
    if (!userId) return
    // Detail + historie naráz: z historie se počítá rozbor (porovnání se
    // starším tréninkem, stagnace). Bereme jen tréninky STARŠÍ než tenhle,
    // ať se do porovnání nepletou pozdější.
    Promise.all([getWorkout(userId, id), listWorkouts(userId)]).then(([w, all]) => {
      setWorkout(w.data)
      if (w.data) {
        const older = (all.data || []).filter(
          (x) => x.id !== w.data.id && new Date(x.finished_at) < new Date(w.data.finished_at)
        )
        setReview(buildReview({ ...w.data, exercises: normalizeExercises(w.data) }, older))
      }
      setLoading(false)
    })
  }, [userId, id])

  // Narolování souhrnných čísel (hooky voláme vždy, před early returny).
  const volShown = useCountUp(Math.round(workout?.total_volume ?? 0), 900)
  const xpShown = useCountUp(workout?.xp_earned ?? 0)

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>
  if (!workout) return <p className="p-6 text-accent">Workout not found.</p>

  const exercises = normalizeExercises(workout)
  const totalSets = exercises.reduce((n, ex) => n + ex.sets.length, 0)
  const dur = duration(workout)

  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
      <header className="animate-fade-up">
        <button
          onClick={() => navigate('/history')}
          className="mb-3 flex items-center gap-1 text-sm text-gray-400 active:scale-95"
        >
          <ChevronRight size={16} className="rotate-180" /> history
        </button>
        <h1 className="text-3xl font-extrabold tracking-tight text-white">{workout.name}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {new Date(workout.finished_at).toLocaleString('en', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </header>

      {/* Souhrn */}
      <section className="grid grid-cols-3 gap-3 animate-fade-up" style={{ animationDelay: '60ms' }}>
        <Stat icon={<DumbbellIcon size={16} />} value={volShown.toLocaleString('en')} unit="kg" />
        <Stat icon={<ClockIcon size={16} />} value={dur || '—'} unit="" />
        <Stat icon={<TrophyIcon size={16} />} value={`+${xpShown}`} unit="XP" gold />
      </section>

      {review && (
        <div className="animate-fade-up" style={{ animationDelay: '100ms' }}>
          <SessionReview review={review} />
        </div>
      )}

      <p className="text-xs uppercase tracking-wide text-gray-500 animate-fade-up" style={{ animationDelay: '120ms' }}>
        {exercises.length} exercises · {totalSets} sets
      </p>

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
                  top <span className="font-semibold text-white">{top} kg</span>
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
                    {s.is_warmup ? 'W' : j + 1}
                  </span>
                  <span className="flex-1 font-medium text-gray-200">
                    {Number(s.weight)} kg{' '}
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
