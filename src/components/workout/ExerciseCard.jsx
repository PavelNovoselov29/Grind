// Karta cviku v tréninku. Jedna série je „aktuální" — velká, s kroky − / +
// a osou s kotouči. Hotové série jsou kompaktní řádky, budoucí ztlumené.
// Zapisuje se velkým tlačítkem dole v liště (viz ActiveWorkout), ne malou
// fajfkou v řádku: palec zůstává celou dobu na jednom místě.
import { useState } from 'react'
import PlateBar from '../PlateBar'
import ActionSheet from '../ActionSheet'
import { CheckIcon, HistoryIcon, MoreIcon, PlusIcon, MinusIcon } from '../icons'
import { effectiveSet, weightStep, stepValue, cleanWeightInput, cleanRepsInput } from '../../lib/setPrefill'
import { haptic } from '../../lib/native'

// Velká číslice s kroky. Ťuknutím do čísla jde hodnotu přepsat ručně;
// označí se celá, takže první stisk na klávesnici ji nahradí.
function Stepper({ unit, value, step, inputMode, onChange, min = 0, max, ariaLabel }) {
  // Rozepsaný text, dokud je pole aktivní. Bez něj by vymazané pole hned
  // skočilo zpátky na předvyplněnou hodnotu a nešlo by ji přepsat.
  const [draft, setDraft] = useState(null)
  const clean = inputMode === 'decimal' ? cleanWeightInput : cleanRepsInput
  const bump = (dir) => {
    haptic('tap')
    setDraft(null)
    onChange(stepValue(value, dir * step, { min, max }))
  }
  return (
    <div className="grid grid-cols-[56px_1fr_56px] items-center gap-2">
      <button type="button" className="step-btn" onClick={() => bump(-1)} aria-label={`${ariaLabel}: minus ${step}`}>
        <MinusIcon size={24} />
      </button>
      <label className="block min-w-0">
        <input
          className="num-field"
          // „999.5" se s velkým písmem do pole mezi − a + nevešlo a pětka
          // zmizela pod tlačítkem. Delší číslo se zmenší, kratší zůstane velké.
          // Výška zůstává jako u plné velikosti (pole ji má v em): jinak by
          // řádek při přechodu 100 → 102.5 poskočil a tlačítka ujela pod palcem.
          style={
            String(draft ?? value).length >= 5
              ? { fontSize: String(draft ?? value).length >= 6 ? '2.3rem' : '2.8rem', height: 'calc(3.76rem * 1.05)' }
              : undefined
          }
          type="text"
          inputMode={inputMode}
          enterKeyHint="done"
          aria-label={ariaLabel}
          value={draft ?? value}
          placeholder="0"
          onFocus={(e) => {
            setDraft(value)
            e.target.select()
          }}
          onChange={(e) => {
            const v = clean(e.target.value)
            setDraft(v)
            onChange(v)
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.target.blur()
          }}
        />
        <span className="pointer-events-none block text-center text-xs font-semibold text-ink2">{unit}</span>
      </label>
      <button type="button" className="step-btn" onClick={() => bump(1)} aria-label={`${ariaLabel}: plus ${step}`}>
        <PlusIcon size={24} />
      </button>
    </div>
  )
}

const RIR_OPTIONS = [0, 1, 2, 3, 4, 5]

