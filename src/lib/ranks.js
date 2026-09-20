// =============================================================
//  RANKY (kompetitivní systém ve stylu LiftOff / e-sport her)
//  Místo pár jmen máme TIERY (stupně) rozdělené na DIVIZE.
//  Postupuješ např. Bronze III → Bronze II → Bronze I → Silver III …
//  Rank se NEukládá do DB — vždy se spočítá z total_xp.
// =============================================================

// Tiery (stupně) odspoda nahoru. Bez ikony — odznak si každý tier
// kreslí sám v components/RankBadge.jsx (kovový šestihran), takže tu
// emoji jen leželo a nikdo ho nečetl.
// Tiery (stupně) odspoda nahoru. Spodní jsou kovy/drahokamy, vrcholové
// mají bodybuildingovou tématiku. Poslední (Mr. Olympia) je "apex" —
// nejvyšší meta bez divizí.
// „Strength ladder" — dole klasické gem stupně (čitelný postup jako ve
// hrách), nahoře gym-kultovní legendy. Vrchol (Mr. Olympia) je apex bez
// divizí. Barvy graduují od kovů přes drahokam k sytým prestižním tónům.
const TIERS = [
  { name: 'Bronze',       color: '#cd7f32' },
  { name: 'Silver',       color: '#c4cdd6' },
  { name: 'Gold',         color: '#f5b50a' },
  { name: 'Diamond',      color: '#4cc2ff' },
  { name: 'Gym Bro',      color: '#34d399' }, // natty estét
  { name: 'Mass Monster', color: '#a855f7' }, // masivní objem
  { name: 'Mr. Olympia',  color: '#ff4d6d', apex: true }, // vrchol
]

// Divize uvnitř tieru (III = nejnižší, I = nejvyšší).
const DIVISIONS = ['III', 'II', 'I']

// Kolik XP stojí jedna divize v daném tieru (postupně roste = delší cesta).
const TIER_STEP = [250, 500, 900, 1500, 2500, 4000, 6500]

// Z tierů a divizí vygenerujeme plochý seznam všech ranků s hranicemi XP.
function buildRanks() {
  const list = []
  let cum = 0 // průběžný součet XP (kde rank začíná)
  let order = 1

  TIERS.forEach((tier, t) => {
    if (tier.apex) {
      list.push({
        order: order++,
        name: tier.name, // např. "Grandmaster"
        tier: tier.name,
        division: '',
        color: tier.color,
        minXp: cum,
      })
      return
    }
    DIVISIONS.forEach((div) => {
      list.push({
        order: order++,
        name: `${tier.name} ${div}`, // např. "Gold II"
        tier: tier.name,
        division: div,
        color: tier.color,
        minXp: cum,
      })
      cum += TIER_STEP[t]
    })
  })
  return list
}

export const RANKS = buildRanks()

// Jen tiery (pro přehled "stupňů" v profilu) + první rank každého tieru.
export const TIER_LIST = TIERS.map((tier) => ({
  ...tier,
  minXp: RANKS.find((r) => r.tier === tier.name).minXp,
}))

// Vrátí kompletní info o ranku pro dané celkové XP.
export function getRank(totalXp) {
  const xp = Math.max(0, Math.floor(totalXp || 0))

  // Najdi nejvyšší rank, na který už uživatel dosáhl.
  let current = RANKS[0]
  for (const rank of RANKS) {
    if (xp >= rank.minXp) current = rank
  }

  // Další rank (pokud existuje — Grandmaster je vrchol).
  const next = RANKS.find((r) => r.order === current.order + 1) || null

  // Postup do dalšího ranku v procentech (0–100).
  let progress = 100
  let xpToNext = 0
  if (next) {
    const span = next.minXp - current.minXp
    const done = xp - current.minXp
    progress = span > 0 ? Math.min(100, Math.round((done / span) * 100)) : 100
    xpToNext = Math.max(0, next.minXp - xp)
  }

  return { current, next, progress, xpToNext, totalXp: xp }
}
