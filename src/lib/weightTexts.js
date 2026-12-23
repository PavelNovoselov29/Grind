// =============================================================
//  Texty obrazovky Weight (anglicky, jako zbytek appky) a formátování
//  čísel a dnů. Bez Reactu — dá se testovat samostatně.
//
//  Zásady tónu, platí pro každou větu tady:
//   - klidně a věcně; žádný stud ani tlak za vynechané dny nebo přibrání,
//   - za rychlé hubnutí se nechválí,
//   - je to odhad z váhy, ne přesný počet kalorií.
//  Nápovědy se vybírají kódem z weightTrend.js (HINT_CODES); test hlídá,
//  že má každý kód svůj text.
// =============================================================
import {
  dayNumber,
  DAYS_PER_WEEK,
  MAX_WEIGHT_KG,
  MIN_ENTRIES_IN_WINDOW,
  MIN_SPAN_DAYS,
  MIN_WEIGHT_KG,
  SLOPE_WINDOW_DAYS,
  TOO_FAST_LOSS_PCT_PER_WEEK,
  WEIGHT_STEP_KG,
} from './weightTrend.js'

const MS_PER_DAY = 86400000
const MINUS = '\u2212' // skutečné minus, ne spojovník
const plural = (n, one, many) => (n === 1 ? one : many)

// ---------- Čísla ----------
// Váha na obrazovku: aspoň jedno desetinné místo, druhé jen když ho člověk zadal.
export function formatKg(weight) {
  if (typeof weight !== 'number' || !Number.isFinite(weight)) return String(weight ?? '')
  const two = weight.toFixed(2)
  return two.endsWith('0') ? weight.toFixed(1) : two
}

// Váha do vstupního pole: bez zbytečných nul (82, 81.5, 82.45).
export function formatKgInput(weight) {
  if (typeof weight !== 'number' || !Number.isFinite(weight)) return ''
  return String(Number(weight.toFixed(2)))
}

// Tempo: „−0.5%", „+0.3%", „0.0%" (nikdy „−0.0%").
export function formatSignedPct(pct) {
  const rounded = Math.round(pct * 10) / 10
  if (rounded === 0) return '0.0%'
  return `${rounded < 0 ? MINUS : '+'}${Math.abs(rounded).toFixed(1)}%`
}

// ---------- Dny ----------
// Klíč dne se převádí přes číslo dne a formátuje v UTC, takže výsledek
// nezávisí na pásmu telefonu. new Date('YYYY-MM-DD') + místní formát by
// západně od Greenwiche ukázal předchozí den.
function formatDay(key, options) {
  const day = dayNumber(key)
  if (day === null) return String(key ?? '')
  return new Date(day * MS_PER_DAY).toLocaleDateString('en', { timeZone: 'UTC', ...options })
}
export const formatDayShort = (key) => formatDay(key, { month: 'short', day: 'numeric' }) // Dec 22
export const formatDayWeekday = (key) => formatDay(key, { weekday: 'short', month: 'short', day: 'numeric' }) // Tue, Dec 22
export const formatDayYear = (key) => formatDay(key, { month: 'short', day: 'numeric', year: 'numeric' }) // Dec 22, 2026
export const formatDayFull = (key) => formatDay(key, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) // Tue, Dec 22, 2026
// Vybraný den v listu zápisu: „Wed, Dec 23", v jiném roce i s rokem.
// Systémové pole data by ho napsalo podle jazyka telefonu („23.12.2026"),
// i když je appka anglicky.
export function formatDayPicked(key, today) {
  if (dayNumber(key) === null) return DATE_EMPTY
  return String(key).slice(0, 4) === String(today).slice(0, 4) ? formatDayWeekday(key) : formatDayFull(key)
}
// Popisek osy u dlouhých období: „Dec ’26". Rok dvojciferně a s apostrofem,
// aby se „Dec 26" nepletlo s 26. prosincem.
export function formatMonthYear(key) {
  if (dayNumber(key) === null) return String(key ?? '')
  return `${formatDay(key, { month: 'short' })} \u2019${String(key).slice(2, 4)}`
}
// Řádek historie: Today / Yesterday / „Tue, Dec 22" / v jiném roce „Dec 22, 2025".
export function formatDayRelative(key, today) {
  const day = dayNumber(key)
  const todayDay = dayNumber(today)
  if (day === null || todayDay === null) return String(key ?? '')
  if (day === todayDay) return 'Today'
  if (day === todayDay - 1) return 'Yesterday'
  return String(key).slice(0, 4) === String(today).slice(0, 4) ? formatDayWeekday(key) : formatDayYear(key)
}

