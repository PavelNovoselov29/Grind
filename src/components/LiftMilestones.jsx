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
import { isOwner } from '../lib/owner'
import { PlusIcon, ChevronRight, TrophyIcon } from './icons'

export default function LiftMilestones() {
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  const navigate = useNavigate()
  const [goals, setGoals] = useState([])
  const [lifts, setLifts] = useState({})
  const [exercises, setExercises] = useState([])
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    Promise.all([getLiftGoals(userId), getBestLifts(userId), listExercises()]).then(
      ([g, l, ex]) => {
        setGoals(g || [])
        setLifts(l || {})
        setExercises(ex.data || [])
        setLoading(false)
      }
    )
  }, [userId])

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
  // `import()` uvnitř funkce = data se stahují teprve na kliknutí a Vite
  // je odloží do vlastního chunku, takže osobní váhy nejsou v hlavním
  // balíčku, který se načte každému.
  async function importStarter() {
    setBusy(true)
    setError('')
    const { STARTER_GOALS } = await import('../lib/starterGoals')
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
                  backgroundImage:
                    'linear-gradient(90deg, #9AA4AF, #4ADE80, #38BDF8, #A855F7, #FB923C, #FBBF24, #EF4444, #FF2D2D)',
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
      ) : goals.length === 0 ? (
        /* Prázdný stav ve stejném tvaru jako o dvě záložky vedle (grafy):
           karta, ikona, věta co to je, a cesta dál. Dřív tu bylo jen tenké
           čárkované tlačítko a pod ním šedý text — na stejné obrazovce dvě
           různé představy o tom, jak prázdno vypadá. */
        <div className="card flex flex-col items-center gap-3 py-10 text-center">
          <TrophyIcon size={32} className="text-gray-600" />
          <p className="font-semibold text-gray-300">No milestones yet</p>
          <p className="max-w-[17rem] text-xs leading-relaxed text-gray-500">
            Set where a lift is now and where it is going. Every step between gets a name — and the
            last one is yours alone.
          </p>
          <button
            onClick={() =>
              setEditing({ exercise: '', startWeight: '', startReps: '', goalWeight: '', step: 5 })
            }
            className="btn-primary mt-1 flex items-center gap-2 px-5 text-sm"
          >
            <PlusIcon size={16} /> Add a lift
          </button>

          {isOwner(user) && (
            <button
              onClick={importStarter}
              disabled={busy}
              className="tap text-xs text-gray-500 underline-offset-4 hover:underline disabled:opacity-50"
            >
              {busy ? 'Importing…' : 'Import my saved lifts'}
            </button>
          )}
        </div>
      ) : (
        <button
          onClick={() =>
            setEditing({ exercise: '', startWeight: '', startReps: '', goalWeight: '', step: 5 })
          }
          className="tap flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3.5 text-sm font-semibold text-gray-300"
        >
          <PlusIcon size={16} /> Add a lift
        </button>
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
          className="flex min-w-0 items-start gap-1 text-left active:scale-[0.99]"
        >
          {/* Dva řádky místo „…": na 390 px se u dlouhých názvů ořezávala
              právě ta část, která cviky odlišuje (Elbow Support / Single-Arm). */}
          <span className="line-clamp-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">
            {goal.exercise}
          </span>
          <ChevronRight size={12} className="mt-0.5 shrink-0 text-gray-600" />
        </button>
        <button onClick={onEdit} className="shrink-0 text-[11px] text-gray-500 active:scale-95">
          edit
        </button>
      </div>

      {/* --- Rank karta: odznak + titul + čísla --- */}
      <div className="mt-3 flex items-center gap-4">
        <RankEmblem tier={p.current} size={64} />

        <div className="min-w-0 flex-1">
          <p
            className="truncate text-lg font-black leading-tight tracking-[0.04em]"
            style={{ color: p.current ? p.current.color : '#6b7280' }}
          >
            {p.current ? p.current.title : 'UNRANKED'}
          </p>
          <p className="mt-1 line-clamp-2 text-[11px] leading-tight text-gray-500">
            {p.current ? p.current.motto : `first rank at ${p.ladder[0].weight} kg`}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-2xl font-black leading-none tabular-nums text-white">{p.best}</p>
          <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">kg now</p>
        </div>
      </div>

      {/* --- Segmentová dráha: každý díl = jeden rank, jako progress v hře --- */}
      <div className="mt-4 flex gap-1">
        {p.ladder.map((m) => {
          const done = p.best >= m.weight
          const isNext = p.next && m.weight === p.next.weight
          return (
            <span
              key={m.weight}
              title={`${m.title} · ${m.weight} kg`}
              className="relative h-2 flex-1 overflow-hidden rounded-sm"
              style={{
                background: done ? m.color : m.soft,
                boxShadow: isNext
                  ? `inset 0 0 0 1px ${m.color}`
                  : m.isApex
                    ? `inset 0 0 0 1px ${m.color}`
                    : 'none',
              }}
            >
              {/* Rozdělaný díl se plní podle toho, jak blízko jsi. */}
              {isNext && (
                <span
                  className="absolute inset-y-0 left-0 transition-all duration-700"
                  style={{ width: `${p.pct}%`, background: m.color, opacity: 0.85 }}
                />
              )}
            </span>
          )
        })}
      </div>

      {/* --- Co dál --- */}
      {p.next ? (
        <div className="mt-3 space-y-1">
          <div className="flex items-end justify-between gap-3">
            <p className="min-w-0 text-xs text-gray-400">
              step · <span className="tabular-nums text-gray-300">{p.next.weight} kg</span>
            </p>
            <p className="shrink-0 text-sm font-black tabular-nums text-white">
              +{p.toGo}
              <span className="ml-0.5 text-[11px] font-bold text-gray-500">kg</span>
            </p>
          </div>
          {p.nextRank && (
            <div className="flex items-end justify-between gap-3">
              <p className="min-w-0 truncate text-xs text-gray-500">
                next rank{' '}
                <span className="font-black tracking-[0.04em]" style={{ color: p.nextRank.color }}>
                  {p.nextRank.title}
                </span>
                <span className="text-gray-600"> · {p.nextRank.weight} kg</span>
              </p>
              <p className="shrink-0 text-xs font-bold tabular-nums text-gray-400">+{p.toRank} kg</p>
            </div>
          )}
        </div>
      ) : (
        <p
          className="mt-3 text-sm font-black tracking-wide"
          style={{ color: p.ladder[p.ladder.length - 1].color }}
        >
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
      <span className="absolute bottom-3 left-[12px] top-3 w-px bg-line" aria-hidden />

      <ol className="space-y-2.5">
        {rows.map((m) => {
          const done = best >= m.weight
          const isNext = next && m.weight === next.weight
          return (
            <li key={m.weight} className="relative flex items-center gap-3">
              {/* Malý znak ranku místo tečky — na cestě je hned vidět,
                  jak se odznak mění, a nedobyté jsou ztlumené. */}
              <span
                className={`z-10 shrink-0 rounded-full ${isNext ? 'ms-next' : ''}`}
                style={{ opacity: done ? 1 : isNext ? 0.9 : 0.4, '--ms-glow': m.soft }}
              >
                <RankEmblem tier={m} size={26} />
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate font-black tracking-[0.08em] ${m.isApex ? 'text-sm' : 'text-xs'}`}
                  style={{ color: m.color, opacity: done || isNext ? 1 : 0.55 }}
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

// =============================================================
//  ODZNAK RANKU — vlastní geometrie (žádná předloha z existující hry):
//  vnější deska s uříznutými rohy, uvnitř jádro a nad ním tolik „šipek",
//  kolik je divize. Čím výš v žebříčku, tím plnější a světlejší deska.
// =============================================================
// Kreslíme ve čtverci 100×100 a škálujeme přes viewBox — odznak vypadá
// stejně v 24 px v seznamu i ve 120 px na detailu.
const PLATE_PTS = '50,3 91,26 91,74 50,97 9,74 9,26'
const CORE_PTS = '50,17 78,33 78,67 50,83 22,67 22,33'
const RIVETS = [
  [50, 9],
  [84, 29],
  [84, 71],
  [50, 91],
  [16, 71],
  [16, 29],
]

// Motiv ranku — všechno z posilovny. Kreslené od nuly.
function motif(index, isApex, c) {
  if (isApex) {
    // OWN THE PIN — celý zásobník, skrz něj pin a nahoře navlečený kotouč.
    return (
      <g>
        <circle cx="50" cy="27" r="5" fill="none" stroke={c} strokeWidth="2.8" />
        <rect x="41" y="33" width="18" height="5" rx="1.5" fill={c} />
        <g fill={c}>
          <rect x="34" y="44" width="32" height="5" rx="1.5" />
          <rect x="34" y="52" width="32" height="5" rx="1.5" />
          <rect x="34" y="60" width="32" height="5" rx="1.5" />
          <rect x="34" y="68" width="32" height="5" rx="1.5" />
        </g>
        <rect x="48" y="38" width="4" height="38" rx="1.5" fill="#07090b" opacity="0.7" />
      </g>
    )
  }
  switch (index) {
    case 0: // SHOW UP — prostě se ukaž
      return (
        <g fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M34,58 L50,40 L66,58" />
        </g>
      )
    case 1: // NO EXCUSES — přeškrtnutý kruh
      return (
        <g fill="none" stroke={c} strokeWidth="5">
          <circle cx="50" cy="50" r="18" />
          <path d="M37,63 L63,37" strokeLinecap="round" />
        </g>
      )
    case 2: // SHUT UP AND LIFT — činka
      return (
        <g fill={c}>
          <rect x="30" y="47" width="40" height="6" rx="2" />
          <rect x="24" y="40" width="6" height="20" rx="2" />
          <rect x="70" y="40" width="6" height="20" rx="2" />
          <rect x="16" y="44" width="5" height="12" rx="2" opacity="0.8" />
          <rect x="79" y="44" width="5" height="12" rx="2" opacity="0.8" />
        </g>
      )
    case 3: // ADD THE PLATE — kotouč s plusem
      return (
        <g>
          <circle cx="50" cy="50" r="19" fill="none" stroke={c} strokeWidth="6" />
          <g stroke={c} strokeWidth="5" strokeLinecap="round">
            <path d="M50,40 L50,60 M40,50 L60,50" />
          </g>
        </g>
      )
    case 4: // DON'T FUCKING MISS — zaměřovač se zásahem
      return (
        <g>
          <circle cx="50" cy="50" r="18" fill="none" stroke={c} strokeWidth="3.5" />
          <circle cx="50" cy="50" r="7" fill={c} />
          <g stroke={c} strokeWidth="3.5" strokeLinecap="round">
            <path d="M50,24 L50,32 M50,68 L50,76 M24,50 L32,50 M68,50 L76,50" />
          </g>
        </g>
      )
    case 5: // LEAVE NOTHING — prázdná nádrž
      return (
        <g>
          <path d="M28,60 A22,22 0 0 1 72,60" fill="none" stroke={c} strokeWidth="4" opacity="0.4" />
          <path d="M28,60 A22,22 0 0 1 34,45" fill="none" stroke={c} strokeWidth="4" />
          <path d="M50,60 L33,44" stroke={c} strokeWidth="4" strokeLinecap="round" />
          <circle cx="50" cy="60" r="4" fill={c} />
        </g>
      )
    default: // BREAK THE STACK — rozlomený zásobník
      return (
        <g fill={c}>
          <rect x="32" y="30" width="36" height="6" rx="2" />
          <rect x="32" y="40" width="36" height="6" rx="2" />
          <rect x="32" y="60" width="36" height="6" rx="2" opacity="0.85" />
          <rect x="32" y="70" width="36" height="6" rx="2" opacity="0.85" />
          <path d="M30,56 L44,50 L38,56 L52,49 L46,57 L62,50 L70,54" fill="none" stroke={c} strokeWidth="3.5" strokeLinejoin="round" />
        </g>
      )
  }
}

export function RankEmblem({ tier, size = 64, locked = false }) {
  const has = !!tier && !locked
  const c = has ? tier.color : '#3a4048'
  const r = tier?.isApex ? 7 : (tier?.rankIndex ?? 0)
  const gid = `rg-${r}-${size}-${has ? 'on' : 'off'}`

  // Detail roste s rankem — spodní odznak je holý plech, horní ověšený.
  const ticks = r >= 2 ? 12 : r >= 1 ? 6 : 0
  const rivets = r >= 3
  const ring = r >= 4
  const bevel = r >= 5
  const spikes = r >= 6

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${tier?.isApex && has ? 'apex-sheen' : ''}`}
      role="img"
      aria-label={tier?.title || 'unranked'}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0.75" y2="1">
          <stop offset="0%" stopColor={c} stopOpacity={has ? 1 : 0.35} />
          <stop offset="100%" stopColor={c} stopOpacity={has ? 0.4 : 0.12} />
        </linearGradient>
      </defs>

      {has && <circle cx="50" cy="50" r="47" fill={c} opacity={0.05 + r * 0.012} />}

      {/* trny (jen nejvyšší ranky) */}
      {spikes && has && (
        <g fill={c} opacity="0.9">
          <polygon points="50,0 55,9 45,9" />
          <polygon points="50,100 55,91 45,91" />
          <polygon points="97,35 90,40 90,30" />
          <polygon points="97,65 90,70 90,60" />
          <polygon points="3,35 10,40 10,30" />
          <polygon points="3,65 10,70 10,60" />
        </g>
      )}

      {ring && has && (
        <circle cx="50" cy="50" r="44" fill="none" stroke={c} strokeWidth="1.2" opacity="0.5" />
      )}

      {ticks > 0 && (
        <g stroke={c} strokeWidth="1.6" opacity={has ? 0.5 : 0.2} strokeLinecap="round">
          {Array.from({ length: ticks }).map((_, i) => {
            const a = (i * 2 * Math.PI) / ticks
            return (
              <line
                key={i}
                x1={50 + Math.cos(a) * 46}
                y1={50 + Math.sin(a) * 46}
                x2={50 + Math.cos(a) * 41}
                y2={50 + Math.sin(a) * 41}
              />
            )
          })}
        </g>
      )}

      <polygon points={PLATE_PTS} fill={`url(#${gid})`} />
      {bevel && has && (
        <polyline points="9,26 50,3 91,26" fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.32" />
      )}
      <polygon points={CORE_PTS} fill="#07090b" opacity="0.9" />
      {r >= 2 && (
        <polygon points={CORE_PTS} fill="none" stroke={c} strokeWidth="1.2" opacity={has ? 0.6 : 0.2} />
      )}
      {tier?.isApex && has && (
        <polygon points="50,21 74,35 74,65 50,79 26,65 26,35" fill="none" stroke="#FBBF24" strokeWidth="1.4" opacity="0.8" />
      )}

      {rivets && (
        <g fill={c} opacity={has ? 0.9 : 0.25}>
          {RIVETS.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2" />
          ))}
        </g>
      )}

      {has ? (
        motif(tier.rankIndex ?? 0, tier.isApex, c)
      ) : (
        <rect x="42" y="48" width="16" height="3" fill="#4b5563" />
      )}
    </svg>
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
