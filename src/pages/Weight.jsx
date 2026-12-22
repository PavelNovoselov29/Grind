// Obrazovka Weight — tracker váhy.
// Shora dolů: cíl → odhad bilance → graf → zápis → historie.
//
// Obrazovka jen skládá stav a kreslí:
//   výpočet                        lib/weightTrend  (řídí se skillem weight-trend)
//   vyhodnocení odpovědí úložiště  lib/weightLog
//   texty                          lib/weightTexts
// Data jsou stejný log váhy, který už používá Stats → Body (žádná migrace).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { addBodyweight, deleteBodyweight, getBodyweightLog, getProfile, getWeightGoal, setWeightGoal, WEIGHT_GOALS } from '../lib/backend'
import { analyzeWeight, dayKeyFromDate, HISTORY_PAGE_SIZE, MIN_ENTRIES_IN_WINDOW, MIN_SPAN_DAYS } from '../lib/weightTrend'
import { historyRows, prefillWeight, profileWeightAfterDelete, readLogResponse, readWriteResponse, settleDelete, settleWrite } from '../lib/weightLog'
import {
  BACK,
  COLLECTING_PROGRESS_LABEL,
  COLLECTING_RULE,
  COLLECTING_TITLE,
  collectingNeeded,
  collectingProgress,
  DELETE_CANCEL,
  DELETE_CONFIRM,
  DELETE_ERRORS,
  DELETE_TITLE,
  deletedNotice,
  deleteNote,
  DELETING,
  DISCLAIMER,
  EMPTY_TEXT,
  EMPTY_TITLE,
  formatDayRelative,
  formatKg,
  GOAL_EMPTY,
  GOAL_LABELS,
  GOAL_SAVE_FAILED,
  GOAL_TITLE,
  HINT_TEXTS,
  HISTORY_EMPTY,
  HISTORY_TITLE,
  historyRowLabel,
  INVALID_REASONS,
  LOAD_ERROR_TITLE,
  loadErrorText,
  LOADING,
  LOG_BUTTON,
  paceText,
  rangeText,
  RETRY,
  savedNotice,
  SCREEN_TITLE,
  SHOW_MORE,
  STALE_COPY,
  STALE_TITLE,
  staleText,
  statusTitle,
  trendLabel,
  UNKNOWN_DATE,
} from '../lib/weightTexts'
import ConfirmSheet from '../components/ConfirmSheet'
import Glyph from '../components/glyphs'
import { CheckIcon, ChevronRight, PencilIcon, PlusIcon, TrashIcon } from '../components/icons'
import WeightChart from '../components/WeightChart'
import WeightEntrySheet from '../components/WeightEntrySheet'

const LABEL = 'text-[10px] font-bold uppercase tracking-widest text-gray-400'
const CLOCK_CHECK_MS = 60000 // jak často se ověřuje, jestli už není další den
const todayKey = () => dayKeyFromDate(new Date())

export default function Weight() {
  const { user } = useAuth()
  if (!user) return null
  // key: jiný účet = úplně nový stav obrazovky, nic se nepřenese.
  return <WeightScreen key={user.id} userId={user.id} />
}

