// Vlastní split — založení i úprava („Make new split" / „Change your split").
//
// Nový split začíná výběrem předlohy (PPL, Bro split, prázdný…), ať člověk
// nestojí nad prázdnou obrazovkou. Pak editor: název + vzhled nahoře, pod
// tím dny. Den je sbalený do jedné karty se seznamem cviků; ťuknutím se
// rozbalí na úpravy (série, opáčka, pořadí, jednoruční). Uložit jde z lišty,
// která je pořád dole — dřív bylo „Save split" až pod posledním dnem.
//
// /split/builtin otevře vestavěný Upper/Lower (jen majitel). Ten žije
// v kódu, takže se uložením PŘEVEDE na vlastní split (na serveru, se
// stejnými názvy dnů → historie a „next up" navazují) a vestavěný se schová.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  getSplit,
  saveSplit,
  deleteSplit,
  withRoutineLayout,
  setActiveSplit,
  setSplitPrefs,
  getSplitPrefs,
  BUILTIN_SPLIT_ID,
} from '../lib/backend'
import { SPLIT_COLORS, SPLIT_ICONS, SPLIT_PRESETS, newDayId } from '../lib/splits'
import { DEFAULT_ROUTINES, routineTint, onAccentText } from '../lib/routines'
import { MUSCLE_LABELS } from '../lib/exercises'
import { isOwner } from '../lib/owner'
import ExercisePicker from '../components/ExercisePicker'
import ConfirmSheet from '../components/ConfirmSheet'
import { Gl } from '../components/glyphs'
import { PlusIcon, TrashIcon, ChevronRight, XIcon, CheckIcon } from '../components/icons'

// Vestavěný Upper/Lower (s uživatelovým rozložením) jako split k úpravě.
function builtinAsSplit(userId) {
  const routines = withRoutineLayout(userId, DEFAULT_ROUTINES)
  return {
    name: 'Upper / Lower',
    accent: routines[0]?.accent || SPLIT_COLORS[0],
    icon: 'barbell',
    days: routines.map((r) => ({
      id: newDayId(),
      name: r.name,
      exercises: r.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        name: e.name,
        muscle_group: e.muscle_group,
        sets: e.sets || 1,
        reps: e.reps || '',
        ...(e.unilateral ? { unilateral: true } : {}),
      })),
    })),
  }
}

const exerciseTotal = (split) => split.days.reduce((n, d) => n + d.exercises.length, 0)
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
// Den bez názvu se jmenuje podle pořadí — stejně, jak ho ukazuje karta.
const dayName = (d, i) => d.name.trim() || `Day ${i + 1}`
const MAX_DAYS = 14

