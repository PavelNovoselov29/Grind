// Obrazovka Weight — tracker váhy.
// Shora dolů: odhad bilance slovy → cíl → graf → historie; zápis je
// v liště u spodního okraje (zóna palce).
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
import { historyRows, prefillWeight, profileWeightAfterDelete, readLogResponse, runDelete, runWrite } from '../lib/weightLog'
import { haptic } from '../lib/native'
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
  rangeParts,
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
import { ChevronLeft, ChevronRight, TrashIcon } from '../components/icons'
import WeightChart from '../components/WeightChart'
import WeightEntrySheet from '../components/WeightEntrySheet'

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
  // undefined = profil se ještě nenačetl, null = váha v něm není
  const [profileWeight, setProfileWeight] = useState(undefined)
  const [sheet, setSheet] = useState(null) // { kind: 'add' | 'edit' | 'delete', … }
  // Úvodní obrazovka sem posílá s { log: true }: zápis se má otevřít rovnou.
  const [autoLog, setAutoLog] = useState(() => Boolean(location.state?.log))
  const [deleting, setDeleting] = useState(false)
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('') // oznámení pro čtečku obrazovky
  const [shown, setShown] = useState(HISTORY_PAGE_SIZE)
  const requestRef = useRef(0) // platí jen odpověď na poslední dotaz
  const writingRef = useRef(false) // během zápisu se seznam na pozadí nenačítá

  // Příznak z navigace se hned zahodí — jinak by obnovení stránky nebo návrat
  // z jiné obrazovky otevřely zápis znovu.
  const openedWithLog = Boolean(location.state?.log)
  useEffect(() => {
    if (openedWithLog) navigate(location.pathname, { replace: true, state: null })
  }, [openedWithLog, navigate, location.pathname])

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
  const ready = view.phase === 'ready'

  // Prázdný log: pole se předvyplní vahou z profilu (z úvodního dotazníku).
  useEffect(() => {
    if (view.phase !== 'ready' || hasEntries) return
    let alive = true
    getProfile(userId)
      .then((res) => {
        if (alive) setProfileWeight(res?.data?.bodyweight ?? null)
      })
      .catch(() => {
        if (alive) setProfileWeight(null)
      })
    return () => {
      alive = false
    }
  }, [view.phase, hasEntries, userId])

  // Zápis otevřený z úvodní obrazovky čeká, až je čím pole předvyplnit —
  // list si číslo bere jen jednou, při otevření.
  const autoSheet = autoLog && ready && (hasEntries || profileWeight !== undefined) ? { kind: 'add', today } : null
  const activeSheet = sheet || autoSheet

  function closeSheet() {
    setSheet(null)
    setAutoLog(false)
  }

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
    setAutoLog(false)
    setSheet({ kind, entry, today: now })
  }

  // Zápis (nový i oprava). Vrací výsledek listu, který při chybě zůstane
  // otevřený i s napsaným číslem.
  async function saveEntry(date, weight) {
    writingRef.current = true
    requestRef.current += 1 // rozběhnuté načítání by mohlo přinést seznam bez nového záznamu
    const settled = await runWrite({
      write: () => addBodyweight(userId, weight, date),
      reread: () => getBodyweightLog(userId),
      currentLog: view.log,
    })
    writingRef.current = false
    if (!settled.ok) {
      // Jak to na serveru dopadlo, nevíme — ať seznam ukáže pravdu.
      loadLog()
      return { ok: false, reason: settled.reason }
    }
    setView((prev) => ({ phase: 'ready', log: settled.log, stale: settled.fresh ? false : prev.stale, offline: false }))
    setToday(todayKey())
    closeSheet()
    haptic('medium')
    setNotice(savedNotice(settled.entry.date, settled.entry.weight))
    return { ok: true }
  }

  async function removeEntry(entry) {
    closeSheet()
    setPageError('')
    setDeleting(true)
    writingRef.current = true
    requestRef.current += 1
    const settled = await runDelete({
      remove: () => deleteBodyweight(userId, entry.date),
      reread: () => getBodyweightLog(userId),
      currentLog: view.log,
      date: entry.date,
    })
    writingRef.current = false
    setView((prev) => ({ ...prev, log: settled.log, stale: settled.fresh ? false : prev.stale }))
    setDeleting(false)
    if (settled.ok) {
      setNotice(deletedNotice(entry.date))
    } else {
      setPageError(DELETE_ERRORS[settled.reason] || DELETE_ERRORS.unconfirmed)
      loadLog()
    }
  }

  return (
    <>
      {/* Spodní padding = výška lišty se zápisem, ať poslední řádek historie
          nezůstane pod ní. */}
      <div className="route-view mx-auto max-w-md px-4 pt-2 pb-[calc(104px+env(safe-area-inset-bottom))]">
        {/* Zpět: jen ikona, sama na řádku vlevo nahoře, nadpis pod ní —
            stejně na všech obrazovkách druhé úrovně. */}
        <header>
          <button type="button" onClick={goBack} className="btn-icon -ml-3" aria-label={BACK}>
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
          <h1 className="screen-title">{SCREEN_TITLE}</h1>
        </header>

        {/* 1) Závěr slovy: status, rozsah kcal/den, nápověda */}
        {view.phase === 'loading' && (
          <p className="mt-4 text-base text-ink2" aria-busy="true">
            {LOADING}
          </p>
        )}
        {view.phase === 'error' && (
          <section className="mt-4" role="alert">
            <h2 className="sec-title">{LOAD_ERROR_TITLE}</h2>
            <p className="mt-2 text-base text-ink2">{loadErrorText(view.offline)}</p>
            <button type="button" onClick={retry} className="btn-secondary mt-4 w-full">
              {RETRY}
            </button>
          </section>
        )}
        {ready && view.stale && <p className="mt-4 text-sm text-ink2">{STALE_COPY}</p>}
        {ready && <StatusBlock analysis={analysis} />}

        {ready && (
          <>
            {/* 2) Cíl */}
            <GoalPicker goal={goal} failed={goalError} onChoose={chooseGoal} />

            {/* 3) Graf */}
            <WeightChart series={analysis.series} today={today} />

            {/* 4) Historie */}
            <section className="mt-6 border-t border-line pt-4" aria-labelledby="weight-history-title">
              <h2 id="weight-history-title" className="sec-title">
                {HISTORY_TITLE}
              </h2>
              {deleting && (
                <p role="status" className="mt-2 text-sm text-ink2">
                  {DELETING}
                </p>
              )}
              {pageError && (
                <p role="alert" className="mt-2 text-sm text-danger">
                  {pageError}
                </p>
              )}
              {rows.length === 0 ? (
                <p className="mt-2 text-base text-ink2">{HISTORY_EMPTY}</p>
              ) : (
                <ul className="mt-2 divide-y divide-line">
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
                // Každé ťuknutí počet zdvojnásobí: i roky historie jsou na pár ťuknutí.
                <button type="button" onClick={() => setShown((n) => n * 2)} className="btn-secondary mt-4 w-full">
                  {SHOW_MORE}
                </button>
              )}
            </section>
          </>
        )}

        <p role="status" className="sr-only">
          {notice}
        </p>
      </div>

      {/* 5) Zápis — jediné hlavní tlačítko obrazovky. Lišta je MIMO .route-view:
          ta má po dobu nástupní animace transform a fixed lišta by se během
          ní řídila celou stránkou místo displeje. */}
      {ready && (
        <div className="dock">
          <div className="mx-auto max-w-md">
            <button type="button" onClick={() => openSheet('add')} disabled={deleting} className="btn-primary w-full">
              {LOG_BUTTON}
            </button>
          </div>
        </div>
      )}

      {activeSheet && activeSheet.kind !== 'delete' && (
        <WeightEntrySheet
          key={`${activeSheet.kind}:${activeSheet.entry?.date ?? ''}`}
          mode={activeSheet.kind}
          entry={activeSheet.entry}
          log={view.log}
          prefill={prefillWeight(analysis.last, profileWeight)}
          today={activeSheet.today}
          onSave={saveEntry}
          onDelete={() => setSheet({ ...activeSheet, kind: 'delete' })}
          onClose={closeSheet}
        />
      )}
      {activeSheet && activeSheet.kind === 'delete' && (
        <ConfirmSheet
          title={DELETE_TITLE}
          note={deleteNote(activeSheet.entry.date, activeSheet.entry.weight, profileWeightAfterDelete(view.log, activeSheet.entry.date))}
          confirmLabel={DELETE_CONFIRM}
          cancelLabel={DELETE_CANCEL}
          onConfirm={() => removeEntry(activeSheet.entry)}
          onCancel={closeSheet}
          onDismiss={closeSheet}
        />
      )}
    </>
  )
}

