// =============================================================
//  MILNÍKY SÍLY — osobní žebříček ke každému cviku.
//  Nahrazuje staré ranky podle poměru k tělesné váze: cíl si určuješ sám
//  („teď 150, chci 240, po 10 kg") a appka z toho postaví řadu milníků,
//  každý s vlastním jménem. Dosažené se berou z odcvičených tréninků,
//  takže se nedají naklikat.
//
//  Klik na kartu otevře detail cviku (PB, celý žebříček, historie).
// =============================================================
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  getBestLifts,
  getLiftGoals,
  saveLiftGoal,
  deleteLiftGoal,
  listExercises,
} from '../lib/backend'
import { buildLadder, ladderProgress } from '../lib/milestones'
import { STARTER_GOALS } from '../lib/starterGoals'
import { PlusIcon, TrophyIcon, ChevronRight } from './icons'

export default function LiftMilestones() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [goals, setGoals] = useState([])
  const [lifts, setLifts] = useState({})
  const [exercises, setExercises] = useState([])
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    Promise.all([getLiftGoals(user.id), getBestLifts(user.id), listExercises()]).then(
      ([g, l, ex]) => {
        setGoals(g || [])
        setLifts(l || {})
        setExercises(ex.data || [])
        setLoading(false)
      }
    )
  }, [user?.id])

  // Souhrn přes všechny cviky: kolik milníků padlo a který je nejblíž.
  const summary = useMemo(() => {
    let cleared = 0
    let total = 0
    let closest = null
    for (const goal of goals) {
      const p = ladderProgress(goal, Number(lifts[goal.exercise]) || 0)
      if (!p) continue
      cleared += p.clearedCount
      total += p.total
      if (p.next && (!closest || p.toGo < closest.toGo)) {
        closest = { exercise: goal.exercise, toGo: p.toGo, tier: p.next }
      }
    }
    return { cleared, total, closest, pct: total ? (cleared / total) * 100 : 0 }
  }, [goals, lifts])

  async function save(goal) {
    setError('')
    const { data, error: err } = await saveLiftGoal(user.id, goal)
    // Žádný alert() — modální okno prohlížeče blokuje celou appku.
    if (err) return setError(err.message)
    setGoals((prev) => [...prev.filter((g) => g.exercise !== data.exercise), data])
    setEditing(null)
  }

  async function remove(exercise) {
    await deleteLiftGoal(user.id, exercise)
    setGoals((prev) => prev.filter((g) => g.exercise !== exercise))
  }

  // Jednorázový import připravených cílů (viz lib/starterGoals.js).
  async function importStarter() {
    setBusy(true)
    setError('')
    const saved = []
    for (const g of STARTER_GOALS) {
      const { data, error: err } = await saveLiftGoal(user.id, g)
      if (err) {
        setError(`${g.exercise}: ${err.message}`)
        break
      }
      saved.push(data)
    }
    if (saved.length) setGoals(saved)
    setBusy(false)
  }

  if (loading) return <p className="text-gray-400">Loading…</p>

  return (
    <div className="space-y-5">
      {/* ---- Hlavička se souhrnem ---- */}
      <header className="animate-fade-up">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">
          Strength
        </p>
        <h2 className="text-2xl font-black tracking-tight text-white">Milestones</h2>

        {goals.length > 0 && (
          <div className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-gray-400">
                <span className="text-base font-black text-white tabular-nums">
                  {summary.cleared}
                </span>
                <span className="text-gray-500"> / {summary.total} claimed</span>
              </span>
              {summary.closest && (
                <span className="text-gray-500">
                  closest{' '}
                  <span
                    className="font-bold tabular-nums"
                    style={{ color: summary.closest.tier.color }}
                  >
                    {summary.closest.toGo} kg
                  </span>
                </span>
              )}
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{
                  width: `${summary.pct}%`,
                  background: 'rgb(var(--color-accent))',
                }}
              />
            </div>

            {summary.closest && (
              <p className="text-[11px] text-gray-500">
                Next in reach:{' '}
                <span
                  className="font-bold tracking-wide"
                  style={{ color: summary.closest.tier.color }}
                >
                  {summary.closest.tier.title}
                </span>{' '}
                on {summary.closest.exercise}
              </p>
            )}
          </div>
        )}
      </header>

      {error && (
        <p className="rounded-xl border border-line bg-card/60 p-3 text-xs text-accent">{error}</p>
      )}

      {/* ---- Karty cviků ---- */}
      <div className="stagger space-y-4">
        {goals.map((goal) => (
          <GoalCard
            key={goal.exercise}
            goal={goal}
            best={Number(lifts[goal.exercise]) || 0}
            onOpen={() => navigate(`/exercise/${encodeURIComponent(goal.exercise)}`)}
            onEdit={() => setEditing(goal)}
            onDelete={() => remove(goal.exercise)}
          />
        ))}
      </div>

      {/* ---- Přidání / import ---- */}
      {editing ? (
        <GoalForm
          goal={editing}
          exercises={exercises}
          taken={goals.map((g) => g.exercise)}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      ) : (
        <div className="space-y-2">
          <button
            onClick={() =>
              setEditing({ exercise: '', startWeight: '', startReps: '', goalWeight: '', step: 5 })
            }
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3.5 text-sm font-semibold text-gray-300 transition active:scale-[0.97]"
          >
            <PlusIcon size={16} /> Add a lift
          </button>

          {goals.length === 0 && (
            <button
              onClick={importStarter}
              disabled={busy}
              className="btn-primary w-full text-sm disabled:opacity-50"
            >
              {busy ? 'Importing…' : `Import my ${STARTER_GOALS.length} lifts`}
            </button>
          )}
        </div>
      )}

      {goals.length === 0 && !editing && (
        <p className="text-center text-xs leading-relaxed text-gray-600">
          Set where a lift is now and where it is going. Every step between gets a name — and the
          last one is yours alone.
        </p>
      )}
    </div>
  )
}

