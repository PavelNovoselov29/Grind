// =============================================================
//  ROZBOR TRÉNINKU — "jak to dneska šlo?"
//
//  Čistý výpočet z historie: žádné AI, žádné externí služby. Všechno,
//  co tady vzniká, se dá dohledat v číslech — kolik kilo, kolik opáček,
//  kdy byl poslední osobák. Díky tomu je hodnocení pokaždé stejné a
//  nedá se s ním hádat.
//
//  Vstup:  current = právě dokončený trénink { name, exercises:[{name, sets}] }
//          history = starší tréninky (nejnovější první), STEJNÝ tvar
//  Výstup: viz buildReview() — nadpis, známka, cvik po cviku, na co si dát
//          pozor a kde se stojí na místě.
// =============================================================
import { epley1RM } from './xp'

const DAY = 86400000

// Pracovní série = bez rozcvičky a s aspoň jednou opáčkou.
function workingSets(ex) {
  return (ex?.sets || []).filter((s) => !s.is_warmup && (Number(s.reps) || 0) > 0)
}

// Nejlepší série cviku podle odhadu 1RM (Epley) — s ní se porovnává výkon.
// Samotná váha nestačí: 60 kg × 8 je víc než 65 kg × 3.
function topSet(ex) {
  let best = null
  for (const s of workingSets(ex)) {
    const e1rm = epley1RM(s.weight, s.reps)
    if (!best || e1rm > best.e1rm) {
      best = { weight: Number(s.weight) || 0, reps: Number(s.reps) || 0, e1rm }
    }
  }
  return best
}

function exVolume(ex) {
  return workingSets(ex).reduce(
    (sum, s) => sum + (Number(s.weight) || 0) * (Number(s.reps) || 0),
    0
  )
}

function sessionVolume(w) {
  return (w?.exercises || []).reduce((sum, ex) => sum + exVolume(ex), 0)
}

