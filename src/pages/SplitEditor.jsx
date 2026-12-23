// Vlastní split — založení i úprava („Make new split" / „Change your split").
//
// Nový split začíná výběrem předlohy (PPL, Bro split, prázdný…), ať člověk
// nestojí nad prázdnou obrazovkou. Pak editor: název + vzhled nahoře, pod
// tím dny. Den je sbalený do jednoho řádku se seznamem cviků; ťuknutím se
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
import { DEFAULT_ROUTINES, onAccentText, routineTint } from '../lib/routines'
import { MUSCLE_LABELS } from '../lib/exercises'
import { isOwner } from '../lib/owner'
import ExercisePicker from '../components/ExercisePicker'
import ConfirmSheet from '../components/ConfirmSheet'
import ActionSheet from '../components/ActionSheet'
import { useKeyboardInset } from '../lib/useKeyboardInset'
import { haptic } from '../lib/native'
import { Gl } from '../components/glyphs'
import {
  PlusIcon,
  MinusIcon,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  CheckIcon,
  MoreIcon,
} from '../components/icons'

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
// Jména barev palety ve stejném pořadí jako SPLIT_COLORS. Sbalený řádek
// „Color" potřebuje slovo vedle vzorku (barva nesmí být jediný znak) a
// čtečka dřív slyšela jen „Color 4 of 8".
const COLOR_NAMES = ['Blue', 'Red', 'Green', 'Amber', 'Purple', 'Pink', 'Teal', 'Steel']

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
  const [dayMenu, setDayMenu] = useState(null) // id dne s otevřenou nabídkou „⋯"
  // Výběr ikony je sbalený do jednoho řádku: ikona se volí jednou za život
  // splitu a osm barevných glyfů v řadě dělalo z první obrazovky paletu nálepek.
  const [iconOpen, setIconOpen] = useState(false)
  // Barva stejně: osm jasných ploch zabíralo čtvrtinu obrazovky nad seznamem
  // dnů, kvůli kterému sem člověk chodí.
  const [colorOpen, setColorOpen] = useState(false)
  const keyboard = useKeyboardInset()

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
      <div className="mx-auto max-w-md px-4 pb-8 pt-4">
        <TopBar title="New split" step="Step 1 of 2" onBack={() => navigate('/dashboard')} />
        <p className="text-sm text-ink2">
          Pick a starting point. Names, days, exercises and sets can all be changed in the next step.
        </p>
        <div className="mt-4">
          {SPLIT_PRESETS.map((p) => {
            const preview = p.key === 'blank' ? [] : p.build()
            return (
              <button key={p.key} onClick={() => choosePreset(p)} className="row">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold text-ink">{p.label}</span>
                  <span className="block break-words text-sm text-ink2">
                    {p.hint}
                    {preview.length > 0 ? `: ${preview.map((d) => d.name).join(', ')}` : ''}
                  </span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-ink3" />
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  if (!split) {
    return (
      <div className="mx-auto max-w-md px-4 pt-4">
        <TopBar title="Edit split" onBack={() => navigate('/dashboard')} />
        {error ? (
          <div role="alert">
            <p className="text-ink">{error}</p>
            <button onClick={() => navigate('/dashboard')} className="btn-secondary mt-4 w-full">
              Back to plans
            </button>
          </div>
        ) : (
          <p className="text-sm text-ink2" aria-busy="true">
            Loading…
          </p>
        )}
      </div>
    )
  }

  const saveLabel = isNew ? 'Create a split' : 'Save changes'
  const menuIndex = split.days.findIndex((d) => d.id === dayMenu)
  const menuDay = menuIndex >= 0 ? split.days[menuIndex] : null
  // Uložená barva nemusí být z palety (starší splity, převedený Upper/Lower).
  // Pak ukážeme její vzorek tak, jak ho kreslí Plány, a slovo „Custom" —
  // dřív v takovém případě nebyla označená žádná plocha.
  const colorIndex = SPLIT_COLORS.indexOf(split.accent)
  const colorName = colorIndex >= 0 ? COLOR_NAMES[colorIndex] || `Color ${colorIndex + 1}` : 'Custom'

  // ---- Krok 2: editor ----
  return (
    // Dole je přilepená lišta s uložením — obsah pod ní musí jít odrolovat celý.
    <div className="mx-auto max-w-md px-4 pt-4 pb-[calc(128px+env(safe-area-inset-bottom))]">
      <TopBar title={isNew ? 'New split' : 'Edit split'} step={isNew ? 'Step 2 of 2' : null} onBack={back} />

      {isBuiltin && (
        <p className="mb-4 rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink2">
          Saving turns Upper / Lower into your own split, synced to your account and editable any time. Your workout
          history stays as it is.
        </p>
      )}

      {/* Identita splitu: název, barva (vzorek u názvu v Plánech) a ikona. */}
      <section>
        <label htmlFor="split-name" className="block text-sm text-ink2">
          Split name
        </label>
        <input
          id="split-name"
          className="input mt-1 font-semibold"
          value={split.name}
          onChange={(e) => patch({ name: e.target.value })}
          placeholder="e.g. Push Pull Legs"
          maxLength={40}
        />
        <p className="mt-2 text-sm text-ink2 tabular-nums">
          <span className="whitespace-nowrap">{plural(stats.days, 'day')}</span> ·{' '}
          <span className="whitespace-nowrap">{plural(stats.exercises, 'exercise')}</span>
        </p>

        {/* Barva a ikona: dva tiché řádky, mřížka až po ťuknutí. Volí se
            jednou za život splitu, takže nemají stát nad seznamem dnů. */}
        <div className="mt-4 border-t border-line">
          <button
            onClick={() => setColorOpen((o) => !o)}
            className="row"
            aria-expanded={colorOpen}
            aria-controls="split-color-grid"
          >
            <span id="split-color-label" className="min-w-0 flex-1 text-ink">
              Color
            </span>
            {/* Stejný čtvereček-vzorek jako u názvu splitu v Plánech. */}
            <span
              aria-hidden="true"
              className="h-3 w-3 shrink-0 rounded-[4px]"
              style={{ background: routineTint(split.accent, 1) }}
            />
            <span className="text-sm text-ink2">{colorName}</span>
            {colorOpen ? (
              <ChevronUp size={18} className="shrink-0 text-ink2" />
            ) : (
              <ChevronDown size={18} className="shrink-0 text-ink2" />
            )}
          </button>
          {colorOpen && (
            // Mřížka 4×2: osm koleček v řadě se na 375 px nevešlo. Barevná
            // plocha je celý cíl pro palec (44 pt), ne kolečko uvnitř.
            <div
              id="split-color-grid"
              className="grid grid-cols-4 gap-2 pb-3"
              role="group"
              aria-labelledby="split-color-label"
            >
              {SPLIT_COLORS.map((c, i) => {
                const on = split.accent === c
                return (
                  <button
                    key={c}
                    onClick={() => patch({ accent: c })}
                    // Vybraná barva nese fajfku a obrys — ne jen jiný odstín.
                    className={`flex h-11 items-center justify-center rounded-xl ${
                      on ? 'outline outline-2 outline-offset-2 outline-ink' : ''
                    }`}
                    style={{ background: c, color: onAccentText(c) }}
                    aria-label={`Color: ${COLOR_NAMES[i] || i + 1}`}
                    aria-pressed={on}
                  >
                    {on && <CheckIcon size={20} />}
                  </button>
                )
              })}
            </div>
          )}

          {/* Glyfy ikon jsou tu jednobarevné siluety — jsou to ovládací
              prvky, ne ilustrace; uložená hodnota (klíč glyfu) se nemění. */}
          <button
            onClick={() => setIconOpen((o) => !o)}
            className="row"
            aria-expanded={iconOpen}
            aria-controls="split-icon-grid"
          >
            <span id="split-icon-label" className="min-w-0 flex-1 text-ink">
              Icon
            </span>
            <Gl name={split.icon} tone="slate" size={22} style={MONO_GLYPH} />
            <span className="text-sm capitalize text-ink2">{split.icon}</span>
            {iconOpen ? (
              <ChevronUp size={18} className="shrink-0 text-ink2" />
            ) : (
              <ChevronDown size={18} className="shrink-0 text-ink2" />
            )}
          </button>
          {iconOpen && (
            <div
              id="split-icon-grid"
              className="grid grid-cols-4 gap-2 pb-3"
              role="group"
              aria-labelledby="split-icon-label"
            >
              {SPLIT_ICONS.map((g) => {
                const on = split.icon === g
                return (
                  <button
                    key={g}
                    onClick={() => patch({ icon: g })}
                    className={`flex h-11 items-center justify-center gap-1 rounded-xl border-2 ${
                      on ? 'border-ink bg-raised text-ink' : 'border-line'
                    }`}
                    aria-label={`Icon: ${g}`}
                    aria-pressed={on}
                  >
                    <Gl name={g} tone="slate" size={22} style={MONO_GLYPH} />
                    {on && <CheckIcon size={16} />}
                  </button>
                )
              })}
            </div>
          )}
          {/* Až na konci: jako první potomek by řádku nad sebou vzal
              pravidlo .row:first-child a dělicí linka by se zdvojila. */}
          <MonoGlyphFilter />
        </div>
      </section>

      {/* Dny */}
      <section className="mt-8">
        <h2 className="sec-title">Days</h2>
        <p className="mt-1 text-sm text-ink2">They rotate in this order. Tap a day to edit its exercises.</p>
        {/* Seznam = řádky s dělicí linkou, ne stoh karet; rozbalený den se
            otevře přímo pod svým řádkem bez dalšího rámečku. */}
        <div className="mt-3 border-y border-line">
          {split.days.map((d, i) => (
            <DayRow
              key={d.id}
              day={d}
              index={i}
              open={openDay === d.id}
              onToggle={() => setOpenDay((o) => (o === d.id ? null : d.id))}
              onRename={(name) => patchDay(d.id, (x) => ({ ...x, name }))}
              onMenu={() => setDayMenu(d.id)}
              onAddExercise={() => setPickerDay(d.id)}
              onChangeExercises={(fn) => patchDay(d.id, (x) => ({ ...x, exercises: fn(x.exercises) }))}
            />
          ))}
          {split.days.length === 0 && <p className="py-3 text-sm text-ink2">No days yet. Add your first one.</p>}
        </div>
        {split.days.length < MAX_DAYS ? (
          <button onClick={addDay} className="btn-secondary mt-3 w-full">
            <PlusIcon size={18} /> Add day
          </button>
        ) : (
          <p className="mt-3 text-sm text-ink2">{MAX_DAYS} days is the most a split can have.</p>
        )}
      </section>

      {/* Smazání až na konci stránky, daleko od uložení. */}
      {(!isNew || isBuiltin) && (
        <div className="mt-12 border-t border-line pt-4">
          <button onClick={() => setAskDelete(true)} className="btn-danger w-full">
            Delete split
          </button>
        </div>
      )}

      {/* Lišta s uložením — drží se dole, ať se nemusí rolovat přes všechny
          dny. Nad klávesnicí se zvedne (webview na iPhonu stránku nezmenší).
          Když je otevřený výběr cviku, lišta se schová, ať nesvítí pod ním. */}
      {!pickerDay && (
        <div className="dock" style={keyboard ? { bottom: keyboard, paddingBottom: 12 } : undefined}>
          <div className="mx-auto max-w-md">
            {error && (
              <p className="mb-2 text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            <button onClick={submit} disabled={saving} className="btn-primary w-full">
              {saving ? 'Saving…' : saveLabel}
            </button>
          </div>
        </div>
      )}

      {pickerDay && (
        <ExercisePicker userId={userId} onPick={addExercise} onClose={() => setPickerDay(null)} />
      )}

      {menuDay && (
        <ActionSheet
          title={dayName(menuDay, menuIndex)}
          onClose={() => setDayMenu(null)}
          actions={[
            { label: 'Move day up', disabled: menuIndex === 0, onSelect: () => moveDay(menuIndex, -1) },
            {
              label: 'Move day down',
              disabled: menuIndex === split.days.length - 1,
              onSelect: () => moveDay(menuIndex, 1),
            },
            {
              label: 'Remove day',
              danger: true,
              onSelect: () => (menuDay.exercises.length ? setAskRemoveDay(menuDay) : removeDay(menuDay.id)),
            },
          ]}
        />
      )}

      {askDelete && (
        <ConfirmSheet
          title={`Delete ${split.name || 'this split'}?`}
          note={
            isBuiltin
              ? 'Upper / Lower disappears from this phone. Workouts you logged stay in your history, and you can bring it back from the Plans screen.'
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
          note={`Its ${plural(askRemoveDay.exercises.length, 'exercise')} go with it. Nothing is saved until you tap ${saveLabel}.`}
          confirmLabel="Remove day"
          onConfirm={() => removeDay(askRemoveDay.id)}
          onCancel={() => setAskRemoveDay(null)}
        />
      )}
      {askLeave && (
        <ConfirmSheet
          title="Discard your changes?"
          note="You have edits that aren’t saved yet."
          confirmLabel="Discard changes"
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

// Barevný glyf jako jednobarevná silueta v barvě textu. Samotný šedý tón
// (slate) nestačil: přechod do světlé hrany se na světlém tématu ztrácel a
// činka nebyla skoro vidět. Filtr zalije tvar glyfu barvou `currentColor`
// tohohle <svg> (token ink2), takže drží kontrast ve všech tématech a
// glyphs.jsx se kvůli tomu nemusí měnit.
const MONO_GLYPH = { filter: 'url(#split-glyph-mono)' }
function MonoGlyphFilter() {
  return (
    <svg width="0" height="0" className="absolute text-ink2" aria-hidden="true" focusable="false">
      <filter id="split-glyph-mono" colorInterpolationFilters="sRGB">
        <feFlood floodColor="currentColor" />
        <feComposite in2="SourceAlpha" operator="in" />
      </filter>
    </svg>
  )
}

// Zpět je všude v appce samotná ikona na vlastním řádku vlevo nahoře a nadpis
// až pod ní; krok průvodce je proto podtitulek, ne text vedle šipky.
function TopBar({ title, step, onBack }) {
  return (
    <header className="mb-4">
      <button onClick={onBack} className="btn-icon -ml-3" aria-label="Back">
        <ChevronLeft size={22} />
      </button>
      <h1 className="screen-title mt-1">{title}</h1>
      {step && <p className="mt-1 text-sm text-ink2">{step}</p>}
    </header>
  )
}

// Jeden den splitu jako řádek seznamu. Sbalený: pořadí, název, počet cviků
// a jejich seznam. Rozbalený: přejmenování, nabídka dne (pořadí, odebrání),
// cviky se sériemi / opáčky a přidání. Jednoruční zápis je v nabídce cviku.
function DayRow({ day, index, open, onToggle, onRename, onMenu, onAddExercise, onChangeExercises }) {
  // Index cviku s otevřenou nabídkou „⋯" (jednoruční zápis, pořadí, odebrání).
  const [menuEx, setMenuEx] = useState(null)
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
  const bumpSets = (i, ex, delta) => {
    haptic('tap')
    setEx(i, { sets: Math.min(10, Math.max(1, (ex.sets || 1) + delta)) })
  }
  const count = day.exercises.length
  const menuExercise = menuEx != null ? day.exercises[menuEx] : null

  return (
    <div className="border-t border-line first:border-t-0">
      {/* Hlavička — ťuknutím se den rozbalí / sbalí. */}
      <button onClick={onToggle} className="row" aria-expanded={open}>
        <span className="t-num w-6 shrink-0 text-center text-2xl text-ink2" aria-hidden="true">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink">{dayName(day, index)}</span>
          <span className={`block break-words text-sm ${count ? 'text-ink2' : 'text-warn'}`}>
            {count ? (
              <>
                <span className="whitespace-nowrap">{plural(count, 'exercise')}</span>
                {` · ${day.exercises
                  .slice(0, 3)
                  .map((e) => e.name)
                  .join(', ')}${count > 3 ? ` and ${count - 3} more` : ''}`}
              </>
            ) : (
              'Empty. It won’t show up until you add exercises.'
            )}
          </span>
        </span>
        {open ? (
          <ChevronUp size={18} className="shrink-0 text-ink2" />
        ) : (
          <ChevronDown size={18} className="shrink-0 text-ink2" />
        )}
      </button>

      {open && (
        // Bez vlastního rámečku: obsah patří k řádku nad sebou. Větší spodní
        // odsazení oddělí konec dne od dalšího řádku seznamu.
        <div className="pb-6">
          <div className="flex items-end gap-1">
            <label className="block min-w-0 flex-1">
              <span className="block text-sm text-ink2">Day name</span>
              <input
                className="input mt-1 font-semibold"
                value={day.name}
                onChange={(e) => onRename(e.target.value)}
                placeholder={`Day ${index + 1}`}
                maxLength={40}
              />
            </label>
            {/* Pořadí dne a jeho odebrání: zřídka, proto v nabídce s popisky
                místo tří ikon vedle sebe (koš ležel hned u šipek). */}
            <button onClick={onMenu} className="btn-icon -mr-2 h-12" aria-label={`Move or remove ${dayName(day, index)}`}>
              <MoreIcon size={22} />
            </button>
          </div>

          <div className="mt-3">
            {count === 0 && <p className="py-2 text-sm text-ink2">No exercises yet. Add the first one below.</p>}
            {day.exercises.map((ex, i) => {
              const sets = ex.sets || 1
              return (
                <div key={`${ex.name}-${i}`} className="border-t border-line py-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold text-ink">{ex.name}</p>
                      {/* Jednoruční zápis se přepíná v nabídce „⋯"; tady je
                          vidět slovem, ať se stav neschová za ťuknutí. */}
                      <p className="break-words text-sm text-ink2">
                        {MUSCLE_LABELS[ex.muscle_group] || ex.muscle_group}
                        {ex.unilateral ? ' · one side at a time' : ''}
                      </p>
                    </div>
                    {/* Šipky pořadí zůstaly přímo (pořadí se mění častěji než
                        cokoli v nabídce), ale v hlavičce cviku: vlastní třetí
                        řádek pod opáčky natahoval každý cvik. Každá má plnou
                        zónu 44×44 a mezi sebou mezeru. Odebrání je v nabídce
                        „⋯" — jedno ťuknutí vedle šipky nesmí cvik smazat. */}
                    <div className="-mr-2 -mt-2 flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => moveEx(i, -1)}
                        disabled={i === 0}
                        className="btn-icon disabled:opacity-40"
                        aria-label={`Move ${ex.name} up`}
                      >
                        <ChevronUp size={22} />
                      </button>
                      <button
                        onClick={() => moveEx(i, 1)}
                        disabled={i === count - 1}
                        className="btn-icon disabled:opacity-40"
                        aria-label={`Move ${ex.name} down`}
                      >
                        <ChevronDown size={22} />
                      </button>
                      <button
                        onClick={() => setMenuEx(i)}
                        className="btn-icon"
                        aria-label={`More actions for ${ex.name}`}
                      >
                        <MoreIcon size={22} />
                      </button>
                    </div>
                  </div>

                  {/* Série a opáčka v jednom řádku. Na 375 px s velkým písmem
                      se nevejdou — pak se opáčka zalomí pod série i se svým
                      popiskem, takže nikdy nezůstanou bez souvislosti. */}
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-ink2">Sets</span>
                      <div className="flex items-center gap-1" role="group" aria-label={`Sets for ${ex.name}`}>
                        <button
                          onClick={() => bumpSets(i, ex, -1)}
                          disabled={sets <= 1}
                          className="btn-secondary h-11 min-h-0 w-11 px-0"
                          aria-label="One set fewer"
                        >
                          <MinusIcon size={18} />
                        </button>
                        <span className="min-w-[2rem] text-center font-bold text-ink tabular-nums" aria-live="polite">
                          {sets}
                        </span>
                        <button
                          onClick={() => bumpSets(i, ex, 1)}
                          disabled={sets >= 10}
                          className="btn-secondary h-11 min-h-0 w-11 px-0"
                          aria-label="One set more"
                        >
                          <PlusIcon size={18} />
                        </button>
                      </div>
                    </div>
                    <label className="flex items-center gap-2">
                      <span className="text-sm text-ink2">Reps</span>
                      {/* Šířka v rem: roste s písmem, „10–14" se vejde vždy. */}
                      <input
                        className="input h-11 min-h-0 w-24 px-2 text-center font-bold tabular-nums"
                        value={ex.reps || ''}
                        onChange={(e) => setEx(i, { reps: e.target.value.slice(0, 12) })}
                        placeholder="8–12"
                        aria-label={`Target reps for ${ex.name}`}
                      />
                    </label>
                  </div>
                </div>
              )
            })}
          </div>

          <button onClick={onAddExercise} className="btn-secondary mt-2 w-full">
            <PlusIcon size={18} /> Add exercise
          </button>
        </div>
      )}

      {menuExercise && (
        <ActionSheet
          title={menuExercise.name}
          onClose={() => setMenuEx(null)}
          actions={[
            // Jednoruční cvik — každá strana jde v tréninku jako vlastní série
            // (1L, 1R…), ať se dají zapsat různá čísla pro každou ruku.
            // Nastavuje se jednou, proto tady a ne jako řádek u každého cviku.
            {
              label: 'Log one side at a time',
              hint: menuExercise.unilateral ? 'On' : 'Off',
              onSelect: () => setEx(menuEx, { unilateral: !menuExercise.unilateral }),
            },
            { label: 'Move up', disabled: menuEx === 0, onSelect: () => moveEx(menuEx, -1) },
            { label: 'Move down', disabled: menuEx === count - 1, onSelect: () => moveEx(menuEx, 1) },
            {
              label: 'Remove exercise',
              danger: true,
              onSelect: () => onChangeExercises((list) => list.filter((_, idx) => idx !== menuEx)),
            },
          ]}
        />
      )}
    </div>
  )
}
