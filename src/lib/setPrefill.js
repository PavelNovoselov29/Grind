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

// Cíl opakování je u série buď číslo (z návrhu progrese), nebo rozsah
// z plánu dne („8–12", „4–8"). Rozsah je jen nápověda: jako předvyplněná
// hodnota by zablokoval zápis jedním ťuknutím („8–12" není počet).
const exactTarget = (t) => (/^\s*\d+\s*$/.test(String(t ?? '')) ? String(t).trim() : '')
const rangeLow = (t) => String(t ?? '').match(/\d+/)?.[0] || ''

// Vrací { weight, reps } jako texty ('' = nevíme). Pořadí zdrojů:
//   váha:  zadaná → dnešní poslední zapsaná → minule
//   opak.: zadaná → přesný cíl → minule → dnešní poslední zapsaná
//          → spodní hranice rozsahu z plánu (cvik děláš poprvé)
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
    reps: pick(s.reps, exactTarget(s.target), p?.reps, today?.reps, rangeLow(s.target)),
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

// ---- Ruční vstup ----
// Váha: čárka i tečka, nejvýš jedna desetinná tečka („62..5" dřív prošlo
// a uložilo se jako 0 kg), strop 1500 kg jako na serveru.
export function cleanWeightInput(raw) {
  let v = String(raw ?? '').replace(/,/g, '.').replace(/[^\d.]/g, '')
  const dot = v.indexOf('.')
  if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '').slice(0, 2)
  if (Number(v) > 1500) v = '1500'
  return v
}
// Opakování: celé číslo. „8,5" je 8, ne 85.
export function cleanRepsInput(raw) {
  const v = String(raw ?? '').split(/[.,]/)[0].replace(/\D/g, '').slice(0, 3)
  return v
}

// ---- Co se při dokončení uloží ----
// Ukládají se jen ZAPSANÉ série (done). Série s čísly, kterou nikdo
// nezapsal, se dřív uložila taky — „Add set" tak přidal sérii navíc do
// objemu, XP i rekordů. Zapsaná série se naopak nesmí ztratit ani
// vynulovat, když v ní někdo při opravě smazal pole: vezme se to, co
// ukazuje obrazovka (efektivní hodnota).
// prevOf(name) → série z minulého tréninku cviku.
export function finishPayload(exercises, prevOf = () => []) {
  let unlogged = 0
  const payload = exercises
    .map((ex) => {
      const prevSets = prevOf(ex.name) || []
      const sets = []
      ex.sets.forEach((s, j) => {
        if (!s.done) {
          // Rozepsaná, ale nezapsaná série: neukládá se, jen se spočítá,
          // ať se na ni obrazovka může před dokončením zeptat.
          if (has(s.reps) && Number(s.reps) > 0) unlogged++
          return
        }
        const eff = effectiveSet(ex.sets, j, prevSets)
        const reps = Math.round(Number(String(eff.reps).replace(',', '.'))) || 0
        if (reps <= 0) return
        const weight = Number(String(eff.weight).replace(',', '.'))
        sets.push({
          reps,
          weight: Number.isFinite(weight) && weight > 0 ? weight : 0,
          rir: s.rir === '' || s.rir == null ? null : Number(s.rir),
          is_warmup: s.is_warmup,
          ...(s.side ? { side: s.side } : {}),
        })
      })
      return {
        exercise_id: ex.exercise_id,
        name: ex.name,
        note: (ex.note || '').trim() || undefined,
        sets,
      }
    })
    .filter((ex) => ex.sets.length > 0)
  return { payload, unlogged }
}

// Verze formátu rozdělaného tréninku. Ukládá se do draftu jako `v`.
export const DRAFT_VERSION = 2

// Rozdělaný trénink z vydané verze (1.0.22 a starší, bez `v`): tehdy se při
// dokončení ukládala KAŽDÁ série s opakováními, ať byla odškrtnutá, nebo ne
// — a odškrtnutá prázdná se neuložila. Nová verze ukládá jen zapsané série,
// takže by po aktualizaci vyplněné série propadly a prázdná odškrtnutá by se
// naopak uložila s čísly z minula. Proto se starý draft převede na to, co by
// stará verze uložila: zapsaná = má opakování.
export function adoptOldDraft(exercises, version) {
  if (Number(version) >= DRAFT_VERSION) return exercises
  return exercises.map((ex) => ({
    ...ex,
    sets: ex.sets.map((s) => ({ ...s, done: Number(s.reps) > 0 })),
  }))
}

// Všechny nezapsané série s vyplněnými opakováními označí za zapsané.
export function logAllFilled(exercises) {
  return exercises.map((ex) => ({
    ...ex,
    sets: ex.sets.map((s) => (!s.done && has(s.reps) && Number(s.reps) > 0 ? { ...s, done: true } : s)),
  }))
}

// Kolik sérií dostane cvik přidaný během tréninku: tolik pracovních sérií
// jako minule, jinak tři. Nikdy méně než jedna a ne víc než šest — delší
// seznam prázdných řádků by jen odsunul tlačítka pod ohyb.
export function initialSetCount(prevSets) {
  // Jednostranný cvik má minule dvojice L + R: počítá se jen jedna strana,
  // jinak by oboustranně přidaný cvik dostal dvojnásobek sérií.
  const last = (Array.isArray(prevSets) ? prevSets : []).filter((x) => x && !x.is_warmup && x.side !== 'R').length
  return Math.min(6, Math.max(1, last || 3))
}
