// Výběr cviku z knihovny — překryvné okno (modal) s vyhledáváním
// a možností přidat / smazat vlastní cvik.
import { useEffect, useMemo, useState } from 'react'
import { listExercises, addExercise, deleteExercise } from '../lib/backend'
import { MUSCLE_LABELS, EQUIPMENT_LABELS } from '../lib/exercises'
import { SearchIcon, XIcon, PlusIcon, TrashIcon } from './icons'
import ConfirmSheet from './ConfirmSheet'

const MUSCLE_ORDER = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core']

// Malý filtrovací „chip" (přepínatelné tlačítko).
function FilterChip({ active, subtle, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95 ${
        active
          ? 'border-accent bg-accent/15 text-accent'
          : subtle
            ? 'border-line text-gray-500'
            : 'border-line text-gray-300'
      }`}
    >
      {children}
    </button>
  )
}

export default function ExercisePicker({ userId, onPick, onClose }) {
  const [all, setAll] = useState([])
  const [query, setQuery] = useState('')
  const [muscleFilter, setMuscleFilter] = useState(null) // null = vše
  const [equipFilter, setEquipFilter] = useState(null) // null = vše
  const [adding, setAdding] = useState(false)
  const [askDelete, setAskDelete] = useState(null) // vlastní cvik k smazání

  function reload() {
    return listExercises().then(({ data }) => setAll(data || []))
  }
  useEffect(() => {
    reload()
  }, [])

  // Filtrování + seskupení podle svalové partie.
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = all.filter(
      (e) =>
        e.name.toLowerCase().includes(q) &&
        (!muscleFilter || e.muscle_group === muscleFilter) &&
        (!equipFilter || e.equipment === equipFilter)
    )
    const map = {}
    for (const ex of filtered) {
      ;(map[ex.muscle_group] ||= []).push(ex)
    }
    return map
  }, [all, query, muscleFilter, equipFilter])

  // Seřadíme partie podle pevného pořadí (a případné neznámé nakonec).
  const orderedGroups = useMemo(() => {
    const keys = Object.keys(groups)
    keys.sort((a, b) => {
      const ia = MUSCLE_ORDER.indexOf(a)
      const ib = MUSCLE_ORDER.indexOf(b)
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
    })
    return keys.map((k) => [k, groups[k]])
  }, [groups])

  function handleDelete(ex, e) {
    e.stopPropagation()
    setAskDelete(ex) // potvrzení ve vlastním listu, ne systémovým confirm()
  }

  async function confirmDelete() {
    const ex = askDelete
    setAskDelete(null)
    if (!ex) return
    await deleteExercise(ex.id)
    reload()
  }

  return (
    <>
    <div className="fixed inset-0 z-30 flex flex-col bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      {/* Hlavička */}
      <header className="glass flex items-center gap-3 border-b border-line p-4">
        <button
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-gray-400 active:scale-95"
          aria-label="Close"
        >
          <XIcon size={18} />
        </button>
        <div className="relative flex-1">
          <SearchIcon
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            autoFocus
            className="input pl-10"
            placeholder="Search exercise…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </header>

      {/* Filtry: partie + náčiní */}
      <div className="glass border-b border-line px-4 py-2.5">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto pb-1">
          <FilterChip
            active={!muscleFilter}
            onClick={() => setMuscleFilter(null)}
          >
            All
          </FilterChip>
          {MUSCLE_ORDER.map((m) => (
            <FilterChip
              key={m}
              active={muscleFilter === m}
              onClick={() => setMuscleFilter(muscleFilter === m ? null : m)}
            >
              {MUSCLE_LABELS[m]}
            </FilterChip>
          ))}
        </div>
        <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto">
          {Object.entries(EQUIPMENT_LABELS).map(([k, label]) => (
            <FilterChip
              key={k}
              subtle
              active={equipFilter === k}
              onClick={() => setEquipFilter(equipFilter === k ? null : k)}
            >
              {label}
            </FilterChip>
          ))}
        </div>
      </div>

      {/* Seznam cviků */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Přidat vlastní cvik */}
        <button
          onClick={() => setAdding(true)}
          className="card mb-5 flex w-full items-center justify-center gap-2 border-dashed text-sm font-semibold text-accent active:scale-[0.98]"
        >
          <PlusIcon size={18} />
          Add custom exercise
        </button>

        {orderedGroups.length === 0 && (
          <p className="text-center text-gray-500">Nothing found.</p>
        )}
        {orderedGroups.map(([muscle, list]) => (
          <div key={muscle} className="mb-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              {MUSCLE_LABELS[muscle] || muscle}
            </h3>
            <div className="space-y-2">
              {list.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => onPick(ex)}
                  className="card flex w-full items-center justify-between gap-2 text-left active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2 font-medium text-white">
                    {ex.name}
                    {ex.is_custom && (
                      <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-accent">
                        custom
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">
                      {EQUIPMENT_LABELS[ex.equipment] || ex.equipment}
                    </span>
                    {ex.is_custom && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => handleDelete(ex, e)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:text-red-400"
                        aria-label="Delete exercise"
                      >
                        <TrashIcon size={15} />
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {adding && (
        <AddExerciseForm
          userId={userId}
          defaultName={query.trim()}
          onClose={() => setAdding(false)}
          onAdded={async (ex) => {
            setAdding(false)
            setQuery('')
            await reload()
            onPick(ex) // rovnou přidá nový cvik do tréninku
          }}
        />
      )}
    </div>

      {askDelete && (
        <ConfirmSheet
          title={`Delete ${askDelete.name}?`}
          note="Your own exercise disappears from the library. Workouts you already logged keep it."
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </>
  )
}

// ---- Formulář pro vlastní cvik ----
function AddExerciseForm({ userId, defaultName, onClose, onAdded }) {
  const [name, setName] = useState(defaultName || '')
  const [muscle, setMuscle] = useState('chest')
  const [equipment, setEquipment] = useState('barbell')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    const { data, error } = await addExercise(userId, {
      name,
      muscle_group: muscle,
      equipment,
    })
    setSaving(false)
    if (error) {
      setError(error.message || 'Couldn’t add the exercise.')
      return
    }
    onAdded(data)
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <form
        onSubmit={submit}
        className="glass w-full max-w-md rounded-t-2xl border border-line p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">New exercise</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-gray-400 active:scale-95"
            aria-label="Close"
          >
            <XIcon size={16} />
          </button>
        </div>

        <label className="mb-1 block text-xs font-semibold text-gray-400">Name</label>
        <input
          autoFocus
          className="input mb-3"
          placeholder="e.g. Single-arm cable curl"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <label className="mb-1 block text-xs font-semibold text-gray-400">Muscle group</label>
        <select
          className="input mb-3"
          value={muscle}
          onChange={(e) => setMuscle(e.target.value)}
        >
          {MUSCLE_ORDER.map((m) => (
            <option key={m} value={m}>
              {MUSCLE_LABELS[m]}
            </option>
          ))}
        </select>

        <label className="mb-1 block text-xs font-semibold text-gray-400">Equipment</label>
        <select
          className="input mb-4"
          value={equipment}
          onChange={(e) => setEquipment(e.target.value)}
        >
          {Object.entries(EQUIPMENT_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

        <button type="submit" disabled={saving} className="btn-primary w-full">
          {saving ? 'Saving…' : 'Add exercise'}
        </button>
      </form>
    </div>
  )
}