// ---------- 1) Závěr slovy ----------
// Nejdřív status slovem, pod ním rozsah velkým číslem a věta, co z toho
// plyne. Status se neříká barvou — akcent patří jen tlačítku zápisu.
function StatusBlock({ analysis }) {
  const { state } = analysis
  let title = EMPTY_TITLE
  let body

  if (state === 'empty') {
    body = <p className="mt-2 text-base text-ink2">{EMPTY_TEXT}</p>
  } else if (state === 'stale') {
    title = STALE_TITLE
    body = <p className="mt-2 text-base text-ink2">{staleText(analysis.daysSinceLast)}</p>
  } else if (state === 'collecting') {
    title = COLLECTING_TITLE
    // Hotovo je, až jsou splněné OBĚ podmínky — ukazuje se ta pomalejší.
    const { entries, spanDays } = analysis.window
    const share = Math.min(1, entries / MIN_ENTRIES_IN_WINDOW, spanDays / MIN_SPAN_DAYS)
    body = (
      <>
        <p className="mt-2 text-base font-semibold tabular-nums text-ink">{collectingProgress(analysis.window)}</p>
        <div
          role="progressbar"
          aria-label={COLLECTING_PROGRESS_LABEL}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share * 100)}
          className="mt-3 h-2 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-ink" style={{ width: `${share * 100}%` }} />
        </div>
        <p className="mt-3 text-base text-ink">{collectingNeeded(analysis.needed)}</p>
        <p className="mt-1 text-sm text-ink2">{COLLECTING_RULE}</p>
      </>
    )
  } else {
    title = statusTitle(analysis)
    const parts = rangeParts(analysis.range)
    body = (
      <>
        {/* Čtečka dostane rozsah jednou větou; rozdělení na části je jen pro oko.
            Slovo, číslo a jednotka sedí na jednom účaří, když se vejdou —
            pod sebou to byly tři řádky tří stylů a závěr se četl po kouskách.
            Když se nevejdou (úzký telefon s velkým písmem), zalomí se po
            celých částech: nejdřív odskočí slovo nad číslo, až potom jednotka
            pod něj. Samotné číslo se nezalomí nikdy. */}
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2" aria-label={rangeText(analysis.range)}>
          <span aria-hidden="true" className="text-sm text-ink2">
            {parts.prefix}
          </span>
          <span aria-hidden="true" className="flex flex-wrap items-baseline gap-x-2">
            <span className="t-num whitespace-nowrap text-6xl leading-none text-ink">{parts.figure}</span>
            <span className="whitespace-nowrap text-sm text-ink2">{parts.unit}</span>
          </span>
        </p>
        <p className="mt-3 text-base text-ink">{HINT_TEXTS[analysis.hint]}</p>
        <p className="mt-1 text-sm tabular-nums text-ink2">{paceText(analysis.pacePct)}</p>
      </>
    )
  }

  return (
    <section className="mt-4" aria-labelledby="weight-status-title">
      <h2 id="weight-status-title" className="break-words text-2xl font-bold leading-tight text-ink">
        {title}
      </h2>
      {body}
      <p className="mt-3 text-sm text-ink2">{DISCLAIMER}</p>
    </section>
  )
}