// =============================================================
//  Karta jednoho cviku
// =============================================================
function GoalCard({ goal, best, onOpen, onEdit, onDelete }) {
  const [open, setOpen] = useState(false)
  const p = ladderProgress(goal, best)
  if (!p) return null

  return (
    <section className="card p-5">
      {/* --- Název cviku (klik = detail) --- */}
      <div className="flex items-start justify-between gap-3">
        <button
          onClick={onOpen}
          className="flex min-w-0 items-center gap-1 text-left active:scale-[0.99]"
        >
          <span className="truncate text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">
            {goal.exercise}
          </span>
          <ChevronRight size={12} className="shrink-0 text-gray-600" />
        </button>
        <button onClick={onEdit} className="shrink-0 text-[11px] text-gray-500 active:scale-95">
          edit
        </button>
      </div>

      {/* --- Váha teď → váha další mety. Čísla nesou celou kartu. --- */}
      <div className="mt-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-3xl font-black leading-none tabular-nums text-white">
            {p.best}
            <span className="ml-1 text-sm font-bold text-gray-500">kg</span>
          </p>
          <p className="mt-1.5 truncate text-[11px] font-black uppercase tracking-[0.12em] text-gray-500">
            {p.current ? p.current.title : 'no milestone yet'}
          </p>
        </div>

        {p.next && (
          <div className="shrink-0 text-right">
            <p className="text-xl font-black leading-none tabular-nums text-accent">
              {p.next.weight}
              <span className="ml-0.5 text-xs font-bold text-gray-500">kg</span>
            </p>
            <p className="mt-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-accent">
              {p.next.title}
            </p>
          </div>
        )}
      </div>

      {/* --- Postup --- */}
      {p.next ? (
        <>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-accent transition-all duration-700"
              style={{ width: `${Math.max(2, p.pct)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-gray-400">
            <span className="font-black tabular-nums text-white">{p.toGo} kg</span> to go
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm font-black tracking-wide text-accent">
          GOAL CLAIMED — set a heavier one
        </p>
      )}

      {/* --- Spodní lišta --- */}
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        <button
          onClick={() => setOpen((v) => !v)}
          className="text-[11px] font-semibold text-gray-400 active:scale-95"
        >
          {open ? 'hide ladder' : `ladder · ${p.clearedCount}/${p.total}`}
        </button>
        <span className="text-[11px] tabular-nums text-gray-600">goal {goal.goalWeight} kg</span>
      </div>

      {open && <Ladder ladder={p.ladder} best={p.best} next={p.next} onDelete={onDelete} />}
    </section>
  )
}

// =============================================================
//  Žebříček jako svislá cesta — nahoře cíl, dole už zdolané.
// =============================================================
export function Ladder({ ladder, best, next, onDelete }) {
  const rows = [...ladder].reverse()

  return (
    <div className="relative mt-3 animate-fade-up">
      {/* páteř cesty */}
      <span className="absolute bottom-2 left-[11px] top-2 w-px bg-line" aria-hidden />

      <ol className="space-y-2.5">
        {rows.map((m) => {
          const done = best >= m.weight
          const isNext = next && m.weight === next.weight
          return (
            <li key={m.weight} className="relative flex items-center gap-3">
              <span
                className={`z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${isNext ? 'ms-next' : ''}`}
                style={{
                  background: done ? 'rgb(var(--color-accent))' : 'rgb(var(--color-bg))',
                  border: done
                    ? 'none'
                    : `1.5px solid ${isNext ? 'rgb(var(--color-accent))' : 'rgb(var(--color-line))'}`,
                  color: done ? 'rgb(var(--color-bg))' : isNext ? 'rgb(var(--color-accent))' : m.color,
                  '--ms-glow': 'rgb(var(--color-accent) / 0.25)',
                }}
              >
                {done ? '✓' : m.index + 1}
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate font-black tracking-[0.08em] ${m.isApex ? 'text-sm' : 'text-xs'}`}
                  style={{
                    color: done
                      ? '#ffffff'
                      : isNext
                        ? 'rgb(var(--color-accent))'
                        : m.color,
                  }}
                >
                  {m.title}
                </span>
                {(m.isApex || isNext) && (
                  <span className="block truncate text-[10px] leading-tight text-gray-500">
                    {m.motto}
                  </span>
                )}
              </span>

              <span
                className="shrink-0 text-xs font-bold tabular-nums"
                style={{ color: done ? '#e5e7eb' : '#6b7280' }}
              >
                {m.weight} kg
              </span>
            </li>
          )
        })}
      </ol>

      {onDelete && (
        <button onClick={onDelete} className="mt-4 text-[11px] text-gray-600 active:scale-95">
          remove this goal
        </button>
      )}
    </div>
  )
}

