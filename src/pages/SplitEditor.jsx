// Vlastní split — založení i úprava. Nový split začíná výběrem předlohy
// (PPL, Upper/Lower, …), ať člověk nestojí nad prázdnou obrazovkou; pak
// se dá přejmenovat, obarvit, dát mu ikonu a přeskládat dny i cviky.
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getSplit, saveSplit, deleteSplit } from '../lib/backend'
import { SPLIT_COLORS, SPLIT_ICONS, SPLIT_PRESETS, newDayId } from '../lib/splits'
import { routineTint } from '../lib/routines'
import { MUSCLE_LABELS } from '../lib/exercises'
import ExercisePicker from '../components/ExercisePicker'
import ConfirmSheet from '../components/ConfirmSheet'
import { Gl } from '../components/glyphs'
import { PlusIcon, TrashIcon, ChevronRight, XIcon, CheckIcon } from '../components/icons'

export default function SplitEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id
  const isNew = !id

  const [split, setSplit] = useState(null) // null = ještě se vybírá předloha / načítá
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pickerDay, setPickerDay] = useState(null) // id dne, do kterého se přidává cvik
  const [askDelete, setAskDelete] = useState(false)
  const [askRemoveDay, setAskRemoveDay] = useState(null)

  useEffect(() => {
    if (isNew || !userId) return
    getSplit(userId, id).then(({ data, error }) => {
      if (error) setError('Couldn’t load the split — is the server running?')
      else if (!data) navigate('/dashboard', { replace: true })
      else setSplit(data)
    })
  }, [id, isNew, userId, navigate])

  function choosePreset(p) {
    setSplit({
      name: p.key === 'blank' ? 'My split' : p.label,
      accent: SPLIT_COLORS[0],
      icon: 'barbell',
      days: p.build(),
    })
  }

  const patch = (fields) => setSplit((s) => ({ ...s, ...fields }))
  const patchDay = (dayId, fn) =>
    setSplit((s) => ({ ...s, days: s.days.map((d) => (d.id === dayId ? fn(d) : d)) }))

  function addDay() {
    setSplit((s) => ({
      ...s,
      days: [...s.days, { id: newDayId(), name: `Day ${s.days.length + 1}`, exercises: [] }],
    }))
  }
  function removeDay(dayId) {
    setSplit((s) => ({ ...s, days: s.days.filter((d) => d.id !== dayId) }))
    setAskRemoveDay(null)
  }
  function moveDay(i, delta) {
    setSplit((s) => {
      const j = i + delta
      if (j < 0 || j >= s.days.length) return s
      const days = [...s.days]
      ;[days[i], days[j]] = [days[j], days[i]]
      return { ...s, days }
    })
  }

  function addExercise(ex) {
    patchDay(pickerDay, (d) =>
      d.exercises.some((e) => e.name === ex.name)
        ? d
        : {
            ...d,
            exercises: [
              ...d.exercises,
              { exercise_id: ex.id, name: ex.name, muscle_group: ex.muscle_group, sets: 3, reps: '8–12' },
            ],
          }
    )
    setPickerDay(null)
  }

  async function submit() {
    setError('')
    const days = split.days.map((d) => ({ ...d, name: d.name.trim() || 'Day' }))
    // Dva dny se stejným názvem by se v „next up" nedaly rozlišit — trénink
    // si pamatuje jen název, ne id dne.
    const names = days.map((d) => d.name.toLowerCase())
    if (new Set(names).size !== names.length) {
      setError('Two days have the same name — give each day its own.')
      return
    }
    if (!days.some((d) => d.exercises.length)) {
      setError('Add at least one exercise to a day.')
      return
    }
    setSaving(true)
    const { error } = await saveSplit(userId, { ...split, days })
    setSaving(false)
    if (error) {
      setError(error.message || 'Couldn’t save the split.')
      return
    }
    navigate('/dashboard')
  }

  async function confirmDelete() {
    setAskDelete(false)
    const { error } = await deleteSplit(userId, split.id)
    if (error) setError(error.message || 'Couldn’t delete the split.')
    else navigate('/dashboard')
  }

  // ---- Krok 1: výběr předlohy (jen u nového splitu) ----
  if (isNew && !split) {
    return (
      <div className="mx-auto max-w-md p-5 pt-7">
        <TopBar title="Make my own split" onBack={() => navigate('/dashboard')} />
        <p className="mb-4 text-sm text-gray-400">
          Pick a starting point. You can rename everything, swap exercises and change the look next.
        </p>
        <div className="stagger space-y-2.5">
          {SPLIT_PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => choosePreset(p)}
              className="card tap tap-soft flex w-full items-center gap-3 text-left"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line">
                <Gl name={p.key === 'blank' ? 'doc' : 'barbell'} size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-white">{p.label}</span>
                <span className="block text-xs text-gray-500">{p.hint}</span>
              </span>
              <ChevronRight size={18} className="text-gray-500" />
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (!split) {
    return <p className="p-6 text-gray-400">{error || 'Loading…'}</p>
  }

  const exerciseCount = split.days.reduce((n, d) => n + d.exercises.length, 0)

  // ---- Krok 2: editor ----
  return (
    <div className="mx-auto max-w-md p-5 pt-7">
      <TopBar
        title={isNew ? 'New split' : 'Edit split'}
        onBack={() => (isNew ? setSplit(null) : navigate('/dashboard'))}
      />

      {/* Živý náhled — jak bude split vypadat na tréninkové obrazovce. */}
      <div
        className="card relative mb-5 overflow-hidden p-5"
        style={{ borderColor: routineTint(split.accent, 0.35) }}
      >
        <span
          className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full blur-3xl"
          style={{ background: split.accent, opacity: 0.22 }}
        />
        <div className="relative flex items-center gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border"
            style={{ borderColor: routineTint(split.accent, 0.4), background: routineTint(split.accent, 0.12) }}
          >
            <Gl name={split.icon} size={28} />
          </span>
          <input
            className="min-w-0 flex-1 bg-transparent text-2xl font-extrabold tracking-tight text-white outline-none"
            value={split.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="Split name"
            maxLength={40}
            aria-label="Split name"
          />
        </div>
        <p className="relative mt-2 text-xs text-gray-400">
          {split.days.length} {split.days.length === 1 ? 'day' : 'days'} · {exerciseCount} exercises
        </p>
      </div>

      {/* Vzhled — barva a ikona */}
      <section className="mb-6">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Color</h2>
        <div className="flex flex-wrap gap-2">
          {SPLIT_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => patch({ accent: c })}
              className="h-8 w-8 rounded-full transition active:scale-90"
              style={{
                background: c,
                boxShadow:
                  split.accent === c
                    ? `0 0 0 3px rgb(var(--color-bg)), 0 0 0 5px ${c}`
                    : 'none',
              }}
              aria-label={`Color ${c}`}
              aria-pressed={split.accent === c}
            />
          ))}
        </div>

        <h2 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-gray-500">Icon</h2>
        <div className="flex flex-wrap gap-2">
          {SPLIT_ICONS.map((g) => (
            <button
              key={g}
              onClick={() => patch({ icon: g })}
              className="flex h-11 w-11 items-center justify-center rounded-xl border transition active:scale-90"
              style={{
                borderColor: split.icon === g ? split.accent : 'rgb(var(--color-line))',
                background: split.icon === g ? routineTint(split.accent, 0.15) : 'transparent',
              }}
              aria-label={`Icon ${g}`}
              aria-pressed={split.icon === g}
            >
              <Gl name={g} size={24} />
            </button>
          ))}
        </div>
      </section>

      {/* Dny */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Days</h2>
        {split.days.map((d, i) => (
          <DayCard
            key={d.id}
            day={d}
            index={i}
            total={split.days.length}
            accent={split.accent}
            onRename={(name) => patchDay(d.id, (x) => ({ ...x, name }))}
            onMove={(delta) => moveDay(i, delta)}
            onRemove={() =>
              d.exercises.length ? setAskRemoveDay(d) : removeDay(d.id)
            }
            onAddExercise={() => setPickerDay(d.id)}
            onChangeExercises={(fn) => patchDay(d.id, (x) => ({ ...x, exercises: fn(x.exercises) }))}
          />
        ))}
        {split.days.length < 14 && (
          <button
            onClick={addDay}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-3 text-sm text-gray-300 active:scale-95"
          >
            <PlusIcon size={18} /> Add day
          </button>
        )}
      </section>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      <button
        onClick={submit}
        disabled={saving}
        className="mt-6 w-full rounded-2xl py-3.5 text-lg font-bold text-bg transition active:scale-[0.98] disabled:opacity-50"
        style={{ background: split.accent }}
      >
        {saving ? 'Saving…' : 'Save split'}
      </button>
      {!isNew && (
        <button
          onClick={() => setAskDelete(true)}
          className="mt-2 w-full rounded-xl border border-line py-2.5 text-sm text-danger active:scale-95"
        >
          Delete split
        </button>
      )}

      {pickerDay && (
        <ExercisePicker userId={userId} onPick={addExercise} onClose={() => setPickerDay(null)} />
      )}

      {askDelete && (
        <ConfirmSheet
          title={`Delete ${split.name}?`}
          note={`${split.days.length} ${split.days.length === 1 ? 'day' : 'days'} and ${exerciseCount} exercises go away. Workouts you already logged stay in your history.`}
          confirmLabel="Delete split"
          onConfirm={confirmDelete}
          onCancel={() => setAskDelete(false)}
        />
      )}
      {askRemoveDay && (
        <ConfirmSheet
          title={`Remove ${askRemoveDay.name || 'this day'}?`}
          note={`Its ${askRemoveDay.exercises.length} exercises go with it. Nothing is saved until you tap Save split.`}
          confirmLabel="Remove day"
          onConfirm={() => removeDay(askRemoveDay.id)}
          onCancel={() => setAskRemoveDay(null)}
        />
      )}
    </div>
  )
}

