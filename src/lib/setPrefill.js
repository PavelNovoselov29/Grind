// =============================================================
//  PŘEDVYPLNĚNÍ SÉRIE — jaká čísla série „má", dokud je člověk nepřepíše.
//
//  Dřív se minulý výkon ukazoval jen jako zástupný text v prázdném poli.
//  Série šla odškrtnout i bez čísel, řádek zezelenal, ale při dokončení
//  se série bez opakování zahodila — odcvičená série tiše zmizela.
//  Teď má každá série efektivní hodnotu a tlačítko „Log set" ji do série
//  ZAPÍŠE. Samotné pole série zůstává prázdné, dokud ho někdo nevyplní
//  nebo sérii nezapíše — nezapsané budoucí série se tak neuloží jako
//  odcvičené.
//
//  Čisté funkce bez Reactu (tests/workoutLogic.test.js).
// =============================================================

const has = (v) => v !== '' && v != null && String(v).trim() !== ''

// Poslední už zapsaná série téhož cviku před sérií j (stejná strana u
// jednoručních cviků). Dnešní váha má přednost před minulým tréninkem:
// kdo dnes přidal, chce v další sérii pokračovat s novou vahou.
function lastDoneBefore(sets, j) {
  const side = sets[j]?.side
  for (let k = j - 1; k >= 0; k--) {
    const s = sets[k]
    if (s.done && (!side || s.side === side)) return s
  }
  return null
}

// Minulý výkon pro sérii j: stejná pozice, jinak poslední série minula
// (dnes je sérií víc než minule).
function prevFor(prevSets, j) {
  if (!prevSets || prevSets.length === 0) return null
  return prevSets[j] || prevSets[prevSets.length - 1]
}

// Vrací { weight, reps } jako texty ('' = nevíme). Pořadí zdrojů:
//   váha:  zadaná → dnešní poslední zapsaná → minule
//   opak.: zadaná → cíl z návrhu progrese → minule → dnešní poslední zapsaná
export function effectiveSet(sets, j, prevSets) {
  const s = sets[j]
  if (!s) return { weight: '', reps: '' }
  const today = lastDoneBefore(sets, j)
  const p = prevFor(prevSets, j)
  const pick = (...vals) => {
    for (const v of vals) if (has(v)) return String(v)
    return ''
  }
  return {
    weight: pick(s.weight, today?.weight, p?.weight),
    reps: pick(s.reps, s.target, p?.reps, today?.reps),
  }
}

// Krok tlačítek − / + u váhy. Stroj se zásobníkem má krok cihličky,
// lehké cviky (jednoručky, kladky) kilo, jinak 2.5 kg = pár 1.25 kotoučů.
export function weightStep(weight, setting) {
  if (setting?.kind === 'stack' && Number(setting.step) > 0) return Number(setting.step)
  return Number(weight) < 20 ? 1 : 2.5
}

// Posun čísla o krok, bez plovoucích chyb (62.5 + 2.5 = 65, ne 64.99999).
export function stepValue(value, delta, { min = 0, max = 999.5 } = {}) {
  const v = Number(String(value).replace(',', '.')) || 0
  const next = Math.round((v + delta) * 100) / 100
  return String(Math.min(max, Math.max(min, next)))
}

// Série je připravená k zápisu, když má aspoň jedno opakování.
// Váha 0 je v pořádku (cviky s vlastní vahou).
export function canLog(eff) {
  return Number(eff.reps) > 0
}

// Další série k zápisu po sérii (i, j): nejdřív zbytek téhož cviku, pak
// následující cviky, nakonec cokoli nedodělaného odpředu. null = hotovo.
export function nextOpenSet(exercises, i, j) {
  const open = (a, b) => exercises[a]?.sets[b] && !exercises[a].sets[b].done
  const ex = exercises[i]
  if (ex) {
    for (let k = j + 1; k < ex.sets.length; k++) if (open(i, k)) return { i, j: k }
    for (let k = 0; k < j; k++) if (open(i, k)) return { i, j: k }
  }
  for (let a = i + 1; a < exercises.length; a++)
    for (let b = 0; b < exercises[a].sets.length; b++) if (open(a, b)) return { i: a, j: b }
  for (let a = 0; a < Math.min(i, exercises.length); a++)
    for (let b = 0; b < exercises[a].sets.length; b++) if (open(a, b)) return { i: a, j: b }
  return null
}

// První nedodělaná série tréninku (start obrazovky, obnova po zavření appky).
export function firstOpenSet(exercises) {
  for (let a = 0; a < exercises.length; a++)
    for (let b = 0; b < exercises[a].sets.length; b++)
      if (!exercises[a].sets[b].done) return { i: a, j: b }
  return null
}