// ---------- Cíl ----------
export const GOAL_LABELS = { cut: 'Cut', maintain: 'Maintain', bulk: 'Bulk' }
export const GOAL_TITLE = 'Your goal'
export const GOAL_EMPTY = 'Pick a goal to compare your pace with it.'
export const GOAL_SAVE_FAILED = "Couldn't save your goal on this device."

// ---------- Hlavní karta ----------
export const DISCLAIMER = 'An estimate from your weight trend, not an exact calorie count.'

// Status slovem. V zóně „leaning" je status podle pravidla, ale není jistý.
export function statusTitle({ status, zone }) {
  if (status === 'maintenance') return 'Around maintenance'
  const word = status === 'deficit' ? 'deficit' : 'surplus'
  return zone === 'leaning' ? `Probably a ${word}` : word[0].toUpperCase() + word.slice(1)
}

// Rozsah kcal/den podle tvaru z kcalRange(), rozdělený na části: obrazovka
// kreslí číslo velkým písmem a slova kolem něj malým.
export const KCAL_UNIT = 'kcal/day'
export function rangeParts(range) {
  if (!range) return null
  if (range.kind === 'within') return { prefix: 'within', figure: `\u00b1${range.hi}`, unit: KCAL_UNIT }
  if (range.kind === 'upTo') return { prefix: 'up to', figure: String(range.hi), unit: KCAL_UNIT }
  if (range.kind === 'range') return { prefix: 'about', figure: `${range.lo}\u2013${range.hi}`, unit: KCAL_UNIT }
  return { prefix: 'about', figure: String(range.hi), unit: KCAL_UNIT }
}
// Totéž jednou větou (čtečka obrazovky, testy).
export function rangeText(range) {
  const parts = rangeParts(range)
  return parts ? `${parts.prefix} ${parts.figure} ${parts.unit}` : ''
}

// Tempo jako podíl váhy — stejná jednotka, ve které jsou normy cílů.
export function paceText(pacePct) {
  return `${formatSignedPct(pacePct)} of body weight a week`
}

const TOO_FAST_PCT = Math.abs(TOO_FAST_LOSS_PCT_PER_WEEK)

export const HINT_TEXTS = {
  NOISY: 'The trend leans one way, but your day-to-day swings are bigger than the change itself. Keep logging and it will settle.',
  LEANING_DEFICIT: 'The trend points to a deficit, but your daily swings are still large. Give it a few more weigh-ins before acting on it.',
  LEANING_SURPLUS: 'The trend points to a surplus, but your daily swings are still large. Give it a few more weigh-ins before acting on it.',
  TOO_FAST: `Your weight is dropping faster than ${TOO_FAST_PCT}% a week. That pace is hard to sustain \u2014 eating a little more will slow it to a steadier one.`,
  NO_GOAL: 'Pick a goal above to see whether this pace fits it.',
  CUT_ON_TRACK: "You're in a deficit, and the pace fits a cut.",
  CUT_SLOW: "You're in a deficit, but the pace is slower than a typical cut. A slightly bigger deficit would speed it up.",
  CUT_ON_TRACK_GENTLE: 'A small deficit, and at your weight that pace still fits a cut.',
  CUT_FLAT: "Your goal is a cut, but your weight is holding steady \u2014 there's no real deficit yet.",
  CUT_GAINING: "Your goal is a cut, but your weight is trending up \u2014 you're eating above maintenance.",
  MAINTAIN_ON_TRACK: 'Your weight is holding steady \u2014 right on your goal.',
  MAINTAIN_SLIGHT_DEFICIT: 'A slight deficit, still within your maintenance range.',
  MAINTAIN_SLIGHT_SURPLUS: 'A slight surplus, still within your maintenance range.',
  MAINTAIN_LOSING: 'Your goal is to maintain, but your weight is trending down. A little more food would hold it steady.',
  MAINTAIN_GAINING: 'Your goal is to maintain, but your weight is trending up. A little less food would hold it steady.',
  BULK_ON_TRACK: "You're in a surplus, and the pace fits a bulk.",
  BULK_SLOW: "You're in a surplus, but the gain is slower than a typical bulk. A bit more food would speed it up.",
  BULK_FAST: "You're gaining faster than a typical bulk. A smaller surplus would bring the pace back into range.",
  BULK_ON_TRACK_GENTLE: 'A small surplus, and at your weight that pace still fits a bulk.',
  BULK_FLAT: 'Your goal is a bulk, but your weight is holding steady \u2014 not enough food yet.',
  BULK_LOSING: "Your goal is a bulk, but your weight is trending down \u2014 you're eating below maintenance.",
}

