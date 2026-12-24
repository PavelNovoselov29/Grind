// =============================================================
//  RANKY CVIKŮ — každý cvik má vlastní žebříček devíti ranků.
//
//  Nahrazuje staré milníky (cíl si člověk zadával sám) i globální odznaky.
//  Rank se NEukládá — vždy se spočítá z nejtěžší pracovní série u cviku
//  (getBestLifts: bez rozcviček, jen série s opakováními), takže se nedá
//  naklikat a smazaný trénink rank sebere stejně jako rekord.
//
//  Dva druhy cviků:
//   • VOLNÉ VÁHY a stroje na kotouče (bench, dřep, jednoručky, leg press,
//     Smith…) — prahy jsou v kódu, kalibrované zvlášť pro každý cvik podle
//     běžných silových standardů. Kroky ~10–20 kg u velkých cviků (kotouč
//     na každou stranu), menší u izolací a jednoruček (váha na ruku).
//   • STROJE SE ZÁVAŽÍM (stack: kladky, pec deck, leg extension…) — každý
//     stroj je jinak těžký, takže prahy jdou z plného zásobníku, který zadá
//     uživatel: 20 / 40 / 60 / 70 / 80 % → plný zásobník → +5 / +10 / +20 kg
//     navrch (Gym Pin, kotouč na závaží). U malých zásobníků (≤ 60 kg) je
//     přídavek poloviční, ať horní ranky nejsou mimo realitu.
//
//  Slovo „level" se tu schválně nepoužívá — jsou to RANKY.
// =============================================================

// Devět ranků odspodu. Barvy jsou kresba odznaku, ne téma appky.
export const RANKS = [
  { key: 'bronze', name: 'Bronze', color: '#cd7f32', deep: '#7a4a1e' },
  { key: 'silver', name: 'Silver', color: '#c9d2dc', deep: '#6b7683' },
  { key: 'gold', name: 'Gold', color: '#f5b50a', deep: '#8a5d00' },
  { key: 'platinum', name: 'Platinum', color: '#2dd4bf', deep: '#0f6b61' },
  { key: 'diamond', name: 'Diamond', color: '#60a5fa', deep: '#1e4f9a' },
  { key: 'gymbro', name: 'Gymbro', color: '#a3e635', deep: '#4d7c0f' },
  { key: 'mass-monster', name: 'Mass Monster', color: '#a855f7', deep: '#5b21b6' },
  { key: 'elite', name: 'Elite', color: '#f43f5e', deep: '#881337' },
  { key: 'top1', name: '1%', color: '#fde68a', deep: '#b45309', apex: true },
]

