// List pro zápis a úpravu váhy (obrazovka Weight).
// Pole je předvyplněné poslední vahou, takže běžný den = pár ťuknutí:
// otevřít, případně upravit číslo (klávesnicí nebo tlačítky − / +), uložit.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { onWaking } from '../lib/api'
import { dayKeyFromDate, dayNumber, isValidWeight, MAX_WEIGHT_KG, MIN_WEIGHT_KG, parseWeightInput, WEIGHT_STEP_KG } from '../lib/weightTrend'
import {
  alreadyLogged,
  CANCEL,
  DELETE,
  FIELD_DATE,
  FIELD_WEIGHT,
  formatDayFull,
  formatKgInput,
  INPUT_ERRORS,
  SAVE,
  SAVE_ERRORS,
  SAVING,
  SHEET_ADD_TITLE,
  SHEET_EDIT_TITLE,
  stepDown,
  stepUp,
  UPDATE,
  WAKING,
} from '../lib/weightTexts'
import { TrashIcon } from './icons'
import { fromUnit, getUnit, toUnit } from '../lib/units'

const LABEL = 'text-[10px] font-bold uppercase tracking-widest text-gray-400'
// Rozměr v px, ne v rem: při zvětšeném písmu by tlačítka narostla a z pole
// mezi nimi by zbyl proužek, do kterého se číslo nevejde.
const STEP_BUTTON = 'tap flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-xl border border-line text-2xl font-bold leading-none text-gray-200 disabled:opacity-40'
const INPUT_MAX_CHARS = 7 // „300.00" + rezerva; delší text váha být nemůže

// ---------- Klávesnice ----------
// Webview se na iPhonu při otevření klávesnice nezmenší, takže by spodní
// list i s tlačítkem Save zůstal pod ní — a desetinná klávesnice nemá Enter,
// bez viditelného tlačítka by nešlo uložit. Proto se list zvedne o výšku
// klávesnice (rozdíl mezi oknem a jeho viditelnou částí).
const KEYBOARD_MIN_PX = 80 // menší rozdíl není klávesnice (lišta prohlížeče, zoom)
function subscribeViewport(onChange) {
  const viewport = window.visualViewport
  if (!viewport) return () => {}
  viewport.addEventListener('resize', onChange)
  viewport.addEventListener('scroll', onChange)
  return () => {
    viewport.removeEventListener('resize', onChange)
    viewport.removeEventListener('scroll', onChange)
  }
}
function readKeyboardInset() {
  const viewport = window.visualViewport
  if (!viewport) return 0
  const hidden = Math.round(window.innerHeight - viewport.height - viewport.offsetTop)
  return hidden >= KEYBOARD_MIN_PX ? hidden : 0
}

// Číslo v jednotce uživatele → kila na setiny (kila se nemění).
const kgOf = (n) => Math.round(fromUnit(n) * 100) / 100

