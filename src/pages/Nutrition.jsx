// Výživa — denní trackování kalorií a maker. Nastavíš cíl (ručně nebo
// spočítáš z váhy), přidáváš jídla (z databáze potravin i vlastní),
// vidíš „snědeno vs. cíl" a log dne. Data drží backend (localStorage).
import { useEffect, useMemo, useState } from 'react'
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
import { fmtDay } from '../lib/dates'
import { FOODS, scaleFood, calcGoal, foodGlyph } from '../lib/foods'
import FoodGlyph from '../components/foodGlyphs'
import { searchFoods, lookupBarcode } from '../lib/openfoodfacts'
import NutritionTrend from '../components/NutritionTrend'
import BarcodeScanner from '../components/BarcodeScanner'
import { ChevronRight, PlusIcon, TrashIcon, XIcon, SearchIcon } from '../components/icons'
import { useCountUp } from '../lib/useCountUp'
import { Gl } from '../components/glyphs'
import { withUnit } from '../lib/units'

function localKey(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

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

  // Plynulé narolování hlavního čísla kalorií.
  const kcalShown = useCountUp(totals.kcal, 700)

  function shiftDay(delta) {
    const d = new Date(date)
    d.setDate(d.getDate() + delta)
    setDate(localKey(d))
  }
  const isToday = date === localKey(new Date())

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

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>

  return (
    <div className="route-view mx-auto max-w-md space-y-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-7">
      <header>
        <button
          onClick={() => navigate(-1)}
          className="mb-3 flex items-center gap-1 text-sm text-gray-400 active:scale-95"
        >
          <ChevronRight size={16} className="rotate-180" /> Back
        </button>
        <h1 className="text-3xl font-extrabold tracking-tight">
          <span className="text-gradient">Nutrition</span>
        </h1>
      </header>

      {/* Navigace dní */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => shiftDay(-1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-gray-400 active:scale-95"
          aria-label="Previous day"
        >
          <ChevronRight size={16} className="rotate-180" />
        </button>
        <span className="text-sm font-semibold text-white">
          {isToday ? 'Today' : fmtDay(date)}
        </span>
        <button
          onClick={() => shiftDay(1)}
          disabled={isToday}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-gray-400 active:scale-95 disabled:opacity-30"
          aria-label="Next day"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Souhrn: kalorie + makra vs cíl */}
      <section className="card space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-gray-500">Calories</p>
            <p className="text-3xl font-black text-white tabular-nums">
              {kcalShown}
              <span className="text-base font-semibold text-gray-500"> / {goal.calories}</span>
            </p>
          </div>
          <div className="text-right">
            {totals.kcal <= goal.calories ? (
              <p className="text-sm font-bold text-emerald-400">
                {goal.calories - totals.kcal}
                <span className="text-xs font-medium text-gray-500"> kcal left</span>
              </p>
            ) : (
              <p className="text-sm font-bold text-red-400">
                +{totals.kcal - goal.calories}
                <span className="text-xs font-medium text-gray-500"> kcal over</span>
              </p>
            )}
          </div>
        </div>
        <Bar value={totals.kcal} max={goal.calories} color="rgb(var(--color-accent))" />

        <div className="grid grid-cols-3 gap-3 pt-1">
          <Macro label="Protein" value={totals.protein} max={goal.protein} color="#60a5fa" />
          <Macro label="Carbs" value={totals.carbs} max={goal.carbs} color="#f59e0b" />
          <Macro label="Fat" value={totals.fat} max={goal.fat} color="#f472b6" />
        </div>

        {/* Výrazné tlačítko — vlastní denní cíl (kcal + makra) */}
        <button
          onClick={() => setEditingGoal(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-bold text-accent active:scale-[0.98]"
          style={{ borderColor: 'rgb(var(--color-accent) / 0.5)', background: 'rgb(var(--color-accent) / 0.08)' }}
        >
          <Gl name="target" size={15} /> Set your daily goal (calories & macros)
        </button>
      </section>

      {/* Týdenní trend příjmu vs. cíl */}
      <NutritionTrend log={log} goal={goal} />

      {/* Přidat jídlo */}
      <button
        onClick={() => setAdding(true)}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-3 text-gray-300 active:scale-95"
      >
        <PlusIcon size={18} /> Add food
      </button>

      {/* Log dne */}
      {dayFoods.length === 0 ? (
        // Prázdný den má vést k akci, ne jen konstatovat prázdno.
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <p className="text-sm font-semibold text-gray-300">
            {isToday ? 'Nothing logged today' : 'Nothing logged this day'}
          </p>
          {isToday ? (
            <>
              <p className="max-w-[17rem] text-xs leading-relaxed text-gray-500">
                Scan a barcode or search the database — the ring above fills as you go.
              </p>
              <button onClick={() => setAdding(true)} className="btn-primary mt-1 px-5 text-sm">
                Log your first food
              </button>
            </>
          ) : (
            <p className="max-w-[17rem] text-xs leading-relaxed text-gray-500">
              Pick another day above, or add what you ate — past days can be filled in too.
            </p>
          )}
        </div>
      ) : (
        <section className="space-y-2">
          {dayFoods.map((f) => (
            <div key={f.id} className="card flex items-center gap-3 py-2.5">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white/5 text-2xl"
                aria-hidden
              >
                <FoodGlyph name={foodGlyph(f.name)} size={26} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">
                  {f.name}
                  {f.grams && <span className="text-gray-500"> · {f.grams} g</span>}
                </p>
                <p className="text-xs text-gray-500">
                  <span className="font-semibold text-gray-300">{f.kcal} kcal</span> · P {f.protein}{' '}
                  · C {f.carbs} · F {f.fat}
                </p>
              </div>
              <button
                onClick={() => onDelete(f.id)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:text-red-400"
                aria-label="Delete food"
              >
                <TrashIcon size={15} />
              </button>
            </div>
          ))}
        </section>
      )}

      {adding && <AddFoodModal onAdd={onAdd} onClose={() => setAdding(false)} />}
      {editingGoal && (
        <GoalModal
          goal={goal}
          bodyweight={bodyweight}
          onSave={saveGoal}
          onClose={() => setEditingGoal(false)}
        />
      )}
    </div>
  )
}

// ---- Progress bar ----
function Bar({ value, max, color }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const over = value > max
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${pct}%`, background: over ? '#ef4444' : color }}
      />
    </div>
  )
}

// ---- Makro se štítkem ----
function Macro({ label, value, max, color }) {
  const v = Math.round(value)
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-gray-400">{label}</span>
        <span className="font-semibold text-white">
          {v}
          <span className="text-gray-500">/{max}</span>
        </span>
      </div>
      <Bar value={value} max={max} color={color} />
    </div>
  )
}

// ---- Modal: přidání jídla ----
function AddFoodModal({ onAdd, onClose }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null) // vybraná potravina z DB
  const [grams, setGrams] = useState('100')
  const [custom, setCustom] = useState(false)
  const [manual, setManual] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' })
  const [online, setOnline] = useState([]) // výsledky z Open Food Facts
  const [searching, setSearching] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [barcodeMiss, setBarcodeMiss] = useState('') // kód, který se nenašel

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
    const food = await lookupBarcode(code)
    if (!food) {
      // Hláška v UI — systémové okno by v Capacitoru zablokovalo appku.
      setBarcodeMiss(code)
      setTimeout(() => setBarcodeMiss(''), 4000)
      return
    }
    setSelected(food)
    setGrams('100')
  }

  const preview = selected ? scaleFood(selected, grams) : null

  function addFromDb() {
    if (!selected) return
    const s = scaleFood(selected, grams)
    onAdd({ name: selected.name, grams: Number(grams) || null, ...s })
  }
  function addManual() {
    if (!manual.name.trim()) return
    onAdd({
      name: manual.name,
      kcal: manual.kcal,
      protein: manual.protein,
      carbs: manual.carbs,
      fat: manual.fat,
    })
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <header className="glass flex items-center gap-3 border-b border-line p-4">
        <button
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-gray-400 active:scale-95"
          aria-label="Close"
        >
          <XIcon size={18} />
        </button>
        <h2 className="text-lg font-bold text-white">Add food</h2>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        {/* Vybraná potravina z DB → zadání gramů */}
        {selected ? (
          <div className="space-y-4">
            <button
              onClick={() => setSelected(null)}
              className="flex items-center gap-1 text-sm text-gray-400 active:scale-95"
            >
              <ChevronRight size={15} className="rotate-180" /> back to list
            </button>
            <div className="card space-y-3">
              <div className="flex flex-col items-center gap-2 pb-1">
                <span className="text-5xl" aria-hidden>
                  <FoodGlyph name={foodGlyph(selected.name)} size={40} />
                </span>
                <p className="text-center font-bold text-white">{selected.name}</p>
              </div>
              <label className="block text-xs text-gray-500">Amount (g)</label>
              <input
                autoFocus
                className="input text-center text-xl font-bold"
                type="number"
                inputMode="decimal"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
              />
              {preview && (
                <p className="text-center text-sm text-gray-400">
                  <span className="font-bold text-white">{preview.kcal} kcal</span> · P{' '}
                  {preview.protein} · C {preview.carbs} · F {preview.fat}
                </p>
              )}
              <button onClick={addFromDb} className="btn-primary w-full">
                Add
              </button>
            </div>
          </div>
        ) : custom ? (
          /* Vlastní jídlo (ruční zadání) */
          <div className="space-y-3">
            <button
              onClick={() => setCustom(false)}
              className="flex items-center gap-1 text-sm text-gray-400 active:scale-95"
            >
              <ChevronRight size={15} className="rotate-180" /> back to list
            </button>
            <input
              className="input"
              placeholder="Food name"
              value={manual.name}
              onChange={(e) => setManual((m) => ({ ...m, name: e.target.value }))}
            />
            <div className="grid grid-cols-2 gap-2">
              {[
                ['kcal', 'Calories'],
                ['protein', 'Protein (g)'],
                ['carbs', 'Carbs (g)'],
                ['fat', 'Fat (g)'],
              ].map(([k, label]) => (
                <div key={k}>
                  <label className="mb-1 block text-xs text-gray-500">{label}</label>
                  <input
                    className="input py-2 text-center"
                    type="number"
                    inputMode="decimal"
                    placeholder="0"
                    value={manual[k]}
                    onChange={(e) => setManual((m) => ({ ...m, [k]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <button onClick={addManual} className="btn-primary w-full">
              Add
            </button>
          </div>
        ) : (
          /* Výběr z databáze potravin */
          <>
            <div className="mb-3 flex gap-2">
              <div className="relative flex-1">
                <SearchIcon
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
                />
                <input
                  autoFocus
                  className="input pl-10"
                  placeholder="Search food…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <button
                onClick={() => setScanning(true)}
                className="flex shrink-0 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-accent active:scale-95"
                aria-label="Scan barcode"
                title="Scan barcode"
              >
                <span className="text-lg"><Gl name="camera" size={16} /></span>
              </button>
            </div>
            <button
              onClick={() => setCustom(true)}
              className="card mb-4 flex w-full items-center justify-center gap-2 border-dashed text-sm font-semibold text-accent active:scale-[0.98]"
            >
              <PlusIcon size={18} /> Custom food
            </button>
            <div className="space-y-2">
              {list.map((f) => (
                <FoodResult key={f.name} food={f} onPick={() => { setSelected(f); setGrams('100') }} />
              ))}

              {/* Online výsledky z Open Food Facts */}
              {(searching || online.length > 0) && (
                <p className="px-1 pt-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  {searching ? 'Searching online…' : 'Online results'}
                </p>
              )}
              {online.map((f) => (
                <FoodResult
                  key={'off-' + f.name}
                  food={f}
                  online
                  onPick={() => { setSelected(f); setGrams('100') }}
                />
              ))}

              {list.length === 0 && online.length === 0 && !searching && query.trim().length >= 2 && (
                <p className="text-center text-sm text-gray-500">Nothing found.</p>
              )}
            </div>
          </>
        )}
      </div>

      {scanning && <BarcodeScanner onDetected={onBarcode} onClose={() => setScanning(false)} />}

      {/* Nenalezený čárový kód — hláška v UI, ne systémové okno. */}
      {barcodeMiss && (
        <div className="fixed inset-x-0 bottom-24 z-40 mx-auto max-w-md px-5 animate-fade-up">
          <div className="card flex items-start gap-3 p-3">
            <p className="flex-1 text-sm text-gray-200">
              Nothing found for barcode{' '}
              <span className="font-bold tabular-nums text-white">{barcodeMiss}</span>. Add the food
              by name instead.
            </p>
            <button
              onClick={() => setBarcodeMiss('')}
              className="shrink-0 text-xs text-gray-500 active:scale-95"
            >
              dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// Jeden řádek výsledku hledání (lokální i online z Open Food Facts).
function FoodResult({ food, online, onPick }) {
  return (
    <button
      onClick={onPick}
      className="card flex w-full items-center gap-3 text-left active:scale-[0.98]"
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white/5 text-xl"
        aria-hidden
      >
        <FoodGlyph name={foodGlyph(food.name)} size={24} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-white">{food.name}</span>
        {online && (
          <span className="text-[0.65rem] uppercase tracking-wide text-gray-500">
            Open Food Facts
          </span>
        )}
      </span>
      {/* Na 390 px ukrajoval jednořádkový popisek („209 kcal / 100 g") tolik
          místa, že se ořezávaly i krátké názvy jídel. Dva řádky = o třetinu
          užší sloupec a čitelnější číslo. */}
      <span className="shrink-0 text-right leading-tight">
        <span className="block text-xs font-semibold text-gray-300">{food.kcal} kcal</span>
        <span className="block text-[0.6rem] uppercase tracking-wide text-gray-500">per 100 g</span>
      </span>
    </button>
  )
}

// ---- Modal: úprava denního cíle ----
function GoalModal({ goal, bodyweight, onSave, onClose }) {
  const [g, setG] = useState({
    calories: String(goal.calories),
    protein: String(goal.protein),
    carbs: String(goal.carbs),
    fat: String(goal.fat),
  })
  const [mode, setMode] = useState('maintain')

  function autoCalc() {
    const c = calcGoal(bodyweight, mode)
    setG({
      calories: String(c.calories),
      protein: String(c.protein),
      carbs: String(c.carbs),
      fat: String(c.fat),
    })
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="glass w-full max-w-md rounded-t-2xl border border-line p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Daily goal</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-gray-400 active:scale-95"
            aria-label="Close"
          >
            <XIcon size={16} />
          </button>
        </div>

        {/* Ruční zadání vlastního cíle (hlavní) */}
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Enter your own targets
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[
            ['calories', 'Calories'],
            ['protein', 'Protein (g)'],
            ['carbs', 'Carbs (g)'],
            ['fat', 'Fat (g)'],
          ].map(([k, label]) => (
            <div key={k}>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-400">{label}</label>
              <input
                className="input py-3.5 text-center text-2xl font-black"
                type="number"
                inputMode="decimal"
                value={g[k]}
                onChange={(e) => setG((s) => ({ ...s, [k]: e.target.value }))}
              />
            </div>
          ))}
        </div>

        <button onClick={() => onSave(g)} className="btn-primary mt-4 w-full">
          Save goal
        </button>

        {/* Volitelně: dopočítat z tělesné váhy */}
        <div className="mt-4 rounded-xl border border-line p-3">
          <p className="mb-2 text-xs text-gray-500">
            or auto-calculate from body weight
            {bodyweight ? ` (${withUnit(bodyweight)})` : ' (add it in “Body”)'}
          </p>
          <div className="flex gap-2">
            <select
              className="input flex-1 py-2"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="cut">Cut</option>
              <option value="maintain">Maintain</option>
              <option value="bulk">Bulk</option>
            </select>
            <button
              onClick={autoCalc}
              className="shrink-0 rounded-lg border border-line px-4 text-sm text-gray-200 active:scale-95"
            >
              Fill in
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
