// =============================================================
//  DETAIL CVIKU — všechno o jednom cviku na jedné obrazovce, v pořadí,
//  v jakém se na to člověk ptá:
//   1. rekord a jak se cvik vyvíjí (věta + graf nejtěžší série v čase)
//   2. rank cviku: kde jsi, kolik chybí do dalšího, celý žebříček
//      na vyžádání (u stroje se závažím i nastavení plného zásobníku)
//   3. historie: co jsi u cviku dělal trénink po tréninku
//
//  Dřív byl žebříček ranků přes celou obrazovku před historií a graf
//  pokroku chyběl úplně.
//
//  Otevírá se ze Stats → Strength a z detailu tréninku (/exercise/:name).
// =============================================================
import { goBackOr } from '../lib/useSheetFocus'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  listWorkouts,
  getBestLifts,
  getExerciseSettings,
  saveExerciseSetting,
  listExercises,
} from '../lib/backend'
import { epley1RM } from '../lib/xp'
import { EXERCISES } from '../lib/exercises'
import { fmtKg, canBeStack, rankInfo } from '../lib/exerciseRanks'
import { ownerStackHint } from '../lib/owner'
import { RankBadge, StackSheet } from '../components/ExerciseRank'
import { SeriesChart, Insight } from '../components/ProgressCharts'
import { CheckIcon, ChevronLeft, ChevronRight, TrophyIcon } from '../components/icons'
import { changeSentence, formatDay, formatDayShort, trimNum } from '../lib/progressSummary'

const kg = (n) => trimNum(n, 2)

// Kolik tréninků se v historii vykreslí napoprvé. Cvik dělaný dva roky
// jich má stovky a všechny naráz by zdržely otevření obrazovky.
const FIRST_PAGE = 12
const NEXT_PAGE = 40
// Graf ukáže nejvýš tolik posledních tréninků — víc bodů už se na šířku
// telefonu nedá rozlišit.
const CHART_POINTS = 120

// Ze seznamu tréninků vytáhne jen ty, kde se cvik objevil, a zploští je
// na { date, sets, topWeight, topE1rm, volume }.
function historyFor(workouts, name) {
  const out = []
  for (const w of workouts) {
    const ex = (w.exercises || []).find((e) => e.name === name)
    if (!ex) continue
    const sets = (ex.sets || []).filter((s) => !s.is_warmup && (Number(s.reps) || 0) > 0)
    if (!sets.length) continue
    let topWeight = 0
    let topE1rm = 0
    let volume = 0
    let bestSet = null
    for (const s of sets) {
      const weight = Number(s.weight) || 0
      const reps = Number(s.reps) || 0
      const e = epley1RM(weight, reps)
      volume += weight * reps
      if (weight > topWeight) topWeight = weight
      if (e > topE1rm) {
        topE1rm = e
        bestSet = { weight, reps }
      }
    }
    out.push({ date: w.finished_at, workout: w.id, sets, topWeight, topE1rm, volume, bestSet })
  }
  return out // nejnovější první (listWorkouts už řadí)
}