// mode      — 'add' | 'edit'
// entry     — upravovaný záznam { date, weight } (jen v režimu edit)
// log       — syrový log; podle něj se pozná, že vybraný den už záznam má
// prefill   — váha do pole při novém zápisu (číslo, nebo null)
// today     — klíč dnešního dne z okamžiku otevření (výchozí datum a jeho strop)
// onSave    — async (date, weight) => { ok, reason }; při úspěchu list zavře rodič
// onDelete  — jen v režimu edit: otevře potvrzení smazání
export default function WeightEntrySheet({ mode, entry, log, prefill, today, onSave, onDelete, onClose }) {
  const editing = mode === 'edit'
  const loggedOn = (day) => (log || []).find((e) => e.date === day) || null
  const textFor = (day) => {
    const existing = loggedOn(day)
    if (existing && isValidWeight(existing.weight)) return formatKgInput(existing.weight)
    return typeof prefill === 'number' ? formatKgInput(prefill) : ''
  }

  const [date, setDate] = useState(editing ? entry.date : today)
  // Při úpravě se ukáže i neplatná hodnota (třeba „5") — ať je vidět, co se opravuje.
  const [text, setText] = useState(() => (editing ? formatKgInput(Number(entry.weight)) : textFor(today)))
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [waking, setWaking] = useState(false)
  const inputRef = useRef(null)
  const keyboardInset = useSyncExternalStore(subscribeViewport, readKeyboardInset, () => 0)

  // „Server se probouzí" — ať dlouhé ukládání nevypadá jako zaseknutá appka.
  useEffect(() => onWaking(setWaking), [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [saving, onClose])

  const existing = editing ? null : loggedOn(date)
  const parsed = parseWeightInput(text, kgOf)

  function changeText(value) {
    setText(value.replace(/[^0-9.,]/g, '').slice(0, INPUT_MAX_CHARS))
    setTouched(true)
    setError('')
  }

  function changeDate(value) {
    setDate(value)
    setError('')
    // Dokud člověk do pole nesáhl, ukazuje váhu vybraného dne (nebo poslední váhu).
    if (!touched) setText(textFor(value))
  }

  function step(direction) {
    if (!parsed.ok) return
    const next = kgOf(Math.round((toUnit(parsed.value) + direction * WEIGHT_STEP_KG) * 10) / 10)
    setText(formatKgInput(Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, next))))
    setTouched(true)
    setError('')
  }

  // Označí celé číslo, aby ho první stisk klávesy přepsal. Na iPhonu to jde
  // až po dokončení fokusu, proto o snímek později.
  function selectAll(e) {
    const input = e.target
    requestAnimationFrame(() => {
      try {
        input.setSelectionRange(0, input.value.length)
      } catch {
        // některé prohlížeče výběr u tohoto pole nedovolí — nevadí
      }
    })
  }

  async function submit(e) {
    e.preventDefault()
    if (saving) return
    if (!parsed.ok) {
      setError(INPUT_ERRORS[parsed.reason])
      inputRef.current?.focus()
      return
    }
    if (!editing) {
      // Dnešek znovu z hodin: list mohl zůstat otevřený přes půlnoc.
      const day = dayNumber(date)
      if (day === null) return setError(INPUT_ERRORS.dateMissing)
      if (day > dayNumber(dayKeyFromDate(new Date()))) return setError(INPUT_ERRORS.dateFuture)
    }
    setError('')
    setSaving(true)
    const result = await onSave(date, parsed.value)
    if (!result.ok) {
      setSaving(false)
      setError(SAVE_ERRORS[result.reason] || SAVE_ERRORS.unconfirmed)
    }
  }

  const title = editing ? SHEET_EDIT_TITLE : SHEET_ADD_TITLE
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up"
      style={keyboardInset ? { paddingBottom: keyboardInset + 12 } : undefined}
      onClick={saving ? undefined : onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        noValidate
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="card max-h-[85vh] w-full max-w-md overflow-y-auto bg-card p-5"
        style={keyboardInset ? { maxHeight: `calc(100vh - ${keyboardInset + 28}px)` } : undefined}
      >
        <h2 className="text-lg font-bold text-white">{title}</h2>

        <label htmlFor="weight-entry-value" className={`${LABEL} mt-4 block`}>
          {FIELD_WEIGHT}
        </label>
        <div className="mt-1.5 flex items-center gap-2">
          <button type="button" aria-label={stepDown()} disabled={!parsed.ok || saving} onClick={() => step(-1)} className={STEP_BUTTON}>
            {'\u2212'}
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line px-3 focus-within:border-accent">
            <input
              id="weight-entry-value"
              ref={inputRef}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              value={text}
              disabled={saving}
              onChange={(e) => changeText(e.target.value)}
              onFocus={selectAll}
              placeholder="0.0"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'weight-entry-error' : undefined}
              className="min-w-0 flex-1 bg-transparent py-3 text-center text-2xl font-black tabular-nums text-white outline-none placeholder:text-gray-600"
            />
            <span className="text-sm font-bold text-gray-400">{getUnit()}</span>
          </div>
          <button type="button" aria-label={stepUp()} disabled={!parsed.ok || saving} onClick={() => step(1)} className={STEP_BUTTON}>
            +
          </button>
        </div>

        {editing ? (
          <p className="mt-4 text-sm text-gray-300">
            <span className={`${LABEL} mr-2`}>{FIELD_DATE}</span>
            {formatDayFull(date)}
          </p>
        ) : (
          <>
            <label htmlFor="weight-entry-date" className={`${LABEL} mt-4 block`}>
              {FIELD_DATE}
            </label>
            <input
              id="weight-entry-date"
              type="date"
              value={date}
              max={today}
              disabled={saving}
              onChange={(e) => changeDate(e.target.value)}
              className="input mt-1.5 min-h-[48px] [color-scheme:dark]"
            />
            {existing && <p className="mt-2 text-xs text-gray-400">{alreadyLogged(existing.weight)}</p>}
          </>
        )}

        {error && (
          <p id="weight-entry-error" role="alert" className="mt-3 text-sm text-amber-400/90">
            {error}
          </p>
        )}
        {saving && waking && (
          <p role="status" className="mt-3 text-xs text-gray-400">
            {WAKING}
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-2xl border border-line py-3 font-semibold text-gray-200 active:scale-[0.97] disabled:opacity-40"
          >
            {CANCEL}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-2xl py-3 font-bold text-bg transition active:scale-[0.97] disabled:opacity-60"
            style={{ background: 'rgb(var(--color-accent))' }}
          >
            {saving ? SAVING : existing || editing ? UPDATE : SAVE}
          </button>
        </div>

        {editing && (
          <button
            type="button"
            onClick={onDelete}
            disabled={saving}
            className="tap mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-gray-400 disabled:opacity-40"
          >
            <TrashIcon size={16} aria-hidden="true" /> {DELETE}
          </button>
        )}
      </form>
    </div>,
    document.body
  )
}