// ---------- Volné váhy: prahy pro každý rank (kg) ----------
// Pořadí = RANKS. Barbell = celková váha na tyči, jednoručky = na ruku,
// cviky s vlastní vahou = PŘIDANÁ zátěž (opasek, vesta).
const L = {
  bench: [20, 40, 60, 80, 100, 120, 140, 160, 180],
  inclineBench: [20, 40, 55, 70, 85, 100, 120, 135, 150],
  closeGrip: [20, 40, 50, 70, 90, 110, 125, 140, 160],
  squat: [20, 40, 60, 80, 100, 130, 160, 190, 220],
  frontSquat: [20, 40, 60, 80, 100, 120, 140, 160, 180],
  deadlift: [40, 60, 80, 100, 130, 160, 190, 220, 250],
  rdl: [20, 40, 60, 90, 110, 130, 160, 180, 210],
  hipThrust: [20, 40, 60, 100, 140, 170, 200, 230, 260],
  ohp: [20, 30, 40, 50, 60, 70, 80, 90, 100],
  row: [20, 40, 60, 70, 80, 100, 120, 140, 160],
  shrug: [40, 60, 80, 100, 120, 140, 170, 200, 230],
  barbellCurl: [10, 20, 25, 30, 40, 50, 60, 70, 80],
  barbellArms: [10, 15, 20, 25, 30, 40, 45, 50, 60], // reverse curl, skullcrusher
  barbellGeneric: [20, 30, 40, 60, 80, 100, 120, 140, 160],
  // Stroje na kotouče (váha naložených kotoučů).
  legPress: [40, 80, 120, 160, 200, 240, 300, 360, 420],
  squatMachine: [20, 40, 60, 80, 100, 120, 150, 180, 220],
  smithBench: [20, 40, 60, 80, 100, 120, 140, 160, 180],
  smithIncline: [20, 30, 40, 60, 80, 100, 120, 140, 160],
  smithShoulder: [10, 20, 30, 40, 50, 60, 70, 80, 100],
  smithLunge: [10, 20, 30, 40, 50, 60, 80, 100, 120],
  plateMachine: [20, 40, 60, 80, 100, 120, 140, 160, 200],
  // Jednoručky (na ruku).
  dbPress: [8, 14, 20, 26, 32, 38, 44, 50, 60],
  dbIncline: [6, 12, 18, 24, 30, 36, 42, 48, 55],
  dbShoulder: [6, 10, 14, 18, 22, 26, 32, 38, 45],
  dbRow: [10, 16, 22, 28, 34, 40, 50, 60, 70],
  dbFly: [4, 8, 12, 16, 20, 24, 28, 32, 40],
  dbCurl: [4, 8, 10, 12, 16, 20, 24, 28, 35],
  dbRaise: [2, 4, 6, 8, 10, 12, 14, 18, 22],
  dbForearm: [4, 8, 12, 16, 20, 24, 28, 32, 40],
  dbTriceps: [6, 10, 14, 18, 22, 26, 30, 36, 45],
  dbShrug: [10, 20, 26, 32, 38, 44, 50, 60, 70],
  dbLegs: [4, 8, 12, 16, 20, 26, 32, 38, 46],
  goblet: [8, 12, 16, 20, 24, 28, 32, 40, 50],
  dbGeneric: [4, 8, 12, 16, 20, 24, 30, 36, 45],
  // Vlastní váha — přidaná zátěž.
  bwCompound: [2.5, 5, 10, 15, 20, 30, 40, 50, 60],
  bwGeneric: [2.5, 5, 7.5, 10, 15, 20, 25, 30, 40],
}

// Konkrétní cviky → žebříček. Co tu není, dostane obecný podle vybavení.
const BY_NAME = {
  'Bench Press': L.bench,
  'Incline Bench Press': L.inclineBench,
  'Close-grip Bench Press': L.closeGrip,
  Squat: L.squat,
  'Front Squat': L.frontSquat,
  Deadlift: L.deadlift,
  'Romanian Deadlift': L.rdl,
  'Stiff-leg Deadlift': L.rdl,
  'Hip Thrust': L.hipThrust,
  'Overhead Press': L.ohp,
  'Barbell Row': L.row,
  'T-Bar Row': L.row,
  Shrugs: L.shrug,
  'Barbell Curl': L.barbellCurl,
  'EZ-bar Curl': L.barbellCurl,
  'Preacher Curl': L.barbellCurl,
  'Reverse Curl': L.barbellArms,
  Skullcrusher: L.barbellArms,
  // Stroje na kotouče.
  'Leg Press': L.legPress,
  'Single-Leg Leg Press': L.squatMachine,
  'Leg Press Calf Raise': L.legPress,
  'Hack Squat': L.squatMachine,
  'Pendulum Squat': L.squatMachine,
  'V-Squat': L.squatMachine,
  'Belt Squat': L.squatMachine,
  'Smith Machine Squat': L.squat,
  'Smith Machine Bench Press': L.smithBench,
  'Incline Smith Machine Press': L.smithIncline,
  'Smith Machine Shoulder Press': L.smithShoulder,
  'Smith Machine Hip Thrust': L.hipThrust,
  'Smith Machine Lunge': L.smithLunge,
  'Plate-Loaded Chest Press': L.plateMachine,
  'Plate-Loaded Lat Pulldown': L.plateMachine,
  'Chest-Supported T-Bar Row': L.smithIncline,
  // Jednoručky.
  'Dumbbell Press': L.dbPress,
  'Incline Dumbbell Press': L.dbIncline,
  'Dumbbell Shoulder Press': L.dbShoulder,
  'Arnold Press': L.dbShoulder,
  'Dumbbell Row': L.dbRow,
  'Dumbbell Pullover': L.dbTriceps,
  'Dumbbell Fly': L.dbFly,
  'Dumbbell Curl': L.dbCurl,
  'Incline Dumbbell Curl': L.dbCurl,
  'Recline Curl': L.dbCurl,
  'Hammer Curl': L.dbCurl,
  'Concentration Curl': L.dbCurl,
  'Dumbbell Supination': L.dbCurl,
  'Lateral Raise': L.dbRaise,
  'Rear Delt Fly': L.dbRaise,
  'Dumbbell Front Raise': L.dbRaise,
  'Wrist Curl': L.dbForearm,
  'Finger Flexion': L.dbForearm,
  'Overhead Triceps Extension': L.dbTriceps,
  'Dumbbell Shrug': L.dbShrug,
  'Bulgarian Split Squat': L.dbLegs,
  'Walking Lunge': L.dbLegs,
  'Goblet Squat': L.goblet,
  // Vlastní váha.
  'Pull-up': L.bwCompound,
  'Chin-up': L.bwCompound,
  Dips: L.bwCompound,
  'Triceps Dips': L.bwCompound,
}

