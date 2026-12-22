// Výživa — denní trackování kalorií a maker. Nastavíš cíl (ručně nebo
// spočítáš z váhy), přidáváš jídla (z databáze potravin i vlastní),
// vidíš „snědeno vs. cíl" a log dne. Data drží backend.
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  getNutritionGoal,
  setNutritionGoal,
  getFoodLog,
  addFood,
  deleteFood,
  getProfile,
} from '../lib/backend'
import { FOODS, scaleFood, calcGoal, foodGlyph } from '../lib/foods'
import FoodGlyph from '../components/foodGlyphs'
import { searchFoods, lookupBarcode } from '../lib/openfoodfacts'
import NutritionTrend from '../components/NutritionTrend'
import BarcodeScanner from '../components/BarcodeScanner'
import ConfirmSheet from '../components/ConfirmSheet'
import { ChevronLeft, ChevronRight, TrashIcon, XIcon, SearchIcon } from '../components/icons'
import { useKeyboardInset } from '../lib/useKeyboardInset'

function localKey(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Klíč dne zpět na lokální datum. `new Date('2026-12-23')` se čte jako
// půlnoc UTC — na západ od Greenwiche to je ještě předchozí den, takže šipka
// „o den zpět" tam skákala o dva dny a „vpřed" se nehnula z místa.
function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en')

const DEFAULT_GOAL = { calories: 2200, protein: 150, carbs: 220, fat: 70 }

export default function Nutrition() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const [goal, setGoal] = useState(null)
  const [log, setLog] = useState([])
  const [bodyweight, setBodyweight] = useState(0)
  const [date, setDate] = useState(() => localKey(new Date()))
  const [adding, setAdding] = useState(false)
  const [editingGoal, setEditingGoal] = useState(false)
  const [askDelete, setAskDelete] = useState(null) // jídlo čekající na potvrzení smazání
  const [loading, setLoading] = useState(true)

  function reloadLog() {
    return getFoodLog(user.id).then(({ data }) => setLog(data || []))
  }

  useEffect(() => {
    if (!userId) return
    Promise.all([
      getNutritionGoal(userId),
      getFoodLog(userId),
      getProfile(userId),
    ]).then(([g, l, p]) => {
      setGoal(g.data || DEFAULT_GOAL)
      setLog(l.data || [])
      setBodyweight(Number(p.data?.bodyweight) || 0)
      setLoading(false)
    })
  }, [userId])

  // Jídla vybraného dne + součty.
  const dayFoods = useMemo(() => log.filter((f) => f.date === date), [log, date])
  const totals = useMemo(
    () =>
      dayFoods.reduce(
        (t, f) => ({
          kcal: t.kcal + f.kcal,
          protein: t.protein + f.protein,
          carbs: t.carbs + f.carbs,
          fat: t.fat + f.fat,
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [dayFoods]
  )

  function shiftDay(delta) {
    const d = fromKey(date)
    d.setDate(d.getDate() + delta)
    setDate(localKey(d))
  }
  const isToday = date === localKey(new Date())
  const dayLabel = isToday
    ? 'Today'
    : fromKey(date).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })

  async function onAdd(entry) {
    await addFood(user.id, { ...entry, date })
    setAdding(false)
    await reloadLog()
  }
  async function onDelete(id) {
    await deleteFood(user.id, id)
    await reloadLog()
  }
  async function saveGoal(g) {
    const { data } = await setNutritionGoal(user.id, g)
    setGoal(data)
    setEditingGoal(false)
  }

  if (loading) return <p className="p-6 text-ink2">Loading…</p>

  const goalKcal = Number(goal.calories) || 0
  const left = goalKcal - totals.kcal

  return (
    <div className="route-view mx-auto max-w-md px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2">
      {/* Výživa nemá spodní lištu, takže cesta zpět je nahoře. */}
      <header>
        <button onClick={() => navigate(-1)} className="btn-icon -ml-3" aria-label="Back">
          <ChevronLeft size={24} />
        </button>
        <h1 className="screen-title mt-2">Nutrition</h1>
      </header>

      {/* Navigace dní */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <button onClick={() => shiftDay(-1)} className="btn-icon border border-line" aria-label="Previous day">
          <ChevronLeft size={20} />
        </button>
        <p className="text-base font-semibold text-ink" aria-live="polite">
          {dayLabel}
        </p>
        <button
          onClick={() => shiftDay(1)}
          disabled={isToday}
          className="btn-icon border border-line disabled:opacity-45"
          aria-label="Next day"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Souhrn: jedno velké číslo, obyčejný pruh a věta, kolik zbývá.
          Stav („left" / „over") říká text, barva pruhu ho jen doprovází. */}
      <section className="mt-6" aria-label="Calories and macros">
        <p className="text-sm text-ink2">Calories</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="t-num text-6xl text-ink">{fmt(totals.kcal)}</span>
          <span className="text-base text-ink2 tabular-nums">of {fmt(goalKcal)} kcal</span>
        </p>
        <div className="mt-3">
          <Bar value={totals.kcal} max={goalKcal} label="Calories eaten against the daily goal" strong />
        </div>
        <p className="mt-2 text-sm font-semibold text-ink tabular-nums">
          {goalKcal <= 0
            ? 'No calorie goal set'
            : left >= 0
              ? `${fmt(left)} kcal left`
              : `${fmt(-left)} kcal over your goal`}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
          <Macro label="Protein" value={totals.protein} max={goal.protein} />
          <Macro label="Carbs" value={totals.carbs} max={goal.carbs} />
          <Macro label="Fat" value={totals.fat} max={goal.fat} />
        </div>
      </section>

      {/* Jediné hlavní tlačítko obrazovky. Prázdný den ho dřív zdvojoval
          druhým („Log your first food"); teď na něj jen odkazuje textem. */}
      <button onClick={() => setAdding(true)} className="btn-primary mt-6 w-full">
        Add food
      </button>
      <button onClick={() => setEditingGoal(true)} className="btn-text mt-2 w-full">
        Edit daily goal
      </button>

      {/* Log dne */}
      <section className="mt-6 border-t border-line pt-4" aria-labelledby="nutrition-log-title">
        <h2 id="nutrition-log-title" className="sec-title">
          {isToday ? 'Eaten today' : `Eaten ${dayLabel}`}
        </h2>
        {dayFoods.length === 0 ? (
          <p className="mt-1 text-sm text-ink2">
            {isToday
              ? 'Nothing logged yet. Add food by search or barcode and the calorie bar above fills as you go.'
              : 'Nothing logged on this day. Past days can be filled in too: tap Add food.'}
          </p>
        ) : (
          <ul className="mt-2">
            {dayFoods.map((f) => (
              <li key={f.id} className="row">
                <span className="shrink-0" aria-hidden="true">
                  <FoodGlyph name={foodGlyph(f.name)} size={28} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold text-ink">
                    {f.name}
                    {f.grams ? <span className="font-normal text-ink2"> · {f.grams} g</span> : null}
                  </p>
                  <p className="text-sm text-ink2 tabular-nums">
                    {fmt(f.kcal)} kcal · P {f.protein} · C {f.carbs} · F {f.fat}
                  </p>
                </div>
                <button onClick={() => setAskDelete(f)} className="btn-icon" aria-label={`Delete ${f.name}`}>
                  <TrashIcon size={20} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Týdenní trend příjmu vs. cíl — až pod logem: zapsat jídlo je častější
          než číst graf. Bez dat se nevykreslí vůbec. */}
      <div className="mt-8">
        <NutritionTrend log={log} goal={goal} />
      </div>

      {adding && <AddFoodModal dayLabel={dayLabel} onAdd={onAdd} onClose={() => setAdding(false)} />}
      {editingGoal && (
        <GoalModal
          goal={goal}
          bodyweight={bodyweight}
          onSave={saveGoal}
          onClose={() => setEditingGoal(false)}
        />
      )}
      {/* Smazání jídla dřív proběhlo hned po ťuknutí na malý koš. */}
      {askDelete && (
        <ConfirmSheet
          title={`Delete ${askDelete.name}?`}
          note={`${askDelete.grams ? `${askDelete.grams} g, ` : ''}${fmt(askDelete.kcal)} kcal will be removed from ${
            isToday ? 'today' : dayLabel
          }.`}
          confirmLabel="Delete food"
          cancelLabel="Keep it"
          onConfirm={() => {
            const id = askDelete.id
            setAskDelete(null)
            onDelete(id)
          }}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </div>
  )
}

// ---- Pruh postupu ----
// Jedna barva pro všechny pruhy: co který znamená, říká popisek vedle něj.
// Přes cíl se pruh zaplní celý a změní barvu; že je přes, říká i text.
function Bar({ value, max, label, strong }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const over = max > 0 && value > max
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-ink/10 ${strong ? 'h-3' : 'h-2'}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div className={`h-full rounded-full ${over ? 'bg-warn' : 'bg-ink'}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

// ---- Makro se štítkem ----
function Macro({ label, value, max }) {
  const v = Math.round(value)
  const m = Number(max) || 0
  return (
    <div className="min-w-0">
      <p className="text-sm text-ink2">{label}</p>
      {/* Cíl na vlastním řádku: „102 / 260 g" se při velkém písmu do třetiny
          šířky nevešlo a zalomilo se uprostřed. */}
      <p className="text-base font-semibold text-ink tabular-nums">{v} g</p>
      <p className="mb-2 text-sm text-ink2 tabular-nums">of {m} g</p>
      <Bar value={value} max={m} label={`${label} against the daily goal`} />
    </div>
  )
}

// ---- Celoobrazovkové okno: přidání jídla ----
function AddFoodModal({ dayLabel, onAdd, onClose }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null) // vybraná potravina z DB
  const [grams, setGrams] = useState('100')
  const [custom, setCustom] = useState(false)
  const [manual, setManual] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' })
  const [manualError, setManualError] = useState('')
  const [online, setOnline] = useState([]) // výsledky z Open Food Facts
  const [searching, setSearching] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [lookingUp, setLookingUp] = useState('') // kód, který se právě dohledává
  const [barcodeMiss, setBarcodeMiss] = useState('') // kód, který se nenašel
  const [saving, setSaving] = useState(false) // brání dvojímu zápisu při dvojitém ťuknutí
  const keyboard = useKeyboardInset()

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return FOODS.filter((f) => f.name.toLowerCase().includes(q))
  }, [query])

  // Online hledání (Open Food Facts) — debounce 400 ms, min. 2 znaky.
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setOnline([])
      setSearching(false)
      return
    }
    setSearching(true)
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      const res = await searchFoods(q, { signal: ctrl.signal })
      // Nezobrazuj online duplicity toho, co už máme lokálně.
      const localNames = new Set(FOODS.map((f) => f.name.toLowerCase()))
      setOnline(res.filter((f) => !localNames.has(f.name.toLowerCase())))
      setSearching(false)
    }, 400)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [query])

  // Naskenovaný / zadaný čárový kód → dohledá produkt a rovnou ho vybere.
  async function onBarcode(code) {
    setScanning(false)
    setBarcodeMiss('')
    // Dohledání jde přes síť a chvíli trvá; bez hlášky to vypadalo, že se
    // po naskenování nic nestalo.
    setLookingUp(code)
    const food = await lookupBarcode(code)
    setLookingUp('')
    if (!food) {
      // Hláška v UI — systémové okno by v Capacitoru zablokovalo appku.
      setBarcodeMiss(code)
      return
    }
    setSelected(food)
    setGrams('100')
  }

  const gramsNum = Number(String(grams).replace(',', '.'))
  const preview = selected ? scaleFood(selected, gramsNum) : null

  async function addFromDb() {
    if (!selected || !(gramsNum > 0) || saving) return
    setSaving(true)
    const s = scaleFood(selected, gramsNum)
    await onAdd({ name: selected.name, grams: gramsNum || null, ...s })
    setSaving(false)
  }
  async function addManual() {
    if (saving) return
    if (!manual.name.trim()) {
      setManualError('Give the food a name so you can find it in your log.')
      return
    }
    setSaving(true)
    await onAdd({
      name: manual.name,
      kcal: manual.kcal,
      protein: manual.protein,
      carbs: manual.carbs,
      fat: manual.fat,
    })
    setSaving(false)
  }

  const pick = (f) => {
    setSelected(f)
    setGrams('100')
  }
  const sub = selected || custom

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-label="Add food"
    >
      <header className="flex items-center gap-1 border-b border-line px-1 py-1">
        {/* Uvnitř podkroku vede šipka zpět na seznam, na seznamu křížek
            zavírá okno — jedno místo pro „o krok zpět". */}
        {sub ? (
          <button
            onClick={() => {
              setSelected(null)
              setCustom(false)
            }}
            className="btn-icon"
            aria-label="Back to the food list"
          >
            <ChevronLeft size={24} />
          </button>
        ) : (
          <button onClick={onClose} className="btn-icon" aria-label="Close">
            <XIcon size={22} />
          </button>
        )}
        <h2 className="sec-title min-w-0 flex-1 truncate">
          {custom && !selected ? 'Custom food' : 'Add food'}
          {dayLabel !== 'Today' && <span className="font-normal text-ink2"> · {dayLabel}</span>}
        </h2>
      </header>

      <div className="flex-1 overflow-y-auto" style={keyboard ? { paddingBottom: keyboard } : undefined}>
        <div className="mx-auto max-w-md px-4 py-4">
          {/* Vybraná potravina z DB → zadání gramů */}
          {selected ? (
            <div>
              <div className="flex items-center gap-3">
                <span className="shrink-0" aria-hidden="true">
                  <FoodGlyph name={foodGlyph(selected.name)} size={40} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-lg font-bold text-ink">{selected.name}</p>
                  <p className="text-sm text-ink2 tabular-nums">{fmt(selected.kcal)} kcal per 100 g</p>
                </div>
              </div>
              <label htmlFor="food-grams" className="mt-6 block text-sm font-semibold text-ink">
                Amount (g)
              </label>
              <input
                id="food-grams"
                autoFocus
                className="input mt-1 text-xl font-bold tabular-nums"
                type="text"
                inputMode="decimal"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
              />
              <p className="mt-3 text-base text-ink tabular-nums" aria-live="polite">
                {gramsNum > 0 && preview ? (
                  <>
                    <span className="font-bold">{fmt(preview.kcal)} kcal</span>
                    <span className="text-ink2">
                      {' '}
                      · protein {preview.protein} g · carbs {preview.carbs} g · fat {preview.fat} g
                    </span>
                  </>
                ) : (
                  <span className="text-ink2">Enter how many grams you ate.</span>
                )}
              </p>
              <button onClick={addFromDb} disabled={!(gramsNum > 0) || saving} className="btn-primary mt-6 w-full">
                {saving ? 'Adding…' : 'Add to log'}
              </button>
            </div>
          ) : custom ? (
            /* Vlastní jídlo (ruční zadání) */
            <div>
              <label htmlFor="food-name" className="block text-sm font-semibold text-ink">
                Food name
              </label>
              <input
                id="food-name"
                autoFocus
                className="input mt-1"
                value={manual.name}
                onChange={(e) => {
                  setManual((m) => ({ ...m, name: e.target.value }))
                  setManualError('')
                }}
              />
              {manualError && (
                <p className="mt-1 text-sm text-danger" role="alert">
                  {manualError}
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[
                  ['kcal', 'Calories (kcal)'],
                  ['protein', 'Protein (g)'],
                  ['carbs', 'Carbs (g)'],
                  ['fat', 'Fat (g)'],
                ].map(([k, label]) => (
                  <div key={k}>
                    <label htmlFor={`food-${k}`} className="block text-sm font-semibold text-ink">
                      {label}
                    </label>
                    <input
                      id={`food-${k}`}
                      className="input mt-1 text-center tabular-nums"
                      type="number"
                      inputMode="decimal"
                      placeholder="0"
                      value={manual[k]}
                      onChange={(e) => setManual((m) => ({ ...m, [k]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
              <button onClick={addManual} disabled={saving} className="btn-primary mt-6 w-full">
                {saving ? 'Adding…' : 'Add to log'}
              </button>
            </div>
          ) : (
            /* Výběr z databáze potravin */
            <>
              <div className="relative">
                <SearchIcon
                  size={20}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink3"
                  aria-hidden="true"
                />
                <input
                  autoFocus
                  className="input pl-12"
                  type="search"
                  aria-label="Search food"
                  placeholder="Search food"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={() => setScanning(true)} className="btn-secondary flex-1">
                  Scan barcode
                </button>
                <button onClick={() => setCustom(true)} className="btn-secondary flex-1">
                  Custom food
                </button>
              </div>

              {lookingUp && (
                <p className="mt-3 text-sm text-ink2 tabular-nums" role="status">
                  Looking up barcode {lookingUp}…
                </p>
              )}
              {/* Nenalezený čárový kód — hláška v místě, ne systémové okno.
                  Zůstává, dokud ji člověk nezavře nebo nezkusí jiný kód. */}
              {barcodeMiss && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-card p-3" role="alert">
                  <p className="min-w-0 flex-1 text-sm text-ink">
                    Nothing found for barcode <span className="font-bold tabular-nums">{barcodeMiss}</span>. Search
                    by name or add it as a custom food.
                  </p>
                  <button onClick={() => setBarcodeMiss('')} className="btn-icon -my-2 -mr-2" aria-label="Dismiss">
                    <XIcon size={18} />
                  </button>
                </div>
              )}

              <ul className="mt-4">
                {list.map((f) => (
                  <FoodResult key={f.name} food={f} onPick={() => pick(f)} />
                ))}
              </ul>

              {/* Online výsledky z Open Food Facts */}
              {(searching || online.length > 0) && (
                <h3 className="mt-4 text-sm font-semibold text-ink2" role="status">
                  {searching ? 'Searching online…' : 'Online results'}
                </h3>
              )}
              <ul className="mt-2">
                {online.map((f) => (
                  <FoodResult key={'off-' + f.name} food={f} online onPick={() => pick(f)} />
                ))}
              </ul>

              {list.length === 0 && online.length === 0 && !searching && query.trim().length >= 2 && (
                <p className="text-sm text-ink2">
                  Nothing found for “{query.trim()}”. Check the spelling, or add it as a custom food.
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {scanning && <BarcodeScanner onDetected={onBarcode} onClose={() => setScanning(false)} />}
    </div>
  )
}

// Jeden řádek výsledku hledání (lokální i online z Open Food Facts).
function FoodResult({ food, online, onPick }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <button onClick={onPick} className="flex min-h-[56px] w-full items-center gap-3 py-2 text-left active:bg-raised">
        <span className="shrink-0" aria-hidden="true">
          <FoodGlyph name={foodGlyph(food.name)} size={28} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink">{food.name}</span>
          {online && <span className="block text-sm text-ink2">Open Food Facts</span>}
        </span>
        {/* Dva řádky místo jednoho („209 kcal / 100 g"): užší sloupec, takže
            se názvy jídel nemusí zalamovat ani na 375 px. */}
        <span className="shrink-0 text-right">
          <span className="block text-sm font-semibold text-ink tabular-nums">{fmt(food.kcal)} kcal</span>
          <span className="block text-xs text-ink2">per 100 g</span>
        </span>
      </button>
    </li>
  )
}

// ---- Sheet: úprava denního cíle ----
const GOAL_FIELDS = [
  ['calories', 'Calories (kcal)'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fat', 'Fat (g)'],
]
const GOAL_MODES = [
  ['cut', 'Lose fat'],
  ['maintain', 'Maintain'],
  ['bulk', 'Build muscle'],
]

function GoalModal({ goal, bodyweight, onSave, onClose }) {
  const [g, setG] = useState({
    calories: String(goal.calories),
    protein: String(goal.protein),
    carbs: String(goal.carbs),
    fat: String(goal.fat),
  })
  // Který směr naposled vyplnil pole. Ruční přepsání ho zruší — čísla pak
  // už výpočtu neodpovídají a zvýrazněný čip by lhal.
  const [mode, setMode] = useState('')
  const [saving, setSaving] = useState(false)
  const keyboard = useKeyboardInset()

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Výběr směru rovnou přepočítá pole — dřív bylo potřeba ještě ťuknout
  // na „Fill in" a bez toho se nestalo nic.
  function autoCalc(next) {
    setMode(next)
    const c = calcGoal(bodyweight, next)
    setG({
      calories: String(c.calories),
      protein: String(c.protein),
      carbs: String(c.carbs),
      fat: String(c.fat),
    })
  }

  const valid = Number(g.calories) > 0

  // Portál do <body> ze stejného důvodu jako ConfirmSheet (viz tam).
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60"
      onClick={onClose}
      role="presentation"
      // Klávesnice na iPhonu stránku jen překryje — sheet se zvedne nad ni.
      style={keyboard ? { paddingBottom: keyboard } : undefined}
    >
      <div
        className="sheet max-h-full w-full max-w-md overflow-y-auto px-4 pt-4"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Daily goal"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="sec-title">Daily goal</h2>
          <button onClick={onClose} className="btn-icon -mr-2" aria-label="Close">
            <XIcon size={22} />
          </button>
        </div>

        {/* Ruční zadání vlastního cíle (hlavní) */}
        <div className="mt-2 grid grid-cols-2 gap-3">
          {GOAL_FIELDS.map(([k, label]) => (
            <div key={k}>
              <label htmlFor={`goal-${k}`} className="block text-sm font-semibold text-ink">
                {label}
              </label>
              <input
                id={`goal-${k}`}
                className="input mt-1 text-center text-xl font-bold tabular-nums"
                type="number"
                inputMode="decimal"
                value={g[k]}
                onChange={(e) => {
                  setMode('')
                  setG((s) => ({ ...s, [k]: e.target.value }))
                }}
              />
            </div>
          ))}
        </div>

        {/* Volitelně: dopočítat z tělesné váhy */}
        <fieldset className="mt-4 border-t border-line pt-4">
          <legend className="sr-only">Calculate from body weight</legend>
          <p className="text-sm text-ink2">
            {bodyweight
              ? `Or calculate from your body weight (${bodyweight} kg):`
              : 'Or calculate an estimate. No body weight is saved yet, so 75 kg is assumed; log your weight on Home for a better number.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {GOAL_MODES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => autoCalc(id)}
                aria-pressed={mode === id}
                className={`chip flex-1 ${mode === id ? 'chip-on' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <button
          onClick={async () => {
            setSaving(true)
            await onSave(g)
            setSaving(false)
          }}
          disabled={!valid || saving}
          className="btn-primary mt-6 w-full"
        >
          {saving ? 'Saving…' : 'Save goal'}
        </button>
      </div>
    </div>,
    document.body
  )
}