// Průměrné RIR (opáčka v záloze) v pracovních sériích; null když se nevyplňuje.
function avgRir(ex) {
  const vals = workingSets(ex)
    .map((s) => (s.rir === null || s.rir === undefined || s.rir === '' ? null : Number(s.rir)))
    .filter((v) => v !== null && !Number.isNaN(v))
  if (!vals.length) return null
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

const pct = (now, prev) => (prev > 0 ? ((now - prev) / prev) * 100 : 0)
const kg = (n) => (Math.round(n * 10) / 10).toString().replace(/\.0$/, '')

// Slovní popis změny proti minule — konkrétně, ne "lepší/horší".
function describe(now, prev) {
  if (!prev) return 'first time — baseline set'
  const dw = now.weight - prev.weight
  const dr = now.reps - prev.reps
  if (dw === 0 && dr === 0) return `same as last time (${kg(now.weight)} kg × ${now.reps})`
  const parts = []
  if (dw !== 0) parts.push(`${dw > 0 ? '+' : '−'}${kg(Math.abs(dw))} kg`)
  if (dr !== 0) parts.push(`${dr > 0 ? '+' : '−'}${Math.abs(dr)} rep${Math.abs(dr) > 1 ? 's' : ''}`)
  return `${parts.join(', ')} → ${kg(now.weight)} kg × ${now.reps}`
}

/**
 * Sestaví rozbor tréninku.
 * @param {object} current  právě dokončený trénink
 * @param {object[]} history  starší tréninky (nejnovější první, BEZ `current`)
 */
export function buildReview(current, history = []) {
  const past = history.filter((w) => w && w.id !== current?.id)
  const exercises = (current?.exercises || []).filter((ex) => workingSets(ex).length > 0)
  if (!exercises.length) return null

  // ---- Cvik po cviku ----
  const items = exercises.map((ex) => {
    const now = topSet(ex)
    // Poslední dřívější trénink, kde se cvik objevil.
    const prevWorkout = past.find((w) =>
      (w.exercises || []).some((e) => e.name === ex.name && workingSets(e).length > 0)
    )
    const prevEx = prevWorkout?.exercises.find((e) => e.name === ex.name)
    const prev = prevEx ? topSet(prevEx) : null

    const deltaPct = prev ? pct(now.e1rm, prev.e1rm) : 0
    let verdict = 'new'
    if (prev) {
      if (deltaPct >= 1) verdict = 'up'
      else if (deltaPct <= -1) verdict = 'down'
      else verdict = 'same'
    }

    // Stagnace: kdy naposledy padlo maximum (e1RM) u tohohle cviku?
    const occurrences = [{ w: current, ex }, ...past
      .filter((w) => (w.exercises || []).some((e) => e.name === ex.name))
      .map((w) => ({ w, ex: w.exercises.find((e) => e.name === ex.name) }))]
      .map((o) => ({ date: o.w.finished_at, best: topSet(o.ex)?.e1rm || 0 }))
      .filter((o) => o.best > 0)

    // Cvik jen s 0 kg (shyby, kliky, zapomenutá váha) nemá žádný e1RM →
    // `occurrences` je prázdné. Dřív tu `allTime.date` shodilo celý rozbor
    // a detail tréninku visel navždy na „Loading…".
    const allTime = occurrences.reduce((m, o) => (o.best > m.best ? o : m), occurrences[0]) || {}
    // Kolik odcvičení cviku uplynulo od rekordu (0 = rekord je dnešní).
    const sinceBest = Math.max(0, occurrences.findIndex((o) => o.date === allTime.date))
    const weeksSinceBest = allTime.date
      ? Math.round((Date.now() - new Date(allTime.date).getTime()) / (7 * DAY))
      : 0

    return {
      name: ex.name,
      verdict,
      now,
      prev,
      // Přírůstek rozepsaný zvlášť na kila a na opáčky. Ve `note` je to
      // jen větou; tohle si obrazovka umí obarvit a spočítat.
      // null = cvik je poprvé, není proti čemu měřit.
      dWeight: prev ? now.weight - prev.weight : null,
      dReps: prev ? now.reps - prev.reps : null,
      deltaPct,
      volume: exVolume(ex),
      prevVolume: prevEx ? exVolume(prevEx) : 0,
      rir: avgRir(ex),
      sets: workingSets(ex).length,
      note: describe(now, prev),
      lastPbDate: allTime.date,
      sessionsSincePb: sinceBest,
      weeksSincePb: weeksSinceBest,
    }
  })

  // ---- Souhrn tréninku ----
  const up = items.filter((i) => i.verdict === 'up')
  const down = items.filter((i) => i.verdict === 'down')
  const same = items.filter((i) => i.verdict === 'same')
  const fresh = items.filter((i) => i.verdict === 'new')

  // Objem proti minulému tréninku STEJNÉHO dne (Upper vs Upper), jinak proti
  // poslednímu tréninku vůbec — jinak by se porovnávaly jablka s hruškami.
  const sameName = past.find((w) => w.name === current.name) || null
  const prevSame = sameName || past[0] || null
  const volumeNow = sessionVolume(current)
  const volumePrev = prevSame ? sessionVolume(prevSame) : 0

  // Známka: průhledný vzorec, ať je vidět, z čeho vznikla.
  //   základ 70, každý zlepšený cvik +6, každý zhoršený −8, nový +2.
  const score = Math.max(
    0,
    Math.min(100, Math.round(70 + up.length * 6 - down.length * 8 + fresh.length * 2))
  )

  // ---- Na co si dát pozor ----
  const watch = []
  for (const i of items) {
    // Přidaná váha, ale výkon dolů = tělo si to ještě nevzalo.
    if (i.prev && i.now.weight > i.prev.weight && i.deltaPct <= -1) {
      watch.push({
        name: i.name,
        text: `weight went up but reps dropped more — ${kg(i.prev.weight)}×${i.prev.reps} was the stronger set. Hold this weight until the reps come back.`,
      })
    }
    // Výrazný propad výkonu.
    else if (i.verdict === 'down' && i.deltaPct <= -5) {
      watch.push({
        name: i.name,
        text: `${Math.abs(Math.round(i.deltaPct))}% below last time. One bad day is fine — twice in a row means fatigue, sleep or food.`,
      })
    }
    // Série se nedotahují do selhání, i když plán říká 0 RIR.
    if (i.rir !== null && i.rir >= 2) {
      watch.push({
        name: i.name,
        text: `${String(Math.round(i.rir * 10) / 10)} reps left in the tank on average — the plan calls for taking sets to failure.`,
      })
    }
    // Spadl objem u cviku (méně sérií / lehčí váhy).
    if (i.prevVolume > 0 && pct(i.volume, i.prevVolume) <= -20) {
      watch.push({
        name: i.name,
        text: `${Math.abs(Math.round(pct(i.volume, i.prevVolume)))}% less total load than last time (${Math.round(i.volume)} vs ${Math.round(i.prevVolume)} kg).`,
      })
    }
  }

  // ---- Plató: rekord drží aspoň 3 odcvičení ----
  const plateaus = items
    .filter((i) => i.sessionsSincePb >= 3)
    .sort((a, b) => b.sessionsSincePb - a.sessionsSincePb)
    .map((i) => ({
      name: i.name,
      sessions: i.sessionsSincePb,
      weeks: i.weeksSincePb,
    }))

  // ---- Kde dnes něco přibylo ----
  // Zvlášť kila a zvlášť opáčky: přidat 2,5 kg a přidat 2 opakování jsou
  // dvě různé věci a po tréninku chce člověk vidět obojí pojmenovaně.
  const added = {
    weight: items
      .filter((i) => i.dWeight > 0)
      .map((i) => ({ name: i.name, delta: i.dWeight, to: i.now.weight })),
    reps: items
      // Víc opakování s MENŠÍ vahou není přírůstek (100×8 → 60×10).
      .filter((i) => i.dReps > 0 && !(i.dWeight < 0))
      .map((i) => ({ name: i.name, delta: i.dReps, to: i.now.reps })),
  }

  // ---- Nadpis ----
  let headline
  if (down.length === 0 && up.length > 0) {
    headline = `${up.length} lift${up.length > 1 ? 's' : ''} up, nothing down`
  } else if (up.length > down.length) {
    headline = `${up.length} up, ${down.length} down — net progress`
  } else if (up.length === 0 && down.length === 0) {
    headline = fresh.length === items.length ? 'Baseline session — numbers to beat next time' : 'Held the line — same as last time'
  } else if (down.length > up.length) {
    headline = `${down.length} lift${down.length > 1 ? 's' : ''} down — recovery session`
  } else {
    headline = 'Mixed session'
  }

  return {
    headline,
    score,
    items,
    up: up.length,
    down: down.length,
    same: same.length,
    fresh: fresh.length,
    volumeNow,
    volumePrev,
    volumeDeltaPct: volumePrev ? pct(volumeNow, volumePrev) : 0,
    added,
    comparedWith: prevSame?.finished_at || null,
    // Je srovnání s tréninkem téhož jména? Souhrn podle toho volí větu.
    comparedSameName: !!sameName,
    watch,
    plateaus,
  }
}
