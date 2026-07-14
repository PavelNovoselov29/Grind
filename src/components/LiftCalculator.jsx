// Kalkulačky pro trénink: nakládání kotoučů na osu + odhad 1RM.
// Modal se dvěma záložkami, dostupný přímo z aktivního tréninku.
import { useMemo, useState } from 'react'
import { XIcon } from './icons'

// Dostupné kotouče (kg) od nejtěžšího. Pár na každou stranu.
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
// Barvy kotoučů (dle IPF standardu) — jen pro vizuál.
const PLATE_COLOR = {
  25: '#e5484d',
  20: '#3b82f6',
  15: '#f5c518',
  10: '#22c55e',
  5: '#e5e7eb',
  2.5: '#9ca3af',
  1.25: '#6b7280',
}

// Rozloží zátěž na jednu stranu osy na dostupné kotouče (greedy).
function platesPerSide(target, bar) {
  let perSide = (target - bar) / 2
  if (!(perSide > 0)) return { list: [], leftover: 0 }
  const list = []
  for (const p of PLATES) {
    let count = 0
    while (perSide + 1e-9 >= p) {
      perSide -= p
      count++
    }
    if (count) list.push({ plate: p, count })
  }
  return { list, leftover: Math.round(perSide * 100) / 100 }
}

export default function LiftCalculator({ onClose, initialWeight = '' }) {
  const [tab, setTab] = useState('plates')

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="glass w-full max-w-md rounded-t-2xl border border-line p-5 sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Calculator</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-gray-400 active:scale-95"
            aria-label="Close"
          >
            <XIcon size={16} />
          </button>
        </div>

        {/* Přepínač záložek */}
        <div className="mb-4 flex gap-1 rounded-xl border border-line p-1">
          <TabBtn active={tab === 'plates'} onClick={() => setTab('plates')}>
            Plates
          </TabBtn>
          <TabBtn active={tab === 'orm'} onClick={() => setTab('orm')}>
            1RM
          </TabBtn>
        </div>

        {tab === 'plates' ? (
          <PlateCalc initialWeight={initialWeight} />
        ) : (
          <OneRmCalc initialWeight={initialWeight} />
        )}
      </div>
    </div>
  )
}

function TabBtn({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
        active ? 'bg-accent/15 text-accent' : 'text-gray-400'
      }`}
    >
      {children}
    </button>
  )
}

// ---- Kalkulačka kotoučů ----
function PlateCalc({ initialWeight }) {
  const [target, setTarget] = useState(initialWeight || '')
  const [bar, setBar] = useState('20')

  const t = Number(target)
  const b = Number(bar) || 0
  const { list, leftover } = useMemo(() => platesPerSide(t, b), [t, b])
  const valid = t >= b && t > 0

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-400">Target weight (kg)</label>
          <input
            className="input text-center"
            type="number"
            inputMode="decimal"
            placeholder="100"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-400">Bar (kg)</label>
          <select className="input" value={bar} onChange={(e) => setBar(e.target.value)}>
            <option value="20">20 (Olympic)</option>
            <option value="15">15 (women’s)</option>
            <option value="10">10 (technique)</option>
            <option value="0">0 (no bar)</option>
          </select>
        </div>
      </div>

      {!valid ? (
        <p className="py-6 text-center text-sm text-gray-500">
          Enter a target weight (at least the bar weight).
        </p>
      ) : (
        <div>
          <p className="mb-2 text-xs text-gray-400">
            Per side ({((t - b) / 2).toLocaleString('en')} kg):
          </p>
          {list.length === 0 ? (
            <p className="text-sm text-gray-500">Just the bar.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {list.flatMap(({ plate, count }) =>
                Array.from({ length: count }, (_, k) => (
                  <span
                    key={`${plate}-${k}`}
                    className="flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-xs font-bold text-black"
                    style={{ background: PLATE_COLOR[plate] || '#9ca3af' }}
                  >
                    {plate}
                  </span>
                ))
              )}
            </div>
          )}
          {leftover > 0 && (
            <p className="mt-2 text-xs text-orange-400">
              Can’t load it exactly — {leftover} kg/side left over (missing a smaller plate).
            </p>
          )}
          <p className="mt-3 text-center text-sm text-gray-400">
            Total <span className="font-bold text-white">{t.toLocaleString('en')} kg</span> ={' '}
            bar {b} + {list.reduce((s, x) => s + x.plate * x.count * 2, 0).toLocaleString('en')} kg
            plates
          </p>
        </div>
      )}
    </div>
  )
}

// ---- 1RM kalkulačka (Epley) ----
function OneRmCalc({ initialWeight }) {
  const [weight, setWeight] = useState(initialWeight || '')
  const [reps, setReps] = useState('5')

  const w = Number(weight)
  const r = Number(reps)
  const orm = w > 0 && r > 0 ? w * (1 + r / 30) : 0 // Epley
  const rounded = Math.round(orm * 10) / 10

  // Odhad zátěže pro daný počet opakování z 1RM (obrácený Epley).
  const PCTS = [1, 3, 5, 8, 10, 12]

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-400">Weight (kg)</label>
          <input
            className="input text-center"
            type="number"
            inputMode="decimal"
            placeholder="100"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-400">Reps</label>
          <input
            className="input text-center"
            type="number"
            inputMode="numeric"
            placeholder="5"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
          />
        </div>
      </div>

      {orm <= 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">Enter weight and reps.</p>
      ) : (
        <div>
          <div className="card mb-3 text-center">
            <p className="text-xs uppercase tracking-wide text-gray-500">Estimated 1RM (Epley)</p>
            <p className="text-3xl font-black text-gold">{rounded} kg</p>
          </div>
          <p className="mb-2 text-xs text-gray-400">Estimated load by rep count:</p>
          <div className="grid grid-cols-3 gap-2">
            {PCTS.map((n) => {
              const est = Math.round((orm / (1 + n / 30)) * 10) / 10
              return (
                <div key={n} className="rounded-lg border border-line py-2 text-center">
                  <p className="text-[0.65rem] text-gray-500">{n}× reps</p>
                  <p className="text-sm font-bold text-white">{est} kg</p>
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-center text-[0.7rem] text-gray-600">
            Just an estimate — your true max varies by exercise and form.
          </p>
        </div>
      )}
    </div>
  )
}
