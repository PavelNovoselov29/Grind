// =============================================================
//  DETAIL CVIKU — všechno o jednom cviku na jedné obrazovce:
//   • osobní rekordy (nejtěžší váha, nejlepší odhad 1RM, objem)
//   • rank cviku: kde jsi, kolik chybí do dalšího a celý žebříček
//     (u stroje se závažím i nastavení plného zásobníku)
//   • historie: co jsi u cviku dělal trénink po tréninku
//
//  Otevírá se ze Stats → Strength (/exercise/:name).
// =============================================================
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  listWorkouts,
  getBestLifts,
  getExerciseSettings,
  saveExerciseSetting,
  listExercises,
} from '../lib/backend'
import { epley1RM } from '../lib/xp'
import { EXERCISES } from '../lib/exercises'
import { fmtKg, canBeStack, rankInfo } from '../lib/exerciseRanks'
import { ownerStackHint } from '../lib/owner'
import { RankBadge, RankName, RankLadder, StackSheet } from '../components/ExerciseRank'
import { ChevronRight, TrophyIcon, DumbbellIcon, ChartIcon } from '../components/icons'

const kg = (n) => String(Math.round(n * 100) / 100)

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
  const [best, setBest] = useState(0)
  const [setting, setSetting] = useState(null)
  const [meta, setMeta] = useState(() => EXERCISES.find((e) => e.name === name) || null)
  const [editStack, setEditStack] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    Promise.all([listWorkouts(userId), getBestLifts(userId), getExerciseSettings(userId), listExercises()]).then(
      ([w, lifts, settings, lib]) => {
        setWorkouts(w.data || [])
        setBest(Number(lifts?.[name]) || 0)
        setSetting(settings?.[name] || null)
        const m = (lib.data || []).find((e) => e.name === name)
        if (m) setMeta(m)
        setLoading(false)
      }
    )
  }, [userId, name])

  async function saveStack(next) {
    setSetting(next)
    setEditStack(false)
    await saveExerciseSetting(userId, name, next)
  }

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

  // Vlastní cvik bez záznamu v knihovně se bere jako volná váha.
  const ex = meta || { name, equipment: 'barbell' }
  // Rank jde ze stejné „nejlepší váhy" jako v tréninku (respektuje form reset).
  const info = rankInfo(ex, setting, best || pb.weight)
  const prog = info.progress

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
          {prog?.rank && (
            <div className="ml-auto flex items-center gap-2">
              <RankName rank={prog.rank} className="text-right text-xs" />
              <RankBadge rank={prog.rank} size={48} glow />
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

      {/* ---- Rank cviku ---- */}
      {info.kind === 'none' ? (
        <p className="rounded-2xl border border-dashed border-line p-4 text-center text-xs text-gray-500 animate-fade-up">
          Assisted machines aren’t ranked — less assistance is the progress here.
        </p>
      ) : info.needsStack ? (
        <button
          onClick={() => setEditStack(true)}
          className="card tap tap-soft flex w-full items-center gap-4 text-left animate-fade-up"
          style={{ animationDelay: '60ms' }}
        >
          <RankBadge locked size={52} />
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-white">Unlock ranks for this machine</span>
            <span className="mt-0.5 block text-xs leading-snug text-gray-400">
              Every stack is different. Tell us the full stack and your nine ranks scale to it.
            </span>
          </span>
          <span className="text-sm font-bold text-accent">Set</span>
        </button>
      ) : (
        <section
          className="card overflow-hidden animate-fade-up"
          style={{
            animationDelay: '60ms',
            borderColor: prog.rank ? `${prog.rank.color}44` : undefined,
            background: prog.rank
              ? `radial-gradient(120% 80% at 100% 0%, ${prog.rank.color}1f, rgb(var(--color-card)) 60%)`
              : undefined,
          }}
        >
          <div className="flex items-baseline justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">Rank</p>
            <p className="text-[11px] text-gray-500">
              {info.kind === 'stack' ? `Full stack ${fmtKg(info.fullStack)} kg` : 'Free weight scale'}
            </p>
          </div>

          <div className="mt-3 flex items-center gap-4">
            <RankBadge rank={prog.rank} locked={!prog.rank} size={64} glow />
            <div className="min-w-0 flex-1">
              <RankName rank={prog.rank} className="text-xl" />
              <p className="mt-1 text-sm text-gray-300">
                {prog.maxed ? (
                  'Top 1%. Nothing above this.'
                ) : (
                  <>
                    <span className="font-black tabular-nums text-white">{fmtKg(prog.toNext)} kg</span> to{' '}
                    <span className="font-bold" style={{ color: prog.next.color }}>
                      {prog.next.name}
                    </span>{' '}
                    <span className="text-gray-500">({fmtKg(prog.next.weight)} kg)</span>
                  </>
                )}
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{
                    width: `${prog.pct}%`,
                    background: `linear-gradient(90deg, ${prog.rank?.color || '#6b7280'}, ${prog.next?.color || prog.rank?.color})`,
                  }}
                />
              </div>
            </div>
          </div>

          <RankLadder ladder={info.ladder} best={best || pb.weight} />

          {canBeStack(ex) && (
            <button
              onClick={() => setEditStack(true)}
              className="mt-3 w-full rounded-xl border border-line py-2.5 text-xs font-semibold text-gray-300 active:scale-[0.98]"
            >
              {info.kind === 'stack' ? 'Edit machine setup' : 'Machine setup'}
            </button>
          )}
        </section>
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

      {editStack && (
        <StackSheet
          exercise={ex}
          setting={setting}
          suggested={ownerStackHint(user, name)}
          onSave={saveStack}
          onClose={() => setEditStack(false)}
        />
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