// Odznak titulu — šestiúhelník v barvě tieru. Apex se navíc pomalu leskne.
export function TierEmblem({ tier, apex, size = 56 }) {
  const color = tier?.color || '#2a2f36'
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${apex ? 'apex-sheen' : ''}`}
      style={{
        width: size,
        height: size,
        clipPath: 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)',
        background: tier ? color : 'rgb(var(--color-card))',
        border: tier ? 'none' : '1px solid rgb(var(--color-line))',
      }}
    >
      {tier ? (
        <span className="relative text-bg">
          <TrophyIcon size={Math.round(size * 0.36)} />
        </span>
      ) : (
        <span className="text-[10px] font-bold text-gray-600">—</span>
      )}
    </span>
  )
}

// =============================================================
//  Formulář cíle
// =============================================================
function GoalForm({ goal, exercises, taken, onCancel, onSave }) {
  const [form, setForm] = useState(goal)
  const isNew = !taken.includes(goal.exercise)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const preview = buildLadder({
    startWeight: Number(form.startWeight) || 0,
    goalWeight: Number(form.goalWeight) || 0,
    step: Number(form.step) || 10,
  })

  return (
    <section className="card space-y-3 animate-fade-up">
      <p className="font-bold text-white">{isNew ? 'New lift' : `Edit ${goal.exercise}`}</p>

      {isNew ? (
        <select
          className="input"
          value={form.exercise}
          onChange={(e) => set('exercise', e.target.value)}
        >
          <option value="">Pick an exercise…</option>
          {exercises
            .filter((e) => !taken.includes(e.name))
            .map((e) => (
              <option key={e.id} value={e.name}>
                {e.name}
              </option>
            ))}
        </select>
      ) : (
        <p className="text-sm text-gray-400">{goal.exercise}</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Now (kg)" value={form.startWeight} onChange={(v) => set('startWeight', v)} placeholder="150" />
        <Field label="for reps" value={form.startReps} onChange={(v) => set('startReps', v)} placeholder="5" />
        <Field label="Goal (kg)" value={form.goalWeight} onChange={(v) => set('goalWeight', v)} placeholder="240" />
        <Field label="Step (kg)" value={form.step} onChange={(v) => set('step', v)} placeholder="10" />
      </div>

      {preview.length > 0 && (
        <p className="rounded-xl border border-line bg-bg/40 p-3 text-[11px] leading-relaxed text-gray-400">
          <span className="font-bold text-white">{preview.length} milestones</span> — starts at{' '}
          <span className="font-bold tracking-wide" style={{ color: preview[0].color }}>
            {preview[0].title}
          </span>{' '}
          ({preview[0].weight} kg), ends at{' '}
          <span
            className="font-bold tracking-wide"
            style={{ color: preview[preview.length - 1].color }}
          >
            {preview[preview.length - 1].title}
          </span>{' '}
          ({preview[preview.length - 1].weight} kg).
        </p>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => onSave(form)}
          disabled={!form.exercise || !(Number(form.goalWeight) > Number(form.startWeight))}
          className="btn-primary flex-1 disabled:opacity-40"
        >
          Save
        </button>
        <button
          onClick={onCancel}
          className="rounded-2xl border border-line px-5 text-sm text-gray-300 active:scale-95"
        >
          Cancel
        </button>
      </div>
    </section>
  )
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="text-[11px] uppercase tracking-wide text-gray-500">
      {label}
      <input
        className="input mt-1"
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}