export default function ExerciseCard({
  ex,
  index,
  count,
  prevSets,
  lastNote,
  suggestion,
  focusJ, // index aktuální série v tomhle cviku, nebo null
  isBarbell,
  setting,
  resetDate,
  group, // { inGroup, letter, pos } u supersetu
  labelOf, // (j) => „2" / „2L"
  rankSlot,
  onFocus,
  onChange, // (j, field, value)
  onUncheck,
  onDeleteSet,
  onAddSet,
  onNote,
  onHistory,
  onApplySuggestion,
  onMove,
  onRemove,
  onToggleUnilateral,
}) {
  const [menu, setMenu] = useState(false)
  const done = ex.sets.filter((s) => s.done).length
  const complete = ex.sets.length > 0 && done === ex.sets.length

  return (
    <section className="card card-day space-y-3" aria-label={ex.name}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-xl font-bold leading-tight text-ink">
            {group?.inGroup && (
              <span className="mr-2 rounded bg-raised px-2 py-1 text-sm font-bold text-ink2">
                {group.letter}
                {group.pos}
              </span>
            )}
            {ex.name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink2">
            {complete ? (
              <span className="inline-flex items-center gap-1 font-semibold text-success">
                <CheckIcon size={14} /> Done
              </span>
            ) : (
              <span className="tabular-nums">
                {done} of {ex.sets.length} sets
              </span>
            )}
            {ex.unilateral && <span>· left and right</span>}
            {resetDate && <span>· counting from {new Date(resetDate).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</span>}
          </p>
        </div>
        <div className="-mr-2 -mt-2 flex shrink-0">
          <button type="button" className="btn-icon" onClick={() => onHistory(0)} aria-label={`History of ${ex.name}`}>
            <HistoryIcon size={22} />
          </button>
          <button type="button" className="btn-icon" onClick={() => setMenu(true)} aria-label={`More actions for ${ex.name}`}>
            <MoreIcon size={22} />
          </button>
        </div>
      </div>

      {/* Návrh progrese: jedno ťuknutí ho vloží do nezapsaných sérií. */}
      {suggestion && !complete && (
        <button type="button" onClick={onApplySuggestion} className="btn-text w-full justify-start px-0 text-left text-sm">
          <span>
            <span className="font-bold text-ink">
              Try {suggestion.weight} kg × {suggestion.reps}
            </span>
            <span className="font-normal text-ink2"> · {suggestion.reason}</span>
          </span>
        </button>
      )}

      <div>
        {ex.sets.map((s, j) => {
          const eff = effectiveSet(ex.sets, j, prevSets)
          const p = prevSets[j]
          const label = labelOf(j)
          if (focusJ === j) {
            const step = weightStep(eff.weight, setting)
            return (
              <div key={j} id="set-editor" className="my-2 space-y-3 rounded-xl bg-raised p-3">
                {/* Název cviku i tady: na malém telefonu je hlavička karty
                    odrolovaná nad horní lištou. Na vlastním řádku, ať se dlouhý
                    název zalomí a neořízne. */}
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-words pt-1 text-xs font-semibold text-ink2">{ex.name}</p>
                  {/* Nahoře, daleko od „Log set": dole u hlavního tlačítka si
                      mazání říkalo o omyl, v nabídce „⋯" ho zase nikdo nenašel. */}
                  <button type="button" className="btn-text -mr-3 -mt-3 shrink-0 text-xs text-ink2" onClick={() => onDeleteSet(j)}>
                    Delete set
                  </button>
                </div>
                <div className="!mt-0 flex flex-wrap items-center justify-between gap-x-2">
                  <p className="min-w-0 whitespace-nowrap text-base font-bold text-ink">
                    Set {label} <span className="font-normal text-ink2">of {labelOf(ex.sets.length - 1).replace(/[LR]$/, '')}</span>
                    {s.done && (
                      <span className="ml-2 inline-flex items-center gap-1 text-sm font-semibold text-success">
                        <CheckIcon size={14} /> logged
                      </span>
                    )}
                  </p>
                  <button type="button" onClick={() => onHistory(j)} className="btn-text -my-2 -mr-2 ml-auto shrink-0 whitespace-nowrap text-right text-sm tabular-nums">
                    {p ? `Last time ${p.weight} × ${p.reps}` : 'No earlier set'}
                  </button>
                </div>
                <Stepper
                  unit="kg"
                  ariaLabel="Weight in kilograms"
                  value={eff.weight}
                  step={step}
                  max={999.5}
                  inputMode="decimal"
                  onChange={(v) => onChange(j, 'weight', v)}
                />
                {isBarbell && <PlateBar weight={eff.weight} height={56} />}
                <Stepper
                  unit="reps"
                  ariaLabel="Repetitions"
                  value={eff.reps}
                  step={1}
                  max={999}
                  inputMode="numeric"
                  onChange={(v) => onChange(j, 'reps', v)}
                />
                <div>
                  <p className="mb-1 text-xs text-ink2">Reps left in the tank (optional)</p>
                  <div className="flex gap-1" role="group" aria-label="Reps in reserve">
                    {RIR_OPTIONS.map((n) => {
                      const on = String(s.rir) === String(n)
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={on}
                          onClick={() => onChange(j, 'rir', on ? '' : String(n))}
                          className={`chip flex-1 px-0 tabular-nums ${on ? 'chip-on' : ''}`}
                        >
                          {n}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {/* Smazání série je v nabídce „⋯" cviku, ne tady: červené
                    tlačítko 40 px nad „Log set" si říkalo o omyl potným prstem. */}
                {s.done && (
                  <div className="-mb-2">
                    <button type="button" className="btn-text -ml-3 text-sm" onClick={() => onUncheck(j)}>
                      Mark as not done
                    </button>
                  </div>
                )}
              </div>
            )
          }
          const shown = eff.reps
            ? Number(eff.weight) > 0
              ? `${eff.weight} kg × ${eff.reps}`
              : `${eff.reps} reps` // vlastní váha: „0 kg × 6" vypadá jako chyba
            : eff.weight
              ? `${eff.weight} kg`
              : '–'
          return (
            <button
              key={j}
              type="button"
              onClick={() => onFocus(j)}
              className={`flex w-full items-center gap-3 border-t border-line text-left first:border-t-0 ${
                s.done ? 'min-h-[48px]' : 'min-h-[44px]'
              }`}
              aria-label={`Set ${label}, ${shown}${s.done ? ', logged' : ', not done yet'}. Tap to edit.`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  s.done ? 'bg-success text-bg' : 'border border-ink3 text-transparent'
                }`}
                aria-hidden="true"
              >
                <CheckIcon size={14} />
              </span>
              <span className={`whitespace-nowrap text-sm font-semibold ${s.done ? 'text-ink' : 'text-ink2'}`}>Set {label}</span>
              <span className={`ml-auto whitespace-nowrap t-num text-2xl ${s.done ? 'text-ink' : 'text-ink3'}`}>{shown}</span>
              {s.done && s.rir !== '' && s.rir != null && (
                <span className="min-w-[40px] whitespace-nowrap text-right text-xs text-ink2 tabular-nums">RIR {s.rir}</span>
              )}
            </button>
          )
        })}
      </div>

      <button type="button" onClick={onAddSet} className="btn-secondary w-full">
        <PlusIcon size={18} /> Add set
      </button>

      {rankSlot}

      {/* Poznámka ke cviku. Ta z minula visí nad polem, ať se k ní člověk
          dostane přesně tam, kde ji psal. */}
      {lastNote && (
        <p className="break-words text-sm text-ink2">
          <span className="font-semibold text-ink">Last note: </span>
          {lastNote}
        </p>
      )}
      <input
        className="input text-sm"
        placeholder="Note for next time"
        aria-label={`Note for ${ex.name}`}
        value={ex.note || ''}
        onChange={(e) => onNote(e.target.value)}
      />

      {menu && (
        <ActionSheet
          title={ex.name}
          onClose={() => setMenu(false)}
          actions={[
            { label: 'Move up', disabled: index === 0, onSelect: () => onMove(-1) },
            { label: 'Move down', disabled: index === count - 1, onSelect: () => onMove(1) },
            {
              label: ex.unilateral ? 'Log both sides together' : 'Log left and right separately',
              hint: ex.unilateral ? 'now: L / R' : '',
              onSelect: onToggleUnilateral,
            },
            ...(focusJ != null && focusJ >= 0 && ex.sets[focusJ]
              ? [{ label: `Delete set ${labelOf(focusJ)}`, danger: true, onSelect: () => onDeleteSet(focusJ) }]
              : []),
            { label: 'Remove exercise', danger: true, onSelect: onRemove },
          ]}
        />
      )}
    </section>
  )
}