// ---------- Stavy bez statusu ----------
export const LOADING = 'Loading your weigh-ins\u2026'
export const LOAD_ERROR_TITLE = "Couldn't load your weigh-ins"
export function loadErrorText(offline) {
  return offline ? "The server isn't responding right now. Nothing was changed \u2014 try again in a moment." : 'Something went wrong while loading. Nothing was changed \u2014 try again.'
}
export const RETRY = 'Try again'
export const STALE_COPY = "Showing your saved copy \u2014 the server hasn't responded yet."

export const EMPTY_TITLE = 'No weigh-ins yet'
export const EMPTY_TEXT = "Log your weight each morning. After about two weeks you'll see whether you're in a deficit or a surplus."

export const COLLECTING_TITLE = 'Collecting data'
export function collectingProgress({ entries, spanDays }) {
  const shownEntries = Math.min(entries, MIN_ENTRIES_IN_WINDOW)
  const shownDays = Math.min(spanDays, MIN_SPAN_DAYS)
  return `${shownEntries} of ${MIN_ENTRIES_IN_WINDOW} weigh-ins \u00b7 ${shownDays} of ${MIN_SPAN_DAYS} days`
}
export function collectingNeeded(needed) {
  return needed === 1 ? 'One more daily weigh-in until the first estimate.' : `About ${needed} more daily weigh-ins until the first estimate.`
}
export const COLLECTING_RULE = `An estimate needs at least ${MIN_ENTRIES_IN_WINDOW} weigh-ins spread over ${MIN_SPAN_DAYS} days or more, within the last ${Math.round(SLOPE_WINDOW_DAYS / DAYS_PER_WEEK)} weeks.`

export const STALE_TITLE = 'Time for a weigh-in'
export function staleText(daysSinceLast) {
  return `Your last entry was ${daysSinceLast} ${plural(daysSinceLast, 'day', 'days')} ago. Log today's weight to pick the trend back up.`
}

// ---------- Graf ----------
export const CHART_TITLE = 'Trend'
export const PERIOD_LABELS = { '1m': '1M', '3m': '3M', '1y': '1Y', all: 'All' }
export const PERIOD_NAMES = { '1m': 'Last month', '3m': 'Last 3 months', '1y': 'Last year', all: 'All time' }
export const LEGEND_DAILY = 'Daily weight'
export const LEGEND_TREND = 'Trend'
export const CHART_EMPTY = 'Your chart appears after your first weigh-in.'
export const CHART_ONE_ENTRY = 'The trend line appears after your second weigh-in.'
export const CHART_PERIOD_EMPTY = 'No weigh-ins in this period. Try a longer one.'
export const CHART_FAILED = "The chart couldn't be drawn. Your entries are listed below."
// Textové shrnutí grafu pro čtečku obrazovky (graf sám je jen obrázek).
export function chartSummary(periodId, points) {
  const name = PERIOD_NAMES[periodId] || ''
  if (!points.length) return `Weight chart, ${name.toLowerCase()}. ${CHART_PERIOD_EMPTY}`
  const first = points[0]
  const last = points[points.length - 1]
  const count = `${points.length} ${plural(points.length, 'weigh-in', 'weigh-ins')}`
  const span = points.length === 1 ? `on ${formatDayYear(first.date)}` : `from ${formatDayYear(first.date)} to ${formatDayYear(last.date)}`
  return `Weight chart, ${name.toLowerCase()}. ${count} ${span}. Latest weight ${formatKg(last.weight)} kg, trend ${last.trend.toFixed(1)} kg.`
}

