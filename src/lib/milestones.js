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

// Žebříček ve stylu herních ranků: RODINY rankú + DIVIZE uvnitř nich.
// Lezeš odspodu III → II → I a pak postoupíš do vyšší rodiny — stejná
// mechanika, jakou znáš z her, jen měřená v kilech.
//
// Jména jsou vlastní a popisují, co s tou vahou děláš: od „jen ji zvedáš"
// po „ničíš ji". Poslední rank (tvůj cíl) je APEX — bez divize, jeden jediný.
// Jedno slovo na rank a KAŽDÝ MÁ VLASTNÍ BARVU — rank se pozná od pohledu,
// ne až po přečtení. Stupnice jde od jiskry po korunu, barva s ní.
// Barvy jdou jako v hrách: od obyčejné oceli po rudou špičku. Odznak k tomu
// s každým rankem přibírá detail (viz RankEmblem) — spodní je holý plech,
// horní ověšený kroužky, nýty a trny.
const FAMILIES = [
  { name: 'SHOW UP', motto: 'the rep you skipped is the one that counts.', color: '#9AA4AF' },
  { name: 'NO EXCUSES', motto: 'tired is not a reason. it is a condition.', color: '#4ADE80' },
  { name: 'SHUT UP AND LIFT', motto: 'less talking between sets.', color: '#38BDF8' },
  { name: 'ADD THE PLATE', motto: 'same weight twice is standing still.', color: '#A855F7' },
  { name: "DON'T MISS", motto: 'you called this rep. now finish it.', color: '#FB923C' },
  { name: 'LEAVE NOTHING', motto: 'walk out with nothing left in the tank.', color: '#FBBF24' },
  { name: 'BREAK THE STACK', motto: 'the machine runs out before you do.', color: '#EF4444' },
]

const APEX = {
  name: 'OWN THE PIN',
  motto: 'full stack plus a plate. the number you named.',
  color: '#FF2D2D',
}

// Z hex barvy udělá průsvitnou variantu na okraje a podklady.
function softOf(hex) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, 0.24)`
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

  // Váhy ranků: ZAČÍNÁ SE TÍM, CO DÁVÁŠ DNESKA — ta váha je první rank a máš
  // ho hned, jinak by celý žebříček svítil šedě, než se poprvé přidá kilo.
  // Pak start + step, start + 2×step … a nakonec vždy samotný cíl.
  const weights = [start] // přesně tolik, kolik dáváš — bez zaokrouhlení
  // Na setiny, ne desetiny: krok 2.5 od 46.25 dává 48.75, a zaokrouhleno
  // na 48.8 se milník s přesnou vahou 48.75 nikdy nesplnil.
  for (let w = start + step; w < target; w += step) weights.push(Math.round(w * 100) / 100)
  weights.push(Math.round(target * 100) / 100)

  const n = weights.length
  const climb = n - 1 // poslední váha je apex a má vlastní titul

  return weights.map((weight, i) => {
    const isApex = i === n - 1
    if (isApex) {
      return {
        index: i,
        weight,
        title: APEX.name,
        motto: APEX.motto,
        rankIndex: FAMILIES.length,
        rankTotal: FAMILIES.length + 1,
        color: APEX.color,
        soft: softOf(APEX.color),
        isApex,
      }
    }

    // Tituly jdou MONOTÓNNĚ nahoru. Když je milníků víc než titulů, jeden
    // titul prostě drží přes dvě sousední váhy — nikdy se necykluje zpět.
    const ri = Math.min(
      FAMILIES.length - 1,
      Math.floor((i * FAMILIES.length) / Math.max(1, climb))
    )
    const fam = FAMILIES[ri]

    return {
      index: i,
      weight,
      title: fam.name,
      motto: fam.motto,
      rankIndex: ri,
      rankTotal: FAMILIES.length + 1,
      color: fam.color,
      soft: softOf(fam.color),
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

  // Malá tolerance kvůli desetinným vahám (46.25 vs 46.3 po zaokrouhlení).
  const EPS = 0.001
  const cleared = ladder.filter((m) => weight + EPS >= m.weight)
  const current = cleared.length ? cleared[cleared.length - 1] : null
  const next = ladder.find((m) => weight + EPS < m.weight) || null

  // Postup k dalšímu milníku — od předchozího milníku (nebo od startu).
  const from = current ? current.weight : start
  const to = next ? next.weight : ladder[ladder.length - 1].weight
  const span = to - from
  const pct = next ? Math.max(0, Math.min(100, ((weight - from) / (span || 1)) * 100)) : 100

  // Nejbližší POVÝŠENÍ — první meta s jiným titulem, než máš teď. Bez toho
  // by karta hlásila „další rank ИСКРА", když už ИСКРА jsi (dva sousední
  // stupně můžou sdílet titul).
  const nextRank = ladder.find((m) => weight + EPS < m.weight && m.title !== current?.title) || null

  return {
    ladder,
    best: weight,
    nextRank,
    toRank: nextRank ? Math.round((nextRank.weight - weight) * 100) / 100 : 0,
    current, // dosažený milník (null = ještě žádný)
    next, // nejbližší nedobytý (null = cíl splněn)
    toGo: next ? Math.round((next.weight - weight) * 100) / 100 : 0,
    pct,
    done: !next,
    clearedCount: cleared.length,
    total: ladder.length,
  }
}
