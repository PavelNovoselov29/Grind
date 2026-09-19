// =============================================================
//  MILNÍKY SÍLY — osobní žebříček pro KAŽDÝ cvik zvlášť.
//
//  Nahrazuje staré ranky podle poměru k tělesné váze. Tam byl žebříček
//  daný appkou a pro většinu lidí nedosažitelný. Tady si cíl určuješ sám:
//     „teď dávám 150 kg, chci 240 kg, po 10 kg"
//  a z toho vznikne řada milníků, každý s vlastním jménem a barvou.
//  Poslední milník (tvůj cíl) je APEX — jediný svého druhu.
//
//  Jména jsou schválně ne-herní (žádné bronze/silver/gold). Eskalují
//  od „ještě to bolí" po „tohle už je jiná liga".
// =============================================================

// Žebříček podle VZÁCNOSTI — jak často takovou váhu v posilovně uvidíš.
// Záměrně žádná fantasy jména ani bronze/gold: jde o to, kam se řadíš.
const TITLES = [
  'WORKING',
  'SOLID',
  'STRONG',
  'TOP 5%',
  'TOP 1%',
  'RARE',
  '1 IN 1 000',
  '1 IN 10 000',
]

// Krátká věta k milníku. Mluví o cestě, ne o statistice — čísla v názvech
// jsou měřítko ambice, ne změřená data.
const MOTTOS = [
  'the weight you can actually train in',
  'no one calls this light anymore',
  'the set people stop to watch',
  'above most of the room',
  'above almost everyone you train with',
  'you stop meeting people at this number',
  'a number most gyms never see',
  'you are the reason the machine was built',
]

const APEX = { title: 'UNTOUCHED', motto: 'the number you set out for — nobody handed it to you' }

// JEDNA barva na celou appku: akcent tématu. Tier se nepozná podle odstínu,
// ale podle SÍLY — spodní milníky jsou tlumené, horní plné. Žádná duha.
function colorAt(t) {
  const a = Math.round((0.42 + 0.58 * Math.max(0, Math.min(1, t))) * 100) / 100
  return {
    color: `rgb(var(--color-accent) / ${a})`,
    soft: 'rgb(var(--color-accent) / 0.16)',
  }
}

/**
 * Postaví žebříček milníků z cíle.
 * @param {object} goal { startWeight, goalWeight, step }
 * @returns {object[]} [{ index, weight, title, motto, color, isApex }]
 */
export function buildLadder(goal) {
  const start = Number(goal?.startWeight) || 0
  const target = Number(goal?.goalWeight) || 0
  const step = Math.max(1, Number(goal?.step) || 10)
  if (target <= start) return []

  // Váhy milníků: start + step, start + 2×step … a nakonec vždy samotný cíl.
  const weights = []
  for (let w = start + step; w < target; w += step) weights.push(Math.round(w * 10) / 10)
  weights.push(Math.round(target * 10) / 10)

  const n = weights.length
  return weights.map((weight, i) => {
    const isApex = i === n - 1
    const t = n === 1 ? 1 : i / (n - 1)
    if (isApex) {
      return { index: i, weight, title: APEX.title, motto: APEX.motto, ...colorAt(1), isApex }
    }
    // Jména rozprostřeme po žebříčku MONOTÓNNĚ — vzácnost nesmí nikdy klesnout.
    // Když je milníků víc než jmen, název se prostě zopakuje přes víc vah
    // (mezi 46 a 49 kg se vzácnost fakt nezmění) — nikdy se necykluje zpátky.
    const spread = n - 1 // apex má vlastní jméno
    const pos = Math.min(
      TITLES.length - 1,
      Math.floor((i * TITLES.length) / Math.max(1, spread))
    )
    return {
      index: i,
      weight,
      title: TITLES[pos],
      motto: MOTTOS[pos],
      ...colorAt(t * 0.92), // apex barvu si necháme jen pro apex
      isApex,
    }
  })
}

/**
 * Kde na žebříčku právě jsi.
 * @param {object} goal cíl uživatele
 * @param {number} best nejtěžší zvednutá (pracovní) váha u cviku
 */
export function ladderProgress(goal, best) {
  const ladder = buildLadder(goal)
  if (!ladder.length) return null
  const start = Number(goal.startWeight) || 0
  // Výchozí váha z cíle se počítá jako už dosažená úroveň — uživatel ji
  // zadal jako „tolik dávám dneska". Bez toho by po nastavení cíle stál
  // ukazatel na nule, dokud si cvik poprvé neodcvičí v appce.
  const weight = Math.max(Number(best) || 0, start)

  const cleared = ladder.filter((m) => weight >= m.weight)
  const current = cleared.length ? cleared[cleared.length - 1] : null
  const next = ladder.find((m) => weight < m.weight) || null

  // Postup k dalšímu milníku — od předchozího milníku (nebo od startu).
  const from = current ? current.weight : start
  const to = next ? next.weight : ladder[ladder.length - 1].weight
  const span = to - from
  const pct = next ? Math.max(0, Math.min(100, ((weight - from) / (span || 1)) * 100)) : 100

  return {
    ladder,
    best: weight,
    current, // dosažený milník (null = ještě žádný)
    next, // nejbližší nedobytý (null = cíl splněn)
    toGo: next ? Math.round((next.weight - weight) * 10) / 10 : 0,
    pct,
    done: !next,
    clearedCount: cleared.length,
    total: ladder.length,
  }
}
