// Výběr cviku z knihovny — celoobrazovkové okno s vyhledáváním, filtry
// a možností přidat / smazat vlastní cvik. Přidání je jedno ťuknutí na řádek.
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { listExercises, addExercise, deleteExercise, getLastPerformance } from '../lib/backend'
import { MUSCLE_LABELS, EQUIPMENT_LABELS } from '../lib/exercises'
import { useKeyboardInset } from '../lib/useKeyboardInset'
import { SearchIcon, XIcon, PlusIcon, MoreIcon } from './icons'
import ConfirmSheet from './ConfirmSheet'
import ActionSheet from './ActionSheet'

const MUSCLE_ORDER = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core']
// Kolik naposledy cvičených cviků ukázat nad knihovnou.
const RECENT_COUNT = 6

// Přepínatelný filtr. Vybraný se pozná výplní i tučností (třída .chip-on)
// a čtečce to řekne aria-pressed.
function FilterChip({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`chip shrink-0 ${active ? 'chip-on' : ''}`}>
      {children}
    </button>
  )
}

export default function ExercisePicker({ userId, onPick, onClose }) {
  const keyboard = useKeyboardInset()
  const [all, setAll] = useState([])
  const [loaded, setLoaded] = useState(false)
  // Názvy cviků od naposledy cvičeného. Prázdné = bez historie (nebo ji
  // server nedodal s datem) → oddíl „Recent" se prostě neukáže.
  const [recentNames, setRecentNames] = useState([])
  const [query, setQuery] = useState('')
  const [muscleFilter, setMuscleFilter] = useState(null) // null = vše
  const [equipFilter, setEquipFilter] = useState(null) // null = vše
  const [adding, setAdding] = useState(false)
  const [menuFor, setMenuFor] = useState(null) // vlastní cvik s otevřenou nabídkou „⋯"
  const [askDelete, setAskDelete] = useState(null) // vlastní cvik k smazání

  function reload() {
    return listExercises().then(({ data }) => {
      setAll(data || [])
      setLoaded(true)
    })
  }
  useEffect(() => {
    reload()
  }, [])

  // Naposledy cvičené: jen čtení toho, co už appka umí vrátit pro „Previous".
  // Selhání nevadí — knihovna se ukáže i bez tohohle oddílu.
  useEffect(() => {
    if (!userId) return
    let alive = true
    Promise.resolve(getLastPerformance(userId))
      .then((map) => {
        if (!alive || !map) return
        const names = Object.entries(map)
          .filter(([, v]) => v && v.date)
          .sort((a, b) => String(b[1].date).localeCompare(String(a[1].date)))
          .slice(0, RECENT_COUNT)
          .map(([n]) => n)
        setRecentNames(names)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [userId])

  const filtering = !!query.trim() || !!muscleFilter || !!equipFilter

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

  // „Recent" jen bez hledání a filtrů: jakmile člověk hledá, chce výsledky.
  const recent = useMemo(() => {
    if (filtering) return []
    const byName = new Map(all.map((e) => [e.name, e]))
    return recentNames.map((n) => byName.get(n)).filter(Boolean)
  }, [all, recentNames, filtering])

  async function confirmDelete() {
    const ex = askDelete
    setAskDelete(null)
    if (!ex) return
    await deleteExercise(ex.id)
    reload()
  }

  function clearFilters() {
    setQuery('')
    setMuscleFilter(null)
    setEquipFilter(null)
  }

  const renderRow = (ex, keyPrefix = '') => (
    <div key={keyPrefix + ex.id} className="row">
      <button type="button" onClick={() => onPick(ex)} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink">{ex.name}</span>
          <span className="block text-sm text-ink2">
            {keyPrefix ? `${MUSCLE_LABELS[ex.muscle_group] || ex.muscle_group} · ` : ''}
            {EQUIPMENT_LABELS[ex.equipment] || ex.equipment}
            {ex.is_custom ? ' · custom' : ''}
          </span>
        </span>
        <PlusIcon size={20} className="shrink-0 text-ink2" aria-hidden="true" />
      </button>
      {/* Smazání vlastního cviku je v nabídce „⋯": koš hned vedle řádku,
          na který se ťuká pro přidání, se dal zmáčknout omylem. */}
      {ex.is_custom && (
        <button type="button" onClick={() => setMenuFor(ex)} className="btn-icon -mr-2" aria-label={`More actions for ${ex.name}`}>
          <MoreIcon size={22} />
        </button>
      )}
    </div>
  )

  // Portál do <body>: uvnitř .route-view (vlastní vrstva) by okno nepřebilo
  // spodní navigaci a ta by zakryla konec seznamu.
  return createPortal(
    <>
      <div
        className="fixed inset-0 z-30 flex flex-col bg-bg pt-[env(safe-area-inset-top)]"
        style={{ paddingBottom: keyboard || 'env(safe-area-inset-bottom)' }}
        role="dialog"
        aria-modal="true"
        aria-label="Add exercise"
      >
        {/* Hlavička: zavřít + hledání, které je hned aktivní. */}
        <header className="flex items-center gap-1 px-2 pt-2">
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close">
            <XIcon size={22} />
          </button>
          <div className="relative mr-2 flex-1">
            <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink2" />
            <input
              autoFocus
              type="search"
              enterKeyHint="search"
              className="input pl-10"
              placeholder="Search exercises"
              aria-label="Search exercises"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </header>

        {/* Filtry: partie + náčiní. Řádky se posouvají do strany; pravý okraj
            je záměrně bez odsazení, ať je vidět, že pokračují. */}
        <div className="border-b border-line py-2">
          <div className="flex gap-2 overflow-x-auto px-4" role="group" aria-label="Muscle group">
            <FilterChip active={!muscleFilter} onClick={() => setMuscleFilter(null)}>
              All
            </FilterChip>
            {MUSCLE_ORDER.map((m) => (
              <FilterChip key={m} active={muscleFilter === m} onClick={() => setMuscleFilter(muscleFilter === m ? null : m)}>
                {MUSCLE_LABELS[m]}
              </FilterChip>
            ))}
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Equipment">
            {Object.entries(EQUIPMENT_LABELS).map(([k, label]) => (
              <FilterChip key={k} active={equipFilter === k} onClick={() => setEquipFilter(equipFilter === k ? null : k)}>
                {label}
              </FilterChip>
            ))}
          </div>
        </div>

        {/* Seznam cviků */}
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {recent.length > 0 && (
            <section className="pt-4">
              <h3 className="sec-title">Recent</h3>
              <div className="mt-1">{recent.map((ex) => renderRow(ex, 'recent-'))}</div>
            </section>
          )}

          {loaded && orderedGroups.length === 0 && (
            <section className="pt-6">
              <h3 className="sec-title">Nothing found</h3>
              <p className="mt-1 break-words text-sm text-ink2">
                {query.trim()
                  ? `No exercise matches “${query.trim()}” with these filters. Create it as your own, or clear the filters.`
                  : 'No exercise matches these filters.'}
              </p>
              <button type="button" onClick={clearFilters} className="btn-secondary mt-4 w-full">
                Clear search and filters
              </button>
            </section>
          )}

          {orderedGroups.map(([muscle, list]) => (
            <section key={muscle} className="pt-6">
              <h3 className="sec-title">{MUSCLE_LABELS[muscle] || muscle}</h3>
              <div className="mt-1">{list.map((ex) => renderRow(ex))}</div>
            </section>
          ))}

          {/* Vlastní cvik: na konci seznamu, kam člověk dojde, když nenašel.
              Rozepsané hledání se předvyplní jako název. */}
          <div className="mt-6 border-t border-line pt-4">
            <button type="button" onClick={() => setAdding(true)} className="btn-secondary w-full">
              <PlusIcon size={18} />
              <span className="min-w-0 break-words">
                {query.trim() ? `Create “${query.trim()}”` : 'Create custom exercise'}
              </span>
            </button>
          </div>
        </div>

        {adding && (
          <AddExerciseForm
            userId={userId}
            defaultName={query.trim()}
            keyboard={keyboard}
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

      {menuFor && (
        <ActionSheet
          title={menuFor.name}
          onClose={() => setMenuFor(null)}
          actions={[
            { label: 'Add exercise', onSelect: () => onPick(menuFor) },
            { label: 'Delete', danger: true, onSelect: () => setAskDelete(menuFor) },
          ]}
        />
      )}

      {askDelete && (
        <ConfirmSheet
          title={`Delete ${askDelete.name}?`}
          note="Your own exercise disappears from the library. Workouts you already logged keep it."
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </>,
    document.body
  )
}

// ---- Formulář pro vlastní cvik ----
function AddExerciseForm({ userId, defaultName, keyboard, onClose, onAdded }) {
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
      setError(error.message || 'Couldn’t create the exercise. Check your connection and try again.')
      return
    }
    onAdded(data)
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60"
      // Nad klávesnicí: webview na iPhonu stránku nezmenší a tlačítko
      // formuláře by zůstalo schované pod ní.
      style={keyboard ? { paddingBottom: keyboard } : undefined}
      onClick={onClose}
      role="presentation"
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="sheet max-h-full w-full max-w-md overflow-y-auto px-4 pt-4"
        role="dialog"
        aria-modal="true"
        aria-label="New custom exercise"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="sec-title">New custom exercise</h2>
          <button type="button" onClick={onClose} className="btn-icon -mr-2" aria-label="Close">
            <XIcon size={22} />
          </button>
        </div>

        <label htmlFor="new-ex-name" className="mt-2 block text-sm text-ink2">
          Name
        </label>
        <input
          id="new-ex-name"
          autoFocus
          className="input mt-1"
          placeholder="e.g. Single-arm cable curl"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label htmlFor="new-ex-muscle" className="block text-sm text-ink2">
              Muscle group
            </label>
            <select id="new-ex-muscle" className="input mt-1" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
              {MUSCLE_ORDER.map((m) => (
                <option key={m} value={m}>
                  {MUSCLE_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0">
            <label htmlFor="new-ex-equipment" className="block text-sm text-ink2">
              Equipment
            </label>
            <select
              id="new-ex-equipment"
              className="input mt-1"
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
            >
              {Object.entries(EQUIPMENT_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={saving} className="btn-primary mt-4 w-full">
          {saving ? 'Saving…' : 'Create and add'}
        </button>
      </form>
    </div>
  )
}