function TopBar({ title, onBack }) {
  return (
    <header className="mb-5 flex items-center gap-3">
      <button
        onClick={onBack}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-gray-400 active:scale-95"
        aria-label="Back"
      >
        <ChevronRight size={18} className="rotate-180" />
      </button>
      <h1 className="text-xl font-extrabold tracking-tight text-white">{title}</h1>
    </header>
  )
}

// Jeden den splitu: název, cviky (série, opakování, pořadí) a přidání cviku.
function DayCard({ day, index, total, accent, onRename, onMove, onRemove, onAddExercise, onChangeExercises }) {
  const setEx = (i, fields) =>
    onChangeExercises((list) => list.map((e, idx) => (idx === i ? { ...e, ...fields } : e)))
  const moveEx = (i, delta) =>
    onChangeExercises((list) => {
      const j = i + delta
      if (j < 0 || j >= list.length) return list
      const copy = [...list]
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
      return copy
    })

  return (
    <div className="card p-4" style={{ borderLeft: `3px solid ${accent}` }}>
      <div className="flex items-center gap-2">
        <input
          className="min-w-0 flex-1 bg-transparent text-lg font-bold text-white outline-none"
          value={day.name}
          onChange={(e) => onRename(e.target.value)}
          placeholder={`Day ${index + 1}`}
          maxLength={40}
          aria-label="Day name"
        />
        <button
          onClick={() => onMove(-1)}
          disabled={index === 0}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 active:scale-90 disabled:opacity-25"
          aria-label="Move day up"
        >
          <ChevronRight size={16} className="-rotate-90" />
        </button>
        <button
          onClick={() => onMove(1)}
          disabled={index === total - 1}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 active:scale-90 disabled:opacity-25"
          aria-label="Move day down"
        >
          <ChevronRight size={16} className="rotate-90" />
        </button>
        {total > 1 && (
          <button
            onClick={onRemove}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 active:scale-90 hover:text-danger"
            aria-label="Remove day"
          >
            <TrashIcon size={16} />
          </button>
        )}
      </div>

      <div className="mt-3 space-y-2">
        {day.exercises.length === 0 && (
          <p className="text-xs text-gray-500">No exercises yet.</p>
        )}
        {day.exercises.map((ex, i) => (
          <div key={`${ex.name}-${i}`} className="rounded-xl border border-line px-3 py-2.5">
            <div className="flex items-center gap-2">
              <div className="flex flex-col">
                <button
                  onClick={() => moveEx(i, -1)}
                  disabled={i === 0}
                  className="text-gray-500 active:scale-90 disabled:opacity-25"
                  aria-label="Move exercise up"
                >
                  <ChevronRight size={14} className="-rotate-90" />
                </button>
                <button
                  onClick={() => moveEx(i, 1)}
                  disabled={i === day.exercises.length - 1}
                  className="text-gray-500 active:scale-90 disabled:opacity-25"
                  aria-label="Move exercise down"
                >
                  <ChevronRight size={14} className="rotate-90" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{ex.name}</p>
                <p className="text-[11px] text-gray-500">
                  {MUSCLE_LABELS[ex.muscle_group] || ex.muscle_group}
                </p>
              </div>
              <button
                onClick={() => onChangeExercises((list) => list.filter((_, idx) => idx !== i))}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 active:scale-90 hover:text-danger"
                aria-label="Remove exercise"
              >
                <XIcon size={14} />
              </button>
            </div>

            <div className="mt-2 flex items-center gap-2 pl-6 text-xs text-gray-400">
              <button
                onClick={() => setEx(i, { sets: Math.max(1, (ex.sets || 1) - 1) })}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-gray-300 active:scale-90"
                aria-label="Fewer sets"
              >
                −
              </button>
              <span className="w-12 text-center text-white">
                {ex.sets || 1} <span className="text-gray-500">sets</span>
              </span>
              <button
                onClick={() => setEx(i, { sets: Math.min(10, (ex.sets || 1) + 1) })}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-gray-300 active:scale-90"
                aria-label="More sets"
              >
                +
              </button>
              <input
                className="ml-auto w-20 rounded-lg border border-line bg-transparent px-2 py-1 text-center text-white outline-none focus:border-accent"
                value={ex.reps || ''}
                onChange={(e) => setEx(i, { reps: e.target.value.slice(0, 12) })}
                placeholder="8–12"
                aria-label="Target reps"
              />
              <span className="text-gray-500">reps</span>
            </div>

            {/* Jednoruční cvik — každá strana jde v tréninku jako vlastní
                série (1L, 1R…), ať se dají zapsat různá čísla pro každou ruku. */}
            <button
              onClick={() => setEx(i, { unilateral: !ex.unilateral })}
              className="mt-2 ml-6 flex items-center gap-2 text-xs active:scale-95"
              aria-pressed={!!ex.unilateral}
            >
              <span
                className="flex h-4 w-4 items-center justify-center rounded border"
                style={{
                  borderColor: ex.unilateral ? accent : 'rgb(var(--color-line))',
                  background: ex.unilateral ? accent : 'transparent',
                }}
              >
                {ex.unilateral && <CheckIcon size={11} className="text-bg" />}
              </span>
              <span className={ex.unilateral ? 'font-semibold text-white' : 'text-gray-400'}>
                Unilateral — each side separately
              </span>
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={onAddExercise}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-sm text-gray-300 active:scale-95"
      >
        <PlusIcon size={16} /> Add exercise
      </button>
    </div>
  )
}
