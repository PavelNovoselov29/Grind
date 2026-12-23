// List pro zápis a úpravu váhy (obrazovka Weight).
// Pole je předvyplněné poslední vahou, takže běžný den = pár ťuknutí:
// otevřít, případně upravit číslo (tlačítky − / + nebo klávesnicí), uložit.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { onWaking } from '../lib/api'
import { haptic } from '../lib/native'
import { useKeyboardInset } from '../lib/useKeyboardInset'
import { dayKeyFromDate, dayNumber, isValidWeight, MAX_WEIGHT_KG, MIN_WEIGHT_KG, parseWeightInput, WEIGHT_STEP_KG } from '../lib/weightTrend'
import {
  alreadyLogged,
  CANCEL,
  DELETE,
  FIELD_DATE,
  FIELD_WEIGHT,
  formatDayFull,
  formatDayPicked,
  formatKgInput,
  INPUT_ERRORS,
  SAVE,
  SAVE_ERRORS,
  SAVING,
  SHEET_ADD_TITLE,
  SHEET_EDIT_TITLE,
  STEP_DOWN,
  STEP_UP,
  UPDATE,
  WAKING,
} from '../lib/weightTexts'
import { ChevronDown, MinusIcon, PlusIcon } from './icons'

const INPUT_MAX_CHARS = 7 // „300.00" + rezerva; delší text váha být nemůže
const STEPS_PER_KG = Math.round(1 / WEIGHT_STEP_KG) // zaokrouhlení po kroku (0.1 + 0.2 není 0.3)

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
  const formRef = useRef(null)
  // Webview se na iPhonu při otevření klávesnice nezmenší, takže by list
  // i s tlačítkem Save zůstal pod ní — a desetinná klávesnice nemá Enter,
  // bez viditelného tlačítka by nešlo uložit. List se proto zvedne nad ni.
  const keyboard = useKeyboardInset()

  // Fokus jde na list, ne do pole: čtečka obrazovky se přesune do dialogu,
  // ale klávesnice zůstane schovaná, dokud si o ni člověk neřekne.
  useEffect(() => {
    formRef.current?.focus({ preventScroll: true })
  }, [])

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
  const parsed = parseWeightInput(text)
  // Kroky fungují i z čísla mimo rozsah (starý záznam „5"): první krok ho
  // přitáhne na nejbližší povolenou váhu. Z prázdného pole není odkud krokovat.
  const stepBase = parsed.ok ? parsed.value : parsed.reason === 'range' ? Number(text.replace(',', '.')) : null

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
    if (stepBase === null) return
    haptic('tap')
    const next = Math.round((stepBase + direction * WEIGHT_STEP_KG) * STEPS_PER_KG) / STEPS_PER_KG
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

  // Nadpis a tlačítko mluví stejně: přepis existujícího dne je „Edit weight" /
  // „Update weight", i když se list otevřel přes „Log weight".
  const title = editing || existing ? SHEET_EDIT_TITLE : SHEET_ADD_TITLE
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 animate-fade-up"
      style={keyboard ? { paddingBottom: keyboard } : undefined}
      onClick={saving ? undefined : onClose}
      role="presentation"
    >
      <form
        ref={formRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        noValidate
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="sheet max-h-[92vh] w-full max-w-md overflow-y-auto px-4 pt-6 outline-none"
        style={keyboard ? { maxHeight: `calc(100vh - ${keyboard + 16}px)`, paddingBottom: 12 } : undefined}
      >
        <h2 className="sec-title">{title}</h2>

        {/* Stejný prvek jako váha série v tréninku: velké číslo, které je
            zároveň pole, a kroky po stranách. Klávesnice se sama neotvírá —
            běžný den je otevřít, případně pár kroků, uložit. */}
        <div className="mt-4 grid grid-cols-[56px_1fr_56px] items-center gap-2">
          <button type="button" aria-label={STEP_DOWN} disabled={stepBase === null || saving} onClick={() => step(-1)} className="step-btn disabled:opacity-[0.45]">
            <MinusIcon size={24} aria-hidden="true" />
          </button>
          <label className="block min-w-0">
            <input
              id="weight-entry-value"
              ref={inputRef}
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              value={text}
              disabled={saving}
              onChange={(e) => changeText(e.target.value)}
              onFocus={selectAll}
              placeholder="0.0"
              aria-label={`${FIELD_WEIGHT}, kg`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'weight-entry-error' : undefined}
              // Výška podle písma: pevných 56 px z .num-field by při velkém
              // písmu telefonu číslo nahoře a dole ořízlo.
              className="num-field h-[1em] min-h-[56px]"
            />
            <span className="pointer-events-none block text-center text-xs font-semibold text-ink2">kg</span>
          </label>
          <button type="button" aria-label={STEP_UP} disabled={stepBase === null || saving} onClick={() => step(1)} className="step-btn disabled:opacity-[0.45]">
            <PlusIcon size={24} aria-hidden="true" />
          </button>
        </div>

        {editing ? (
          <p className="mt-6 text-base text-ink">
            <span className="mr-2 text-sm text-ink2">{FIELD_DATE}</span>
            {formatDayFull(date)}
          </p>
        ) : (
          <>
            <label htmlFor="weight-entry-date" className="mt-6 block text-sm font-semibold text-ink2">
              {FIELD_DATE}
            </label>
            {/* Systémové pole data píše den podle jazyka telefonu („23.12.2026"),
                appka je ale anglicky. Pole proto zůstává (výběr dne i strop
                „max" dělá dál systém), jen je průhledné a leží přes náš text
                ve formátu appky. Ťuknutí kamkoli do řádku tak padne na
                skutečné pole a otevře systémový výběr. */}
            <div
              className={`input relative mt-1 flex items-center justify-between gap-3 focus-within:border-ink ${saving ? 'opacity-[0.45]' : ''}`}
            >
              <span aria-hidden="true" className="min-w-0 break-words py-2 tabular-nums">
                {formatDayPicked(date, today)}
              </span>
              <ChevronDown size={18} className="shrink-0 text-ink2" aria-hidden="true" />
              <input
                id="weight-entry-date"
                type="date"
                value={date}
                max={today}
                disabled={saving}
                onChange={(e) => changeDate(e.target.value)}
                // Na počítači otevírá výběr jen ikonka kalendáře uvnitř pole,
                // a ta je průhledná — proto ho otevřeme sami. Kde showPicker
                // není (starší iOS), otevře výběr samo ťuknutí na pole.
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker?.()
                  } catch {
                    // výběr už je otevřený nebo ho prohlížeč nedovolil — nevadí
                  }
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            {existing && <p className="mt-2 text-sm text-ink2">{alreadyLogged(existing.weight)}</p>}
          </>
        )}

        {error && (
          <p id="weight-entry-error" role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        {saving && waking && (
          <p role="status" className="mt-3 text-sm text-ink2">
            {WAKING}
          </p>
        )}

        <button type="submit" disabled={saving} className="btn-primary mt-6 w-full">
          {saving ? SAVING : existing || editing ? UPDATE : SAVE}
        </button>
        {/* Smazání není vedle uložení: je vlevo dole, tišší, a ještě se ptá. */}
        <div className={`mt-2 flex ${editing ? 'justify-between' : 'justify-center'}`}>
          {editing && (
            <button type="button" onClick={onDelete} disabled={saving} className="btn-text text-danger">
              {DELETE}
            </button>
          )}
          <button type="button" onClick={onClose} disabled={saving} className="btn-text">
            {CANCEL}
          </button>
        </div>
      </form>
    </div>,
    document.body
  )
}
