// =============================================================
//  DETAIL CVIKU — všechno o jednom cviku na jedné obrazovce:
//   • osobní rekordy (nejtěžší váha, nejlepší odhad 1RM, objem)
//   • aktuální titul a celý žebříček milníků
//   • historie: co jsi u cviku dělal trénink po tréninku
//
//  Otevírá se klikem na cvik v Milnících (/exercise/:name).
// =============================================================
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listWorkouts, getLiftGoals } from '../lib/backend'
import { epley1RM } from '../lib/xp'
import { ladderProgress } from '../lib/milestones'
import { Ladder, RankEmblem } from '../components/LiftMilestones'
import { ChevronRight, TrophyIcon, DumbbellIcon, ChartIcon } from '../components/icons'

const kg = (n) => (Math.round(n * 10) / 10).toString().replace(/\.0$/, '')

// Ze seznamu tréninků vytáhne jen ty, kde se cvik objevil, a zploští je
// na { date, sets, topWeight, topE1rm, volume }.
function historyFor(workouts, name) {
  const out = []
  for (const w of workouts) {
    const ex = (w.exercises || []).find((e) => e.name === name)
    if (!ex) continue
    const sets = (ex.sets || []).filter((s) => !s.is_warmup && (Number(s.reps) || 0) > 0)
    if (!sets.length) continue
    let topWeight = 0
    let topE1rm = 0
    let volume = 0
    let bestSet = null
    for (const s of sets) {
      const weight = Number(s.weight) || 0
      const reps = Number(s.reps) || 0
      const e = epley1RM(weight, reps)
      volume += weight * reps
      if (weight > topWeight) topWeight = weight
      if (e > topE1rm) {
        topE1rm = e
        bestSet = { weight, reps }
      }
    }
    out.push({ date: w.finished_at, workout: w.id, sets, topWeight, topE1rm, volume, bestSet })
  }
  return out // nejnovější první (listWorkouts už řadí)
}