// ---------- Zápis ----------
export const LOG_BUTTON = 'Log weight'
export const SHEET_ADD_TITLE = 'Log weight'
export const SHEET_EDIT_TITLE = 'Edit weight'
export const FIELD_WEIGHT = 'Weight'
export const FIELD_DATE = 'Date'
export const DATE_EMPTY = 'Pick a date'
export const STEP_DOWN = `Decrease by ${WEIGHT_STEP_KG} kg`
export const STEP_UP = `Increase by ${WEIGHT_STEP_KG} kg`
export const SAVE = 'Save weight'
export const UPDATE = 'Update weight'
export const SAVING = 'Saving\u2026'
export const CANCEL = 'Cancel'
export const DELETE = 'Delete'
export const WAKING = 'Waking up the server \u2014 this can take up to a minute.'
export function alreadyLogged(weight) {
  return `Already logged for this day: ${formatKg(weight)} kg. Saving replaces it.`
}

export const INPUT_ERRORS = {
  empty: 'Enter your weight.',
  format: 'Use numbers only, for example 82.4.',
  range: `Enter a weight between ${MIN_WEIGHT_KG} and ${MAX_WEIGHT_KG} kg.`,
  dateMissing: 'Pick a date.',
  dateFuture: "That day hasn't happened yet. Pick today or an earlier day.",
}
// Důvody z readWriteResponse / settleDelete. Hlášku serveru neukazujeme —
// je česky a míří na vývojáře, ne na člověka u váhy.
export const SAVE_ERRORS = {
  offline: "The server isn't responding, so this wasn't saved. Try again in a moment.",
  rejected: "The server didn't accept this entry. Check the weight and the date, then try again.",
  unconfirmed: "Couldn't confirm that this was saved. Check your connection and try again.",
}
export const DELETE_ERRORS = {
  offline: "The server isn't responding, so nothing was deleted. Try again in a moment.",
  rejected: "The server didn't delete this entry. Try again.",
  unconfirmed: "Couldn't confirm that this was deleted. Check your connection and try again.",
}
export function savedNotice(date, weight) {
  return `Saved ${formatKg(weight)} kg for ${formatDayYear(date)}.`
}
export function deletedNotice(date) {
  return `Deleted the weigh-in for ${formatDayYear(date)}.`
}

// ---------- Mazání ----------
export const DELETE_TITLE = 'Delete this weigh-in?'
// Smazání nejnovějšího záznamu mění i váhu v profilu, se kterou se počítá
// zátěž cviků s vlastní vahou — potvrzení to musí říct.
//   profileAfter: undefined — váha v profilu se nemění
//                 null      — žádný záznam nezbude, váha v profilu se vymaže
//                 číslo     — váha v profilu se vrátí na tuhle hodnotu
export function deleteNote(date, weight, profileAfter) {
  const what = `${formatDayYear(date)} \u00b7 ${formatKg(weight)} kg.`
  if (profileAfter === undefined) return what
  if (profileAfter === null) {
    return `${what} It's your only entry, so your profile weight will be cleared and bodyweight exercises will count without it until you log again.`
  }
  return `${what} It's your latest entry, so your profile weight goes back to ${formatKg(profileAfter)} kg \u2014 the weight used for bodyweight exercises.`
}
export const DELETE_CONFIRM = 'Delete'
export const DELETE_CANCEL = 'Keep'

// ---------- Historie ----------
export const HISTORY_TITLE = 'History'
export const HISTORY_EMPTY = 'Your weigh-ins will be listed here.'
export const SHOW_MORE = 'Show older weigh-ins'
export const INVALID_REASONS = {
  range: `Outside ${MIN_WEIGHT_KG}\u2013${MAX_WEIGHT_KG} kg \u2014 not used in the trend`,
  future: 'Dated in the future \u2014 not used in the trend',
  date: 'Unreadable date \u2014 not used in the trend',
}
export function historyRowLabel(dateText, weight) {
  return `Edit weight, ${dateText}, ${formatKg(weight)} kg`
}
export function trendLabel(trend) {
  return `trend ${trend.toFixed(1)}`
}

// ---------- Obrazovka ----------
export const SCREEN_TITLE = 'Weight'
export const BACK = 'Back'
export const CHART_PERIOD_GROUP = 'Chart period'
export const COLLECTING_PROGRESS_LABEL = 'Progress to the first estimate'
export const DELETING = 'Deleting\u2026'
export const UNKNOWN_DATE = 'Unknown date'