// ---------- 2) Cíl ----------
// Změna cíle nemění historii ani výpočet — jen to, s čím se tempo porovnává.
function GoalPicker({ goal, failed, onChoose }) {
  return (
    <section className="mt-6 border-t border-line pt-4" aria-labelledby="weight-goal-title">
      <h2 id="weight-goal-title" className="sec-title">
        {GOAL_TITLE}
      </h2>
      <div role="group" aria-labelledby="weight-goal-title" className="mt-3 grid grid-cols-3 gap-2">
        {WEIGHT_GOALS.map((id) => (
          <button key={id} type="button" aria-pressed={goal === id} onClick={() => onChoose(id)} className={`chip ${goal === id ? 'chip-on' : ''}`}>
            {GOAL_LABELS[id]}
          </button>
        ))}
      </div>
      {!goal && <p className="mt-2 text-sm text-ink2">{GOAL_EMPTY}</p>}
      {failed && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {GOAL_SAVE_FAILED}
        </p>
      )}
    </section>
  )
}

// ---------- 4) Řádek historie ----------
// Celý řádek je tlačítko (cíl pro palec ≥ 56 px): otevře úpravu, kde je
// i smazání. Záznam s nečitelným datem upravit nejde, jen smazat.
function HistoryRow({ row, today, disabled, onOpen }) {
  const unreadable = row.invalid === 'date'
  const dateText = unreadable ? String(row.date ?? UNKNOWN_DATE) : formatDayRelative(row.date, today)
  const weightText = typeof row.weight === 'number' ? `${formatKg(row.weight)} kg` : String(row.weight ?? '')
  const label = row.invalid ? `${historyRowLabel(dateText, row.weight)}. ${INVALID_REASONS[row.invalid]}` : historyRowLabel(dateText, row.weight)
  return (
    <li>
      <button type="button" onClick={onOpen} disabled={disabled} aria-label={label} className="row disabled:opacity-[0.45]">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink">{dateText}</span>
          {row.invalid ? (
            <span className="block text-sm text-warn">{INVALID_REASONS[row.invalid]}</span>
          ) : (
            <span className="block text-sm tabular-nums text-ink2">{trendLabel(row.trend)}</span>
          )}
        </span>
        {/* Běžné tučné písmo, ne velká úzká číslice: ta patří aktuální
            hodnotě u nadpisu Trend. Dřív byla čísla v historii výraznější
            než ona a čtrnáct jich pod sebou přebilo všechno ostatní. */}
        <span className="shrink-0 whitespace-nowrap text-base font-bold tabular-nums text-ink">{weightText}</span>
        {unreadable ? (
          <TrashIcon size={18} className="shrink-0 text-ink2" aria-hidden="true" />
        ) : (
          <ChevronRight size={18} className="shrink-0 text-ink3" aria-hidden="true" />
        )}
      </button>
    </li>
  )
}