export default function ExerciseDetail() {
  const { name: raw } = useParams()
  const name = decodeURIComponent(raw || '')
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [workouts, setWorkouts] = useState([])
  const [best, setBest] = useState(0)
  const [setting, setSetting] = useState(null)
  const [meta, setMeta] = useState(() => EXERCISES.find((e) => e.name === name) || null)
  const [editStack, setEditStack] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showLadder, setShowLadder] = useState(false)
  const [shown, setShown] = useState(FIRST_PAGE)

  useEffect(() => {
    if (!userId) return
    Promise.all([listWorkouts(userId), getBestLifts(userId), getExerciseSettings(userId), listExercises()]).then(
      ([w, lifts, settings, lib]) => {
        setWorkouts(w.data || [])
        setBest(Number(lifts?.[name]) || 0)
        setSetting(settings?.[name] || null)
        const m = (lib.data || []).find((e) => e.name === name)
        if (m) setMeta(m)
        setLoading(false)
      }
    )
  }, [userId, name])

  async function saveStack(next) {
    setSetting(next)
    setEditStack(false)
    await saveExerciseSetting(userId, name, next)
  }

  const sessions = useMemo(() => historyFor(workouts, name), [workouts, name])

  // Osobní rekordy.
  const pb = useMemo(() => {
    let weight = 0
    let e1rm = 0
    let bestSet = null
    let volume = 0
    let weightDate = null
    for (const s of sessions) {
      if (s.topWeight > weight) {
        weight = s.topWeight
        weightDate = s.date
      }
      if (s.topE1rm > e1rm) {
        e1rm = s.topE1rm
        bestSet = s.bestSet
      }
      if (s.volume > volume) volume = s.volume
    }
    return { weight, weightDate, e1rm, bestSet, volume, sessions: sessions.length }
  }, [sessions])

  // Vývoj: nejtěžší pracovní série každého tréninku. Váha na ose je to,
  // co člověk skutečně nakládal — odhad 1RM je dopočet a patří do řádku
  // rekordů, ne do hlavního grafu.
  const now = new Date()
  const progress = useMemo(() => {
    const pts = sessions.filter((s) => s.topWeight > 0).map((s) => ({ date: s.date, value: s.topWeight }))
    return { pts, summary: changeSentence(pts, { unit: 'kg', flat: 0.5, need: 'sessions' }) }
  }, [sessions])

  if (loading) return <p className="mx-auto max-w-md px-4 pt-6 text-ink2">Loading…</p>

  // Vlastní cvik bez záznamu v knihovně se bere jako volná váha.
  const ex = meta || { name, equipment: 'barbell' }
  // Rank jde ze stejné „nejlepší váhy" jako v tréninku (respektuje form reset).
  const info = rankInfo(ex, setting, best || pb.weight)
  const prog = info.progress
  const bestWeight = best || pb.weight
  // Pruh = podíl váhy dalšího ranku (stejně jako ve Stats → Strength).
  // Postup od prahu současného ranku dával na prahu prázdný pruh.
  const rankShare = prog?.next ? Math.max(0, Math.min(100, (bestWeight / prog.next.weight) * 100)) : 100

  const chartData = progress.pts
    .slice(0, CHART_POINTS)
    .reverse()
    .map((p) => ({
      x: formatDayShort(p.date),
      y: p.value,
      title: formatDay(p.date, now),
      detail: `${kg(p.value)} kg`,
    }))

  return (
    <div className="mx-auto max-w-md px-4 pt-2">
      {/* Zpět: jen ikona, sama na řádku vlevo nahoře, nadpis pod ní —
          stejně na všech obrazovkách druhé úrovně. */}
      <button onClick={() => goBackOr(navigate, '/stats')} className="btn-icon -ml-3" aria-label="Back">
        <ChevronLeft size={24} aria-hidden="true" />
      </button>

      <header>
        <h1 className="break-words text-4xl text-ink">{name}</h1>
        <p className="mt-2 text-sm text-ink2">
          {pb.sessions > 0 ? `${pb.sessions} ${pb.sessions === 1 ? 'session' : 'sessions'} logged` : 'No sessions logged yet'}
        </p>
      </header>

      {/* ---- Rekord ---- */}
      <section className="mt-6" aria-label="Record">
        <p className="flex items-center gap-2 text-sm font-semibold text-pr">
          <TrophyIcon size={16} aria-hidden="true" /> Record
        </p>
        {pb.weight > 0 ? (
          <>
            <p className="t-num mt-1 text-6xl text-ink">
              {kg(pb.weight)}
              <span className="ml-2 text-3xl text-ink2">kg</span>
            </p>
            <p className="mt-1 text-sm text-ink2">Heaviest set · {formatDay(pb.weightDate, now)}</p>
            {/* Tři vedlejší rekordy jako řada čísel, ne dlaždice s ikonami. */}
            {/* Tři vedle sebe jen když se vejdou; jinak pod sebou (velké
                písmo, úzký telefon) — číslo a jednotka se nikdy nerozdělí. */}
            <dl className="mt-4 flex flex-wrap gap-3 border-y border-line py-3">
              <Figure label="Best set" value={pb.bestSet ? `${kg(pb.bestSet.weight)} × ${pb.bestSet.reps}` : '—'} />
              <Figure label="Est. 1RM" value={pb.e1rm ? `${trimNum(pb.e1rm, 1)} kg` : '—'} />
              <Figure label="Best volume" value={pb.volume ? `${Math.round(pb.volume).toLocaleString('en')} kg` : '—'} />
            </dl>
          </>
        ) : (
          <p className="mt-1 text-base text-ink2">
            Nothing yet. Log a working set of {name} and your record shows up here.
          </p>
        )}
      </section>

      {/* ---- Vývoj: věta, pak graf ---- */}
      {sessions.length > 0 && (
        <div className="mt-8">
          <Insight title="Progress" text={progress.summary.text}>
            {chartData.length >= 2 && (
              <SeriesChart
                data={chartData}
                label={`Heaviest set per session, kg${progress.pts.length > CHART_POINTS ? ` · last ${CHART_POINTS} sessions` : ''}`}
                format={(v) => trimNum(v, 1)}
              />
            )}
          </Insight>
        </div>
      )}

      {/* ---- Rank cviku ---- */}
      <section className="mt-8">
        <h2 className="sec-title">Rank</h2>
        {info.kind === 'none' ? (
          <p className="mt-1 text-base text-ink2">
            Assisted machines aren’t ranked. Less assistance is the progress here.
          </p>
        ) : info.needsStack ? (
          <>
            <p className="mt-1 text-base text-ink2">
              Every stack is different. Enter the full stack of this machine and its nine ranks scale to it.
            </p>
            <button onClick={() => setEditStack(true)} className="btn-secondary mt-3 w-full">
              Set the full stack
            </button>
          </>
        ) : (
          <>
            <div className="mt-2 flex items-center gap-3">
              {/* Odznak je ilustrace ranku (barva i kresba), text vedle ho pojmenuje. */}
              <RankBadge rank={prog.rank} locked={!prog.rank} size={48} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">{prog.rank ? prog.rank.name : 'Unranked'}</p>
                <p className="text-sm text-ink2 tabular-nums">
                  {prog.maxed
                    ? 'Top 1%. Nothing above this.'
                    : `${fmtKg(prog.toNext)} kg to ${prog.next.name} (${fmtKg(prog.next.weight)} kg)`}
                </p>
              </div>
            </div>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-raised"
              role="progressbar"
              aria-valuenow={Math.round(rankShare)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={prog.maxed ? 'Top rank reached' : `${fmtKg(bestWeight)} of ${fmtKg(prog.next.weight)} kg for ${prog.next.name}`}
            >
              <div className="h-full rounded-full bg-ink" style={{ width: `${rankShare}%` }} />
            </div>
            <p className="mt-2 text-xs text-ink2">
              {info.kind === 'stack' ? `Scaled to a full stack of ${fmtKg(info.fullStack)} kg` : 'Free weight scale'}
            </p>

            {/* Celý žebříček je devět řádků — rozbalí se na vyžádání, ať
                nestojí mezi grafem a historií. */}
            <button
              onClick={() => setShowLadder((v) => !v)}
              aria-expanded={showLadder}
              className="btn-text -ml-3 mt-1"
            >
              {showLadder ? 'Hide all ranks' : 'Show all 9 ranks'}
            </button>
            {showLadder && (
              <ol className="border-t border-line">
                {[...info.ladder].reverse().map((r) => {
                  const got = bestWeight + 0.001 >= r.weight
                  return (
                    <li key={r.key} className="flex items-center gap-3 border-b border-line py-2">
                      <RankBadge rank={r} locked={!got} size={24} />
                      <span className={`min-w-0 flex-1 text-sm ${got ? 'font-bold text-ink' : 'text-ink2'}`}>{r.name}</span>
                      {/* Dosažený rank: fajfka a slovo, ne jen barva. */}
                      {got && (
                        <span className="flex items-center gap-1 text-xs text-ink2">
                          <CheckIcon size={14} aria-hidden="true" /> reached
                        </span>
                      )}
                      <span className={`w-20 text-right text-sm tabular-nums ${got ? 'font-bold text-ink' : 'text-ink2'}`}>
                        {fmtKg(r.weight)} kg
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}

            {canBeStack(ex) && (
              <button onClick={() => setEditStack(true)} className="btn-secondary mt-3 w-full">
                {info.kind === 'stack' ? 'Edit machine setup' : 'Machine setup'}
              </button>
            )}
          </>
        )}
      </section>

      {/* ---- Historie ---- */}
      {sessions.length > 0 && (
        <section className="mt-8">
          <h2 className="sec-title">Session history</h2>
          <p className="mt-1 text-sm text-ink2">Change on the right is estimated 1RM against the session before.</p>
          <div className="mt-2">
            {sessions.slice(0, shown).map((s, i) => {
              const prev = sessions[i + 1]
              const delta = prev ? s.topE1rm - prev.topE1rm : 0
              return (
                <button
                  key={`${s.workout}-${s.date}`}
                  onClick={() => navigate(`/history/${s.workout}`)}
                  className="row"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{formatDay(s.date, now)}</span>
                    <span className="block break-words text-sm text-ink2 tabular-nums">
                      {/* Pevné mezery: řádek se smí zalomit jen mezi sériemi,
                          ne uprostřed „60 × 6". */}
                      {s.sets.map((x) => `${kg(x.weight)}\u00a0×\u00a0${x.reps}`).join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block whitespace-nowrap text-sm text-ink2 tabular-nums">{Math.round(s.volume).toLocaleString('en')} kg</span>
                    {prev && <Trend delta={delta} />}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-ink3" />
                </button>
              )
            })}
          </div>
          {sessions.length > shown && (
            <button onClick={() => setShown((n) => n + NEXT_PAGE)} className="btn-secondary mt-4 w-full">
              {/* Když zbývá méně než jedna stránka, obě čísla byla stejná
                  („Show 35 more · 35 older"). */}
              {sessions.length - shown > NEXT_PAGE
                ? `Show ${NEXT_PAGE} more · ${sessions.length - shown} older`
                : `Show ${sessions.length - shown} older`}
            </button>
          )}
        </section>
      )}

      {editStack && (
        <StackSheet
          exercise={ex}
          setting={setting}
          suggested={ownerStackHint(user, name)}
          onSave={saveStack}
          onClose={() => setEditStack(false)}
        />
      )}
    </div>
  )
}

// Změna proti minulému tréninku slovem i znaménkem — samotný barevný
// trojúhelník nepřečte čtečka ani člověk, který nerozliší červenou a zelenou.
function Trend({ delta }) {
  if (delta > 0.5) return <span className="block text-sm font-semibold text-success tabular-nums">Up {trimNum(delta, 1)} kg</span>
  if (delta < -0.5)
    return <span className="block text-sm font-semibold text-danger tabular-nums">Down {trimNum(-delta, 1)} kg</span>
  return <span className="block text-sm text-ink2">Same</span>
}

function Figure({ label, value }) {
  return (
    // Bez min-w-0: položka se nesmí smrsknout pod šířku svého čísla,
    // jinak by se řada nezalomila a číslo přeteklo do souseda.
    <div className="flex-1">
      <dt className="text-xs text-ink2">{label}</dt>
      <dd className="mt-1 whitespace-nowrap font-semibold text-ink tabular-nums">{value}</dd>
    </div>
  )
}