// Stroj, na který se nakládají kotouče (nemá zásobník) — rank jako volná váha.
const PLATE_LOADED =
  /smith|leg press|hack squat|pendulum|belt squat|v-squat|plate-loaded|t-bar|seated calf|kelso|machine shrug|hip thrust machine/i
// Asistované stroje: menší váha = silnější výkon. Žebříček by lhal.
const ASSISTED = /assisted/i
// Výdrže (plank) se měří časem, ne váhou — žebříček v kg by nedával smysl.
const UNRANKED = new Set(['Plank', 'Side Plank'])

/** Jak se cvik zatěžuje bez uživatelova nastavení: 'stack' | 'free' | 'none'. */
export function defaultKind(ex) {
  const name = ex?.name || ''
  if (ASSISTED.test(name) || UNRANKED.has(name)) return 'none'
  const eq = ex?.equipment
  if (eq === 'machine' || eq === 'cable') return PLATE_LOADED.test(name) ? 'free' : 'stack'
  return 'free'
}

// Uživatel může druh přepnout (stroj v jeho posilovně je na kotouče, nebo
// naopak). Nastavení: { kind, fullStack, step }.
export function kindOf(ex, setting) {
  if (defaultKind(ex) === 'none') return 'none'
  return setting?.kind === 'stack' || setting?.kind === 'free' ? setting.kind : defaultKind(ex)
}

/** Lze u cviku druh přepnout (stroj / kladka)? */
export const canBeStack = (ex) => defaultKind(ex) !== 'none' && (ex?.equipment === 'machine' || ex?.equipment === 'cable')

// Nejmenší plný zásobník: pod ~20 kg by se devět ranků nevešlo mezi závaží.
export const MIN_STACK = 20
export const MAX_STACK = 1000

// Výchozí krok závaží: malé zásobníky (laterály, kladky) mívají 2,5 kg.
export const defaultStep = (fullStack) => (Number(fullStack) > 0 && Number(fullStack) <= 60 ? 2.5 : 5)

const round2 = (n) => Math.round(n * 100) / 100

/**
 * Prahy pro stroj se závažím z plného zásobníku.
 * Procenta se zaokrouhlí na krok závaží (jinak by rank chtěl 37,2 kg, které
 * na stroji nejde nastavit) a drží se ostře rostoucí.
 */
export function stackThresholds(fullStack, step) {
  const fs = Number(fullStack)
  if (!(fs > 0)) return null
  const st = Number(step) > 0 ? Number(step) : defaultStep(fs)
  // Na krok se přichytává jen tam, kde má zásobník dost destiček; jinak by
  // se procenta slila do jedné hodnoty. Pak na půl kila.
  const inc = fs / st >= 6 ? st : 0.5 // nejmenší rozestup, který jde na stroji nastavit
  const snap = (w) => Math.round(w / inc) * inc
  const below = [0.2, 0.4, 0.6, 0.7, 0.8].map((p) => Math.max(inc, snap(fs * p)))
  // Ostře rostoucí a VŽDY pod plným zásobníkem (ten se nikdy neposouvá).
  for (let i = 1; i < below.length; i++) if (below[i] <= below[i - 1]) below[i] = round2(below[i - 1] + inc)
  for (let i = below.length - 1; i >= 0; i--) {
    const cap = (i === below.length - 1 ? fs : below[i + 1]) - inc
    if (below[i] > cap) below[i] = round2(cap)
  }
  // Nad zásobník (Gym Pin / kotouč navrch). Malé zásobníky půlka.
  const add = fs <= 60 ? [2.5, 5, 10] : [5, 10, 20]
  return [...below, fs, ...add.map((a) => fs + a)].map(round2)
}