export default function SplitEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const userId = user?.id
  const isBuiltin = id === BUILTIN_SPLIT_ID
  const isNew = !id

  // null = ještě se vybírá předloha / načítá. U vestavěného se split skládá
  // z kódu hned (žádné čekání na server).
  // Už převedený / schovaný Upper/Lower se znovu neotvírá — uložení by
  // založilo druhý stejný split.
  const builtinOpen = isBuiltin && isOwner(user) && !getSplitPrefs(userId).builtinHidden
  const [split, setSplitRaw] = useState(() => (builtinOpen ? builtinAsSplit(userId) : null))
  // Otisk stavu při otevření — podle něj se pozná neuložená změna.
  const [initialKey, setInitialKey] = useState(() => (split ? JSON.stringify(split) : null))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pickerDay, setPickerDay] = useState(null) // id dne, do kterého se přidává cvik
  const [openDay, setOpenDay] = useState(null) // rozbalený den (jen jeden najednou)
  const [askDelete, setAskDelete] = useState(false)
  const [askRemoveDay, setAskRemoveDay] = useState(null)
  const [askLeave, setAskLeave] = useState(false)

  useEffect(() => {
    if (isNew || !userId) return
    if (isBuiltin) {
      // Cizí účet (nebo už převedený split) se sem dostane jen ručně psanou adresou.
      if (!builtinOpen) navigate('/dashboard', { replace: true })
      return
    }
    getSplit(userId, id).then(({ data, error }) => {
      if (error) setError('Couldn’t load the split — check your connection and try again.')
      else if (!data) navigate('/dashboard', { replace: true })
      else {
        setSplitRaw(data)
        setInitialKey(JSON.stringify(data))
      }
    })
  }, [id, isNew, isBuiltin, builtinOpen, userId, navigate])

  // Každá úprava schová starou chybu — jinak by hláška „Give your split
  // a name" visela i po doplnění názvu až do dalšího ťuknutí na Save.
  const setSplit = (v) => {
    setError('')
    setSplitRaw(v)
  }

  const dirty = !!split && JSON.stringify(split) !== initialKey

  // Systémové „zpět" (Android tlačítko, gesto, prohlížeč) nesmí tiše zahodit
  // rozdělanou úpravu. Dokud je co ztratit, leží v historii „pojistka" —
  // stejná adresa navíc. Zpět sundá jen ji (obrazovka zůstane), a místo
  // odchodu se ukáže dotaz. HashRouter neumí useBlocker, proto ručně.
  const guardArmed = useRef(false)
  const dirtyRef = useRef(false)
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])
  useEffect(() => {
    if (!dirty || location.state?.editGuard) return
    navigate(location.pathname, { state: { editGuard: true } })
    guardArmed.current = true
  }, [dirty, location, navigate])
  useEffect(() => {
    const onPop = () => {
      if (!guardArmed.current) return
      // Změny mezitím vrácené ručně → pojistka už nic nechrání, zpět
      // normálně pokračuje o krok dál.
      if (dirtyRef.current) setAskLeave(true)
      else {
        guardArmed.current = false
        window.history.back()
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  function choosePreset(p) {
    const s = {
      name: p.key === 'blank' ? '' : p.label,
      accent: SPLIT_COLORS[0],
      icon: 'barbell',
      days: p.build(),
    }
    setSplit(s)
    // Neuložená změna = cokoli jiného než nesáhnutá předloha. Zpět bez úprav
    // tak vede rovnou na výběr předlohy, bez dotazu.
    setInitialKey(JSON.stringify(s))
    setOpenDay(p.key === 'blank' ? s.days[0]?.id : null)
  }

  const patch = (fields) => setSplit((s) => ({ ...s, ...fields }))
  const patchDay = (dayId, fn) =>
    setSplit((s) => ({ ...s, days: s.days.map((d) => (d.id === dayId ? fn(d) : d)) }))

  function addDay() {
    // První volné „Day N" — po smazání dne by počet dnů dal duplicitní název.
    const taken = new Set(split.days.map((x, i) => dayName(x, i).toLowerCase()))
    let n = split.days.length + 1
    while (taken.has(`day ${n}`)) n++
    const d = { id: newDayId(), name: `Day ${n}`, exercises: [] }
    setSplit((s) => ({ ...s, days: [...s.days, d] }))
    setOpenDay(d.id)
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

  // Kontrola před uložením — vrací text chyby, nebo '' když je vše v pořádku.
  function validate(s) {
    if (!s.name.trim()) return 'Give your split a name.'
    if (!s.days.length) return 'Add at least one day.'
    const names = s.days.map((d, i) => dayName(d, i).toLowerCase())
    // Dva dny se stejným názvem by se v „next up" nedaly rozlišit — trénink
    // si pamatuje jen název, ne id dne.
    if (new Set(names).size !== names.length) return 'Two days have the same name — give each day its own.'
    if (!s.days.some((d) => d.exercises.length)) return 'Add at least one exercise to a day.'
    return ''
  }

  async function submit() {
    const problem = validate(split)
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    const days = split.days.map((d, i) => ({ ...d, name: dayName(d, i) }))
    setSaving(true)
    // Vestavěný se ukládá jako NOVÝ vlastní split (bez id).
    const body = { ...split, name: split.name.trim(), days }
    if (isBuiltin) delete body.id
    const { data, error } = await saveSplit(userId, body)
    setSaving(false)
    if (error) {
      setError(error.message || 'Couldn’t save the split — try again.')
      return
    }
    // Nový nebo převedený split se rovnou stává aktivním — kvůli tomu ho
    // člověk zakládal. Úprava stávajícího aktivitu nemění.
    if (isNew || isBuiltin) setActiveSplit(userId, data?.id ?? null)
    // convertedId: Dashboard pak nenabízí „Bring back" vedle převedené kopie.
    if (isBuiltin) setSplitPrefs(userId, { builtinHidden: true, convertedId: data?.id ?? null })
    guardArmed.current = false
    setInitialKey(JSON.stringify(split))
    navigate('/dashboard')
  }

  async function confirmDelete() {
    setAskDelete(false)
    const { error } = await deleteSplit(userId, isBuiltin ? BUILTIN_SPLIT_ID : split.id)
    if (error) setError(error.message || 'Couldn’t delete the split.')
    else {
      guardArmed.current = false
      navigate('/dashboard')
    }
  }

  function back() {
    if (dirty) setAskLeave(true)
    else if (isNew && split) setSplitRaw(null)
    else navigate('/dashboard')
  }

  const stats = useMemo(() => (split ? { days: split.days.length, exercises: exerciseTotal(split) } : null), [split])

  // ---- Krok 1: výběr předlohy (jen u nového splitu) ----
  if (isNew && !split) {
    return (
      <div className="mx-auto max-w-md p-5 pt-7">
        <TopBar title="Make new split" step="Step 1 of 2" onBack={() => navigate('/dashboard')} />
        <p className="mb-5 text-sm leading-relaxed text-gray-400">
          Pick a starting point. Everything — names, days, exercises, sets — can be changed in the next step.
        </p>
        <div className="stagger space-y-2.5">
          {SPLIT_PRESETS.map((p) => {
            const preview = p.key === 'blank' ? [] : p.build()
            return (
              <button
                key={p.key}
                onClick={() => choosePreset(p)}
                className="card tap tap-soft flex w-full items-start gap-3 p-4 text-left"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line">
                  <Gl name={p.key === 'blank' ? 'doc' : 'barbell'} size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-white">{p.label}</span>
                  <span className="block text-xs text-gray-500">{p.hint}</span>
                  {preview.length > 0 && (
                    <span className="mt-2 flex flex-wrap gap-1">
                      {preview.map((d) => (
                        <span
                          key={d.id}
                          className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold text-gray-300"
                        >
                          {d.name}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                <ChevronRight size={18} className="mt-3 shrink-0 text-gray-500" />
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  if (!split) {
    return (
      <div className="mx-auto max-w-md p-5 pt-7">
        <TopBar title="Change your split" onBack={() => navigate('/dashboard')} />
        {error ? (
          <div className="card text-center">
            <p className="text-sm text-gray-300">{error}</p>
            <button
              onClick={() => navigate('/dashboard')}
              className="mt-3 rounded-xl border border-line px-4 py-2 text-sm text-gray-200 active:scale-95"
            >
              Back to training
            </button>
          </div>
        ) : (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card h-20 animate-pulse bg-card/60" />
            ))}
          </div>
        )}
      </div>
    )
  }

  // ---- Krok 2: editor ----
  return (
    <div className="mx-auto max-w-md px-5 pt-7">
      <TopBar
        title={isNew ? 'Make new split' : 'Change your split'}
        step={isNew ? 'Step 2 of 2' : null}
        onBack={back}
      />

      {isBuiltin && (
        <p className="mb-4 rounded-xl border border-line bg-card/60 px-3 py-2.5 text-xs leading-relaxed text-gray-400">
          Saving turns Upper / Lower into your own split — synced to your account and editable any time. Your
          workout history stays as it is.
        </p>
      )}

      {/* Identita splitu — živý náhled, jak bude vypadat v Tréninku. */}
      <section
        className="card relative mb-4 overflow-hidden p-5"
        style={{ borderColor: routineTint(split.accent, 0.35) }}
      >
        <span
          className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full blur-3xl"
          style={{ background: split.accent, opacity: 0.2 }}
        />
        <div className="relative flex items-center gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border"
            style={{ borderColor: routineTint(split.accent, 0.4), background: routineTint(split.accent, 0.12) }}
          >
            <Gl name={split.icon} size={28} />
          </span>
          <div className="min-w-0 flex-1">
            <label htmlFor="split-name" className="block text-[10px] font-bold uppercase tracking-widest text-gray-500">
              Split name
            </label>
            <input
              id="split-name"
              className="w-full bg-transparent text-2xl font-extrabold tracking-tight text-white outline-none placeholder:text-gray-600"
              value={split.name}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder="e.g. Push Pull Legs"
              maxLength={40}
            />
          </div>
        </div>
        <p className="relative mt-3 text-xs text-gray-400">
          {plural(stats.days, 'day')} · {plural(stats.exercises, 'exercise')}
        </p>

        <div className="relative mt-4 border-t border-line pt-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-gray-500">Color</p>
          <div className="flex flex-wrap gap-2.5">
            {SPLIT_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => patch({ accent: c })}
                className="h-8 w-8 rounded-full transition active:scale-90"
                style={{
                  background: c,
                  boxShadow: split.accent === c ? `0 0 0 3px rgb(var(--color-card)), 0 0 0 5px ${c}` : 'none',
                }}
                aria-label={`Color ${c}`}
                aria-pressed={split.accent === c}
              />
            ))}
          </div>

          <p className="mb-2 mt-4 text-[10px] font-bold uppercase tracking-widest text-gray-500">Icon</p>
          <div className="flex flex-wrap gap-2">
            {SPLIT_ICONS.map((g) => (
              <button
                key={g}
                onClick={() => patch({ icon: g })}
                className="flex h-10 w-10 items-center justify-center rounded-xl border transition active:scale-90"
                style={{
                  borderColor: split.icon === g ? split.accent : 'rgb(var(--color-line))',
                  background: split.icon === g ? routineTint(split.accent, 0.15) : 'transparent',
                }}
                aria-label={`Icon ${g}`}
                aria-pressed={split.icon === g}
              >
                <Gl name={g} size={22} />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Dny */}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Days</h2>
          <span className="text-[11px] text-gray-500">They rotate in this order</span>
        </div>
        <div className="space-y-2.5">
          {split.days.map((d, i) => (
            <DayCard
              key={d.id}
              day={d}
              index={i}
              total={split.days.length}
              accent={split.accent}
              open={openDay === d.id}
              onToggle={() => setOpenDay((o) => (o === d.id ? null : d.id))}
              onRename={(name) => patchDay(d.id, (x) => ({ ...x, name }))}
              onMove={(delta) => moveDay(i, delta)}
              onRemove={() => (d.exercises.length ? setAskRemoveDay(d) : removeDay(d.id))}
              onAddExercise={() => setPickerDay(d.id)}
              onChangeExercises={(fn) => patchDay(d.id, (x) => ({ ...x, exercises: fn(x.exercises) }))}
            />
          ))}
          {split.days.length === 0 && (
            <p className="card py-6 text-center text-sm text-gray-400">No days yet — add your first one.</p>
          )}
        </div>
        {split.days.length < MAX_DAYS ? (
          <button
            onClick={addDay}
            className="tap mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line py-3 text-sm font-semibold text-gray-300"
          >
            <PlusIcon size={18} /> Add day
          </button>
        ) : (
          <p className="mt-2.5 text-center text-xs text-gray-500">{MAX_DAYS} days is the most a split can have.</p>
        )}
      </section>

      {(!isNew || isBuiltin) && (
        <button
          onClick={() => setAskDelete(true)}
          className="mt-8 flex w-full items-center justify-center gap-1.5 py-2 text-sm text-gray-500 hover:text-danger active:scale-95"
        >
          <TrashIcon size={15} /> Delete this split
        </button>
      )}

      {/* Lišta s uložením — drží se dole, ať se nemusí rolovat přes všechny dny. */}
      <div className="sticky bottom-0 z-10 -mx-5 mt-4 border-t border-line bg-bg/95 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        {error && (
          <p className="mb-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <button
          onClick={submit}
          disabled={saving}
          className="w-full rounded-2xl py-3.5 text-lg font-bold transition active:scale-[0.98] disabled:opacity-50"
          style={{
            background: split.accent,
            color: onAccentText(split.accent),
            boxShadow: `0 10px 24px -12px ${split.accent}`,
          }}
        >
          {saving ? 'Saving…' : isNew ? 'Create split' : 'Save changes'}
        </button>
      </div>

      {pickerDay && (
        <ExercisePicker userId={userId} onPick={addExercise} onClose={() => setPickerDay(null)} />
      )}

      {askDelete && (
        <ConfirmSheet
          title={`Delete ${split.name || 'this split'}?`}
          note={
            isBuiltin
              ? 'Upper / Lower disappears from this phone. Workouts you logged stay in your history, and you can bring it back from the Training screen.'
              : `${plural(stats.days, 'day')} and ${plural(stats.exercises, 'exercise')} go away for good. Workouts you logged stay in your history.`
          }
          confirmLabel="Delete split"
          onConfirm={confirmDelete}
          onCancel={() => setAskDelete(false)}
        />
      )}
      {askRemoveDay && (
        <ConfirmSheet
          title={`Remove ${askRemoveDay.name || 'this day'}?`}
          note={`Its ${askRemoveDay.exercises.length} exercises go with it. Nothing is saved until you tap ${isNew ? 'Create split' : 'Save changes'}.`}
          confirmLabel="Remove day"
          onConfirm={() => removeDay(askRemoveDay.id)}
          onCancel={() => setAskRemoveDay(null)}
        />
      )}
      {askLeave && (
        <ConfirmSheet
          title="Discard your changes?"
          note="You have edits that aren’t saved yet."
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          onConfirm={() => {
            setAskLeave(false)
            guardArmed.current = false
            if (isNew) {
              setSplitRaw(null)
              setInitialKey(null)
              setError('')
            } else navigate('/dashboard')
          }}
          onCancel={() => setAskLeave(false)}
        />
      )}
    </div>
  )
}

function TopBar({ title, step, onBack }) {
  return (
    <header className="mb-5 flex items-center gap-3">
      <button
        onClick={onBack}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-gray-400 active:scale-95"
        aria-label="Back"
      >
        <ChevronRight size={18} className="rotate-180" />
      </button>
      <div className="min-w-0">
        {step && <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">{step}</p>}
        <h1 className="truncate text-xl font-extrabold tracking-tight text-white">{title}</h1>
      </div>
    </header>
  )
}

// Jeden den splitu. Sbalený: číslo, název, počet cviků a jejich seznam.
// Rozbalený: přejmenování, pořadí dne, cviky se sériemi/opáčky a přidání.
function DayCard({
  day,
  index,
  total,
  accent,
  open,
  onToggle,
  onRename,
  onMove,
  onRemove,
  onAddExercise,
  onChangeExercises,
}) {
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
  const count = day.exercises.length

  return (
    <div
      className="card overflow-hidden p-0 transition-[border-color] duration-200"
      style={{ borderColor: open ? routineTint(accent, 0.5) : undefined }}
    >
      {/* Hlavička — ťuknutím se den rozbalí / sbalí. */}
      <button onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3.5 text-left" aria-expanded={open}>
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold"
          style={{ background: routineTint(accent, 0.15), color: routineTint(accent, 1) }}
        >
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-white">{dayName(day, index)}</span>
          <span className={`block truncate text-[11px] ${count ? 'text-gray-500' : 'text-amber-400/80'}`}>
            {count
              ? `${plural(count, 'exercise')} · ${day.exercises
                  .slice(0, 3)
                  .map((e) => e.name)
                  .join(', ')}${count > 3 ? '…' : ''}`
              : 'Empty — won’t show up until you add exercises'}
          </span>
        </span>
        <ChevronRight
          size={18}
          className={`shrink-0 text-gray-500 transition-transform duration-200 ${open ? '-rotate-90' : 'rotate-90'}`}
        />
      </button>

      {open && (
        <div className="border-t border-line px-4 pb-4 pt-3 animate-fade-up">
          <div className="flex items-center gap-1.5">
            <input
              className="min-w-0 flex-1 rounded-xl border border-line bg-transparent px-3 py-2 text-sm font-semibold text-white outline-none focus:border-accent"
              value={day.name}
              onChange={(e) => onRename(e.target.value)}
              placeholder={`Day ${index + 1}`}
              maxLength={40}
              aria-label="Day name"
            />
            <IconBtn label="Move day up" disabled={index === 0} onClick={() => onMove(-1)}>
              <ChevronRight size={16} className="-rotate-90" />
            </IconBtn>
            <IconBtn label="Move day down" disabled={index === total - 1} onClick={() => onMove(1)}>
              <ChevronRight size={16} className="rotate-90" />
            </IconBtn>
            <IconBtn label="Remove day" danger onClick={onRemove}>
              <TrashIcon size={16} />
            </IconBtn>
          </div>

          <div className="mt-3 space-y-2">
            {count === 0 && (
              <p className="rounded-xl border border-dashed border-line py-4 text-center text-xs text-gray-500">
                No exercises yet — add the first one below.
              </p>
            )}
            {day.exercises.map((ex, i) => (
              <div key={`${ex.name}-${i}`} className="rounded-xl border border-line bg-white/[0.02] px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex flex-col">
                    <button
                      onClick={() => moveEx(i, -1)}
                      disabled={i === 0}
                      className="-m-1 p-1.5 text-gray-500 active:scale-90 disabled:opacity-25"
                      aria-label="Move exercise up"
                    >
                      <ChevronRight size={14} className="-rotate-90" />
                    </button>
                    <button
                      onClick={() => moveEx(i, 1)}
                      disabled={i === count - 1}
                      className="-m-1 p-1.5 text-gray-500 active:scale-90 disabled:opacity-25"
                      aria-label="Move exercise down"
                    >
                      <ChevronRight size={14} className="rotate-90" />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{ex.name}</p>
                    <p className="text-[11px] capitalize text-gray-500">
                      {MUSCLE_LABELS[ex.muscle_group] || ex.muscle_group}
                    </p>
                  </div>
                  <button
                    onClick={() => onChangeExercises((list) => list.filter((_, idx) => idx !== i))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:text-danger active:scale-90"
                    aria-label={`Remove ${ex.name}`}
                  >
                    <XIcon size={15} />
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-2 pl-6 text-xs text-gray-400">
                  <div className="flex items-center rounded-lg border border-line">
                    <button
                      onClick={() => setEx(i, { sets: Math.max(1, (ex.sets || 1) - 1) })}
                      className="flex h-8 w-8 items-center justify-center text-gray-300 active:scale-90"
                      aria-label="Fewer sets"
                    >
                      −
                    </button>
                    <span className="min-w-[3.25rem] text-center text-white tabular-nums">
                      {ex.sets || 1} <span className="text-gray-500">{(ex.sets || 1) === 1 ? 'set' : 'sets'}</span>
                    </span>
                    <button
                      onClick={() => setEx(i, { sets: Math.min(10, (ex.sets || 1) + 1) })}
                      className="flex h-8 w-8 items-center justify-center text-gray-300 active:scale-90"
                      aria-label="More sets"
                    >
                      +
                    </button>
                  </div>
                  <input
                    className="ml-auto h-8 w-20 rounded-lg border border-line bg-transparent px-2 text-center text-white outline-none focus:border-accent"
                    value={ex.reps || ''}
                    onChange={(e) => setEx(i, { reps: e.target.value.slice(0, 12) })}
                    placeholder="—"
                    aria-label="Target reps"
                  />
                  <span className="text-gray-500">reps</span>
                </div>

                {/* Jednoruční cvik — každá strana jde v tréninku jako vlastní
                    série (1L, 1R…), ať se dají zapsat různá čísla pro každou ruku. */}
                <button
                  onClick={() => setEx(i, { unilateral: !ex.unilateral })}
                  className="ml-6 mt-1 flex items-center gap-2 py-1.5 text-xs active:scale-95"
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
                    One side at a time
                  </span>
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={onAddExercise}
            className="tap mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-sm font-semibold"
            style={{ borderColor: routineTint(accent, 0.5), color: routineTint(accent, 1) }}
          >
            <PlusIcon size={16} /> Add exercise
          </button>
        </div>
      )}
    </div>
  )
}

function IconBtn({ label, onClick, disabled, danger, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-gray-400 active:scale-90 disabled:opacity-25 ${
        danger ? 'hover:text-danger' : ''
      }`}
      aria-label={label}
    >
      {children}
    </button>
  )
}