export default function ExerciseDetail() {
  const { name: raw } = useParams()
  const name = decodeURIComponent(raw || '')
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [workouts, setWorkouts] = useState([])
  const [goal, setGoal] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    Promise.all([listWorkouts(userId), getLiftGoals(userId)]).then(([w, goals]) => {
      setWorkouts(w.data || [])
      setGoal((goals || []).find((g) => g.exercise === name) || null)
      setLoading(false)
    })
  }, [userId, name])

  const sessions = useMemo(() => historyFor(workouts, name), [workouts, name])

  // Osobní rekordy.
  const pb = useMemo(() => {
    let weight = 0
    let e1rm = 0
    let bestSet = null
    let volume = 0
    let weightDate = null
    let e1rmDate = null
    for (const s of sessions) {
      if (s.topWeight > weight) {
        weight = s.topWeight
        weightDate = s.date
      }
      if (s.topE1rm > e1rm) {
        e1rm = s.topE1rm
        bestSet = s.bestSet
        e1rmDate = s.date
      }
      if (s.volume > volume) volume = s.volume
    }
    return { weight, weightDate, e1rm, e1rmDate, bestSet, volume, sessions: sessions.length }
  }, [sessions])

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>

  const progress = goal ? ladderProgress(goal, pb.weight) : null

  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
      <header className="animate-fade-up">
        <button
          onClick={() => navigate(-1)}
          className="mb-3 flex items-center gap-1 text-sm text-gray-400 active:scale-95"
        >
          <ChevronRight size={16} className="rotate-180" /> back
        </button>
        <h1 className="text-2xl font-black leading-tight tracking-tight text-white">{name}</h1>
        <p className="mt-0.5 text-xs text-gray-500">
          {pb.sessions > 0
            ? `${pb.sessions} session${pb.sessions > 1 ? 's' : ''} logged`
            : 'no sessions logged yet'}
        </p>
      </header>

      {/* ---- Osobní rekordy ---- */}
      <section className="card p-5 animate-fade-up">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">
          Personal best
        </p>

        <div className="mt-3 flex items-end gap-4">
          <div>
            <p className="text-4xl font-black leading-none tabular-nums text-white">
              {pb.weight ? kg(pb.weight) : '—'}
              <span className="ml-1 text-lg font-bold text-gray-500">kg</span>
            </p>
            <p className="mt-1 text-[11px] text-gray-500">
              {pb.weightDate ? new Date(pb.weightDate).toLocaleDateString('en') : 'lift it once'}
            </p>
          </div>
          {progress?.current && (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-right text-xs font-black tracking-[0.08em] text-white">
                {progress.current.title}
              </span>
              <RankEmblem tier={progress.current} size={48} />
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4">
          <Metric
            icon={<TrophyIcon size={14} />}
            label="best set"
            value={pb.bestSet ? `${kg(pb.bestSet.weight)}×${pb.bestSet.reps}` : '—'}
          />
          <Metric
            icon={<ChartIcon size={14} />}
            label="est. 1RM"
            value={pb.e1rm ? `${kg(pb.e1rm)} kg` : '—'}
          />
          <Metric
            icon={<DumbbellIcon size={14} />}
            label="best volume"
            value={pb.volume ? `${Math.round(pb.volume)} kg` : '—'}
          />
        </div>
      </section>

      {/* ---- Milníky ---- */}
      {progress ? (
        <section className="card animate-fade-up" style={{ animationDelay: '60ms' }}>
          <div className="flex items-baseline justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">
              Ladder
            </p>
            <p className="text-[11px] text-gray-500">
              {progress.clearedCount}/{progress.total} claimed · goal {goal.goalWeight} kg
            </p>
          </div>

          {progress.next && (
            <p className="mt-2 text-sm text-gray-300">
              <span className="font-black tabular-nums text-white">{progress.toGo} kg</span> to the{' '}
              {progress.next.weight} kg step
              {progress.nextRank && (
                <span className="block text-xs text-gray-500">
                  {progress.toRank} kg more to{' '}
                  <span className="font-black tracking-wide" style={{ color: progress.nextRank.color }}>
                    {progress.nextRank.title}
                  </span>
                </span>
              )}
            </p>
          )}

          <Ladder ladder={progress.ladder} best={progress.best} next={progress.next} />
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-4 text-center text-xs text-gray-500 animate-fade-up">
          No goal set for this lift yet — add one in Stats → Strength to unlock its ladder.
        </p>
      )}

      {/* ---- Historie ---- */}
      {sessions.length > 0 && (
        <section className="space-y-2 animate-fade-up" style={{ animationDelay: '120ms' }}>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">
            Session history
          </p>
          {sessions.map((s, i) => {
            const prev = sessions[i + 1]
            const delta = prev ? s.topE1rm - prev.topE1rm : 0
            return (
              <button
                key={`${s.workout}-${s.date}`}
                onClick={() => navigate(`/history/${s.workout}`)}
                className="card flex w-full items-center gap-3 text-left active:scale-[0.98]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">
                    {s.sets.map((x) => `${kg(x.weight)}×${x.reps}`).join('  ·  ')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    {new Date(s.date).toLocaleDateString('en')} · {Math.round(s.volume)} kg total
                  </p>
                </div>
                {prev && (
                  <span
                    className="shrink-0 text-xs font-bold tabular-nums"
                    style={{ color: delta > 0.5 ? '#22c55e' : delta < -0.5 ? '#ef4444' : '#9ca3af' }}
                  >
                    {delta > 0.5 ? '▲' : delta < -0.5 ? '▼' : '='}
                  </span>
                )}
              </button>
            )
          })}
        </section>
      )}
    </div>
  )
}

function Metric({ icon, label, value }) {
  return (
    <div>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-gray-500">
        {icon}
        {label}
      </p>
      <p className="mt-0.5 text-sm font-bold tabular-nums text-white">{value}</p>
    </div>
  )
}