// Obecný žebříček podle vybavení, když cvik nemá vlastní (vlastní cviky,
// nové cviky v databázi).
function genericFree(ex) {
  const eq = ex?.equipment
  if (eq === 'dumbbell') return L.dbGeneric
  if (eq === 'bodyweight') return L.bwGeneric
  if (eq === 'machine' || eq === 'cable') return L.plateMachine
  return L.barbellGeneric
}

/**
 * Žebříček cviku: [{ ...RANKS[i], index, weight }] nebo null, když cvik
 * ranky nemá (asistovaný) / stroj ještě nemá zadaný zásobník.
 * @returns {{ kind, ladder, needsStack, fullStack, step } }
 */
export function exerciseLadder(ex, setting) {
  const kind = kindOf(ex, setting)
  if (kind === 'none') return { kind, ladder: null, needsStack: false }
  let weights
  if (kind === 'stack') {
    weights = stackThresholds(setting?.fullStack, setting?.step)
    if (!weights) return { kind, ladder: null, needsStack: true }
  } else {
    weights = BY_NAME[ex?.name] || genericFree(ex)
  }
  return {
    kind,
    needsStack: false,
    fullStack: kind === 'stack' ? Number(setting.fullStack) : null,
    step: kind === 'stack' ? Number(setting?.step) || defaultStep(setting.fullStack) : null,
    ladder: RANKS.map((r, i) => ({ ...r, index: i, weight: weights[i] })),
  }
}

// Setina: libry se ukládají převedené na kila a zaokrouhlené.
const EPS = 0.01

// Ranky počítají váhu I opakování. Prahy odpovídají těžké sérii (1–5
// opakování); delší série se přepočte na pětku přes odhad 1RM (60 × 12 = 72).
// Nejtěžší zvednutá váha platí vždycky, takže rank změnou výpočtu neklesl.
// Strop 1.2× (≈ 12 opakování): nad tím je odhad 1RM jen hádání.
export function rankScore(lift, e1rm) {
  const w = Number(lift) || 0
  const five = Math.round(((Number(e1rm) || 0) / (1 + 5 / 30)) * 10) / 10
  return round2(Math.max(w, Math.min(five, w * 1.2)))
}

/**
 * Kde na žebříčku je nejlepší váha.
 * @returns {{ rank, next, index, pct, toNext, maxed }}
 *   rank = dosažený rank (null = zatím bez ranku), next = další (null = 1 %).
 */
export function rankProgress(ladder, best) {
  if (!ladder) return null
  const w = Number(best) || 0
  let index = -1
  for (let i = 0; i < ladder.length; i++) if (w + EPS >= ladder[i].weight) index = i
  const rank = index >= 0 ? ladder[index] : null
  const next = ladder[index + 1] || null
  const from = rank ? rank.weight : 0
  const pct = next ? Math.max(0, Math.min(100, ((w - from) / (next.weight - from || 1)) * 100)) : 100
  return {
    rank,
    next,
    index,
    pct,
    toNext: next ? round2(next.weight - w) : 0,
    maxed: !next,
  }
}

// Všechno, co obrazovka potřebuje o ranku cviku, z jednoho místa.
// lift = nejtěžší pracovní váha, e1rm = nejlepší odhad 1RM.
export function rankInfo(ex, setting, lift, e1rm = 0) {
  const l = exerciseLadder(ex, setting)
  let score = rankScore(lift, e1rm)
  if (l.fullStack) {
    // Plný zásobník a výš se musí opravdu zvednout, opakování ho nenahradí.
    const w = Number(lift) || 0
    score = w + EPS >= l.fullStack ? w : Math.max(w, Math.min(score, round2(l.fullStack * 0.99)))
  }
  if (!l.ladder) return { ...l, score, progress: null }
  return { ...l, score, progress: rankProgress(l.ladder, score) }
}