function WeightScreen({ userId }) {
  const navigate = useNavigate()
  const location = useLocation()

  // phase: 'loading' | 'ready' | 'error'. stale = na obrazovce je uložená
  // kopie, protože server neodpověděl včas.
  const [view, setView] = useState({ phase: 'loading', log: null, stale: false, offline: false })
  const [goal, setGoal] = useState(() => getWeightGoal(userId))
  const [goalError, setGoalError] = useState(false)
  const [today, setToday] = useState(todayKey)
  const [profileWeight, setProfileWeight] = useState(null)
  const [sheet, setSheet] = useState(null) // { kind: 'add' | 'edit' | 'delete', … }
  const [deleting, setDeleting] = useState(false)
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('') // oznámení pro čtečku obrazovky
  const [shown, setShown] = useState(HISTORY_PAGE_SIZE)
  const requestRef = useRef(0) // platí jen odpověď na poslední dotaz
  const writingRef = useRef(false) // během zápisu se seznam na pozadí nenačítá

  const loadLog = useCallback(async () => {
    if (writingRef.current) return
    const request = ++requestRef.current
    let res = null
    try {
      res = await getBodyweightLog(userId)
    } catch {
      // vyhodnotí se níž jako chyba načtení
    }
    if (request !== requestRef.current) return
    const read = readLogResponse(res)
    setView((prev) => {
      if (read.kind === 'error') {
        // Obnovení na pozadí se nepovedlo: nech, co na obrazovce je.
        // Bez dat ale nikdy neukazuj „žádné záznamy" — je to chyba načtení.
        return prev.log ? prev : { phase: 'error', log: null, stale: false, offline: read.offline }
      }
      return { phase: 'ready', log: read.log, stale: read.kind === 'stale', offline: false }
    })
  }, [userId])

  useEffect(() => {
    loadLog()
  }, [loadLog])

  // Appka umí ležet na pozadí přes noc. Po návratu (a jednou za minutu,
  // když zůstane otevřená) se „dnešek" bere znovu z hodin a log se načte znovu.
  useEffect(() => {
    const refreshDay = () => setToday(todayKey()) // stejný den = React nic nepřekresluje
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      refreshDay()
      loadLog()
    }
    const timer = setInterval(refreshDay, CLOCK_CHECK_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [loadLog])

  const analysis = useMemo(() => analyzeWeight(view.log || [], { today, goal }), [view.log, today, goal])
  const rows = useMemo(() => historyRows(analysis.series, analysis.invalid), [analysis])
  const hasEntries = Boolean(analysis.last)

  // Prázdný log: pole se předvyplní vahou z profilu (z úvodního dotazníku).
  useEffect(() => {
    if (view.phase !== 'ready' || hasEntries) return
    let alive = true
    getProfile(userId)
      .then((res) => {
        if (alive) setProfileWeight(res?.data?.bodyweight ?? null)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [view.phase, hasEntries, userId])

  function goBack() {
    // Otevřeno napřímo (bez historie) → zpět by vedlo mimo appku.
    if (location.key === 'default') navigate('/', { replace: true })
    else navigate(-1)
  }

  function retry() {
    setView({ phase: 'loading', log: null, stale: false, offline: false })
    loadLog()
  }

  function chooseGoal(next) {
    if (next === goal) return
    if (setWeightGoal(userId, next)) {
      setGoal(next)
      setGoalError(false)
    } else {
      setGoalError(true)
    }
  }

  function openSheet(kind, entry) {
    const now = todayKey()
    setToday(now)
    setPageError('')
    setNotice('')
    setSheet({ kind, entry, today: now })
  }

  // Zápis (nový i oprava). Vrací výsledek listu, který při chybě zůstane
  // otevřený i s napsaným číslem.
  async function saveEntry(date, weight) {
    writingRef.current = true
    requestRef.current += 1 // rozběhnuté načítání by mohlo přinést seznam bez nového záznamu
    let writeRes = null
    let rereadRes = null
    try {
      writeRes = await addBodyweight(userId, weight, date)
    } catch {
      // např. plné úložiště telefonu — zápis není potvrzený
    }
    if (readWriteResponse(writeRes).ok) {
      try {
        rereadRes = await getBodyweightLog(userId)
      } catch {
        // seznam se dopočítá z potvrzeného zápisu
      }
    }
    writingRef.current = false
    const settled = settleWrite(view.log || [], writeRes, rereadRes)
    if (!settled.ok) {
      // Jak to na serveru dopadlo, nevíme — ať seznam ukáže pravdu.
      loadLog()
      return { ok: false, reason: settled.reason }
    }
    const fresh = readLogResponse(rereadRes).kind === 'ok'
    setView((prev) => ({ phase: 'ready', log: settled.log, stale: fresh ? false : prev.stale, offline: false }))
    setToday(todayKey())
    setSheet(null)
    setNotice(savedNotice(settled.entry.date, settled.entry.weight))
    return { ok: true }
  }

  async function removeEntry(entry) {
    setSheet(null)
    setPageError('')
    setDeleting(true)
    writingRef.current = true
    requestRef.current += 1
    let deleteRes = null
    let rereadRes = null
    try {
      deleteRes = await deleteBodyweight(userId, entry.date)
    } catch {
      // smazání není potvrzené
    }
    if (deleteRes && !deleteRes.error) {
      try {
        rereadRes = await getBodyweightLog(userId)
      } catch {
        // rozhodne potvrzení serveru
      }
    }
    writingRef.current = false
    const settled = settleDelete(view.log || [], entry.date, deleteRes, rereadRes)
    const fresh = readLogResponse(rereadRes).kind === 'ok'
    setView((prev) => ({ ...prev, log: settled.log, stale: fresh ? false : prev.stale }))
    setDeleting(false)
    if (settled.ok) {
      setNotice(deletedNotice(entry.date))
    } else {
      setPageError(DELETE_ERRORS[settled.reason] || DELETE_ERRORS.unconfirmed)
      loadLog()
    }
  }

  const ready = view.phase === 'ready'
  return (
    <div className="route-view mx-auto max-w-md space-y-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-7">
      <header>
        <button type="button" onClick={goBack} className="mb-3 flex min-h-[44px] items-center gap-1 text-sm text-gray-400 active:scale-95">
          <ChevronRight size={16} className="rotate-180" aria-hidden="true" /> {BACK}
        </button>
        <h1 className="text-3xl font-extrabold tracking-tight">
          <span className="text-gradient">{SCREEN_TITLE}</span>
        </h1>
      </header>

      {/* 1) Cíl */}
      <GoalPicker goal={goal} failed={goalError} onChoose={chooseGoal} />

      {/* 2) Hlavní karta: status, rozsah kcal/den, nápověda */}
      {view.phase === 'loading' && (
        <section className="card" aria-busy="true">
          <p className="text-sm text-gray-400">{LOADING}</p>
        </section>
      )}
      {view.phase === 'error' && (
        <section className="card" role="alert">
          <h2 className="text-lg font-bold text-white">{LOAD_ERROR_TITLE}</h2>
          <p className="mt-1 text-sm text-gray-300">{loadErrorText(view.offline)}</p>
          <button type="button" onClick={retry} className="tap mt-4 min-h-[44px] rounded-2xl border border-line px-5 text-sm font-semibold text-gray-200">
            {RETRY}
          </button>
        </section>
      )}
      {ready && view.stale && <p className="rounded-xl border border-line bg-card/60 px-3 py-2 text-xs text-gray-400">{STALE_COPY}</p>}
      {ready && <StatusCard analysis={analysis} />}

      {ready && (
        <>
          {/* 3) Graf */}
          <WeightChart series={analysis.series} today={today} />

          {/* 4) Zápis. Lišta se drží u spodního okraje, dokud k ní stránka
              nedoroluje — tlačítko je tak vidět hned po otevření i na malém
              telefonu. Stejný postup jako spodní lišta v editoru splitu. */}
          <div className="sticky bottom-0 z-10 -mx-5 bg-bg/95 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
            <button
              type="button"
              onClick={() => openSheet('add')}
              disabled={deleting}
              className="btn-primary flex w-full items-center justify-center gap-2 disabled:opacity-60"
            >
              <PlusIcon size={18} aria-hidden="true" /> {LOG_BUTTON}
            </button>
          </div>

          {/* 5) Historie */}
          <section aria-labelledby="weight-history-title">
            <h2 id="weight-history-title" className={LABEL}>
              {HISTORY_TITLE}
            </h2>
            {deleting && (
              <p role="status" className="mt-2 text-sm text-gray-400">
                {DELETING}
              </p>
            )}
            {pageError && (
              <p role="alert" className="mt-2 rounded-xl border border-line bg-card/60 px-3 py-2 text-sm text-amber-400/90">
                {pageError}
              </p>
            )}
            {rows.length === 0 ? (
              <p className="mt-2 text-sm text-gray-400">{HISTORY_EMPTY}</p>
            ) : (
              <ul className="card mt-2 divide-y divide-line p-0">
                {rows.slice(0, shown).map((row, index) => (
                  <HistoryRow
                    key={`${row.date}:${index}`}
                    row={row}
                    today={today}
                    disabled={deleting}
                    onOpen={() => openSheet(row.invalid === 'date' ? 'delete' : 'edit', { date: row.date, weight: row.weight })}
                  />
                ))}
              </ul>
            )}
            {rows.length > shown && (
              <button
                type="button"
                onClick={() => setShown((n) => n + HISTORY_PAGE_SIZE)}
                className="tap mt-3 min-h-[44px] w-full rounded-2xl border border-line text-sm font-semibold text-gray-300"
              >
                {SHOW_MORE}
              </button>
            )}
          </section>
        </>
      )}

      <p role="status" className="sr-only">
        {notice}
      </p>

      {sheet && sheet.kind !== 'delete' && (
        <WeightEntrySheet
          key={`${sheet.kind}:${sheet.entry?.date ?? ''}`}
          mode={sheet.kind}
          entry={sheet.entry}
          log={view.log}
          prefill={prefillWeight(analysis.last, profileWeight)}
          today={sheet.today}
          onSave={saveEntry}
          onDelete={() => setSheet({ ...sheet, kind: 'delete' })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet && sheet.kind === 'delete' && (
        <ConfirmSheet
          title={DELETE_TITLE}
          note={deleteNote(sheet.entry.date, sheet.entry.weight, profileWeightAfterDelete(view.log, sheet.entry.date))}
          confirmLabel={DELETE_CONFIRM}
          cancelLabel={DELETE_CANCEL}
          onConfirm={() => removeEntry(sheet.entry)}
          onCancel={() => setSheet(null)}
          onDismiss={() => setSheet(null)}
        />
      )}
    </div>
  )
}

// ---------- 1) Cíl ----------
// Změna cíle nemění historii ani výpočet — jen to, s čím se tempo porovnává.
function GoalPicker({ goal, failed, onChoose }) {
  return (
    <section aria-labelledby="weight-goal-title">
      <h2 id="weight-goal-title" className={LABEL}>
        {GOAL_TITLE}
      </h2>
      <div role="radiogroup" aria-labelledby="weight-goal-title" className="mt-2 grid grid-cols-3 gap-1 rounded-2xl border border-line bg-card p-1">
        {WEIGHT_GOALS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={goal === id}
            onClick={() => onChoose(id)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${
              goal === id ? 'bg-white/10 text-white' : 'text-gray-400'
            }`}
          >
            {/* Výběr není jen barvou: vybraný cíl má i zatržítko. */}
            {goal === id && <CheckIcon size={14} aria-hidden="true" />}
            {GOAL_LABELS[id]}
          </button>
        ))}
      </div>
      {!goal && <p className="mt-2 text-xs text-gray-400">{GOAL_EMPTY}</p>}
      {failed && (
        <p role="alert" className="mt-2 text-xs text-amber-400/90">
          {GOAL_SAVE_FAILED}
        </p>
      )}
    </section>
  )
}

// ---------- 2) Hlavní karta ----------
// Status se neříká jen barvou: je to slovo + neutrální ikona. Barvy témat
// se navíc mezi sebou kryjí (akcent bývá skoro stejný jako „úspěch").
const STATUS_GLYPH = { deficit: 'down', surplus: 'up', maintenance: 'scale' }

function StatusCard({ analysis }) {
  const { state } = analysis
  let glyph = 'scale'
  let title = EMPTY_TITLE
  let body

  if (state === 'empty') {
    body = <p className="mt-3 text-sm leading-relaxed text-gray-300">{EMPTY_TEXT}</p>
  } else if (state === 'stale') {
    title = STALE_TITLE
    body = <p className="mt-3 text-sm leading-relaxed text-gray-300">{staleText(analysis.daysSinceLast)}</p>
  } else if (state === 'collecting') {
    title = COLLECTING_TITLE
    // Hotovo je, až jsou splněné OBĚ podmínky — ukazuje se ta pomalejší.
    const { entries, spanDays } = analysis.window
    const share = Math.min(1, entries / MIN_ENTRIES_IN_WINDOW, spanDays / MIN_SPAN_DAYS)
    body = (
      <>
        <p className="mt-3 text-sm font-semibold tabular-nums text-gray-200">{collectingProgress(analysis.window)}</p>
        <div
          role="progressbar"
          aria-label={COLLECTING_PROGRESS_LABEL}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share * 100)}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-gray-300">{collectingNeeded(analysis.needed)}</p>
        <p className="mt-1 text-xs leading-relaxed text-gray-400">{COLLECTING_RULE}</p>
      </>
    )
  } else {
    glyph = STATUS_GLYPH[analysis.status]
    title = statusTitle(analysis)
    body = (
      <>
        <p className="mt-3 text-sm leading-relaxed text-gray-200">{HINT_TEXTS[analysis.hint]}</p>
        <p className="mt-2 text-xs tabular-nums text-gray-400">{paceText(analysis.pacePct)}</p>
      </>
    )
  }

  return (
    <section className="card" aria-labelledby="weight-status-title">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line">
          <Glyph name={glyph} tone="slate" size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="weight-status-title" className="text-2xl font-extrabold leading-tight tracking-tight text-white">
            {title}
          </h2>
          {state === 'ready' && <p className="mt-0.5 text-base font-semibold text-gray-200">{rangeText(analysis.range)}</p>}
        </div>
      </div>
      {body}
      <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-gray-400">{DISCLAIMER}</p>
    </section>
  )
}

// ---------- 5) Řádek historie ----------
// Celý řádek je tlačítko (cíl pro palec ≥ 44 px): otevře úpravu, kde je
// i smazání. Záznam s nečitelným datem upravit nejde, jen smazat.
function HistoryRow({ row, today, disabled, onOpen }) {
  const unreadable = row.invalid === 'date'
  const dateText = unreadable ? String(row.date ?? UNKNOWN_DATE) : formatDayRelative(row.date, today)
  const weightText = typeof row.weight === 'number' ? `${formatKg(row.weight)} kg` : String(row.weight ?? '')
  const label = row.invalid ? `${historyRowLabel(dateText, row.weight)}. ${INVALID_REASONS[row.invalid]}` : historyRowLabel(dateText, row.weight)
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        disabled={disabled}
        aria-label={label}
        className="tap-soft flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left disabled:opacity-50"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-white">{dateText}</span>
          {row.invalid ? (
            <span className="block text-xs text-amber-400/90">{INVALID_REASONS[row.invalid]}</span>
          ) : (
            <span className="block text-xs tabular-nums text-gray-400">{trendLabel(row.trend)}</span>
          )}
        </span>
        <span className="shrink-0 font-bold tabular-nums text-white">{weightText}</span>
        {unreadable ? (
          <TrashIcon size={16} className="shrink-0 text-gray-400" aria-hidden="true" />
        ) : (
          <PencilIcon size={16} className="shrink-0 text-gray-400" aria-hidden="true" />
        )}
      </button>
    </li>
  )
}
