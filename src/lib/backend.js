// =============================================================
//  BACKEND — jediná "brána" k datům. Funguje ve dvou režimech:
//   1) ONLINE (Supabase) — když je vyplněný .env s klíči
//   2) LOKÁLNĚ (localStorage) — když klíče chybí; vše běží jen
//      v tomhle prohlížeči, bez internetu a bez zakládání účtu.
//  Díky tomu jde appka vyzkoušet hned a Supabase doplnit později
//  beze změny zbytku kódu.
// =============================================================
import { api, API_MODE, getToken, setToken, cachedGet, clearCache, rememberGet } from './api'
import { EXERCISES } from './exercises'
import { DEFAULT_ROUTINES } from './routines'
import { calcVolume, calcWorkoutXp, epley1RM } from './xp'
import { getRank } from './ranks'

// Dva režimy:
//  - API režim (vlastní PostgreSQL server) — když je v .env VITE_API_URL.
//  - Lokální režim (localStorage) — záloha, když API_URL chybí; appka jede
//    offline v prohlížeči a dá se vyzkoušet bez serveru.
export { API_MODE }
//  - Bez účtu — API appka, ale člověk se ještě nezaregistroval: jede lokálně
//    a po registraci se data přenesou (importGuestData dole).
// `let`: importy v ES modulech jsou živé, takže každé `if (LOCAL_MODE)` vidí
// aktuální stav i po přihlášení. Do konstanty si ho nikde neukládat.
const K_GUEST_ON = 'grind_guest' // '1' = běží bez účtu
const K_GUEST_IMPORT = 'grind_guest_import' // id účtu, do kterého se data stěhují
export let LOCAL_MODE = !API_MODE || guestOn()

function guestOn() {
  try {
    return localStorage.getItem(K_GUEST_ON) === '1'
  } catch {
    return false
  }
}
function setGuestMode(on) {
  if (!API_MODE) return
  if (on) localStorage.setItem(K_GUEST_ON, '1')
  else localStorage.removeItem(K_GUEST_ON)
  LOCAL_MODE = on
}

// ---------- pomocné funkce pro localStorage ----------
const K_USERS = 'gymrat_users' // seznam účtů
const K_SESSION = 'gymrat_session' // id přihlášeného uživatele
const K_PROFILES = 'gymrat_profiles' // mapa id -> profil
const K_WORKOUTS = 'gymrat_workouts' // pole odcvičených tréninků
const K_LIFTS_PREFIX = 'gymrat_lifts_' // nejlepší váhy (pro strength ranky)
const K_ROUTINES_PREFIX = 'gymrat_routines_' // vlastní rutiny uživatele
const K_SPLITS_PREFIX = 'gymrat_splits_' // vlastní splity (dny × cviky)
const K_DRAFT_PREFIX = 'gymrat_draft_' // rozdělaný (neuložený) trénink
const K_CUSTOM_EX = 'gymrat_custom_exercises' // vlastní přidané cviky (lokálně)
const K_BODYWEIGHT_PREFIX = 'gymrat_bodyweight_' // log tělesné váhy v čase
const K_MEASURE_PREFIX = 'gymrat_measurements_' // míry těla (obvody) v čase
const K_NUTRI_GOAL_PREFIX = 'gymrat_nutrition_goal_' // denní cíl kalorií + maker
const K_FOODLOG_PREFIX = 'gymrat_foodlog_' // log snědených jídel
const K_GOALS_PREFIX = 'gymrat_liftgoals_' // staré milníky (cíle) — už se nepoužívají, jen úklid při smazání účtu
const K_E1RM_PREFIX = 'gymrat_e1rm_' // nejlepší odhad 1RM na cvik (pro PR)
const K_FORMRESET_PREFIX = 'gymrat_formreset_' // kdy se u cviku resetovala technika
const K_LAYOUT_PREFIX = 'gymrat_routine_layout_' // pořadí a jednoruční cviky u vestavěných rutin
const K_SPLITPREF_PREFIX = 'gymrat_split_prefs_' // aktivní split + skrytý Upper/Lower
const K_EXSET_PREFIX = 'gymrat_exercise_settings_' // stroj se závažím: plný zásobník, krok
const K_WEIGHTGOAL_PREFIX = 'gymrat_weight_goal_' // cíl u trackeru váhy: cut / maintain / bulk

// Cviky s vlastní vahou (klik, shyby…) — k objemu se u nich přičítá tělesná váha.
const BW_EXERCISE_NAMES = new Set(
  EXERCISES.filter((e) => e.equipment === 'bodyweight').map((e) => e.name)
)
const isBodyweightExercise = (ex) => BW_EXERCISE_NAMES.has(ex.name)

// Pevné ID „hosta" — účet pro prohlížení bez registrace.
export const GUEST_ID = 'guest'

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}
function save(key, value) {
  const raw = JSON.stringify(value)
  try {
    localStorage.setItem(key, raw)
  } catch {
    // Plné úložiště (~5 MB) — nejvíc v něm zabírá cache GET odpovědí, kterou
    // jde kdykoli stáhnout znovu. Uvolnit ji a zkusit ještě jednou; až pak
    // nechat chybu projít k volajícímu.
    clearCache()
    localStorage.setItem(key, raw)
  }
}
function makeId() {
  return 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}
// Z názvu udělá "slug" (id) — stejná pravidla jako v exercises.js.
function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// Z uloženého uživatele vyrobí "session" ve stejném tvaru jako Supabase,
// aby zbytek appky nepoznal rozdíl (vždy čte session.user.id).
function sessionFromUser(user) {
  if (!user) return null
  return {
    user: {
      id: user.id,
      email: user.email,
      user_metadata: { username: user.username },
    },
  }
}

// Posluchači změn přihlášení (náhrada za onAuthStateChange).
let listeners = []
function emitChange(session) {
  listeners.forEach((cb) => cb('local', session))
}

// ---------- HOST (guest) — prohlížení bez registrace ----------
// Vytvoří (jen jednou) účet „Host" + profil a rovnou ho přihlásí.
// Při prvním založení nasype i ukázková data, ať appka nevypadá prázdně.
export function loginAsGuest() {
  setGuestMode(true)
  const guestName = API_MODE ? 'Guest' : 'Host'
  const users = load(K_USERS, [])
  let user = users.find((u) => u.id === GUEST_ID)
  const isNew = !user
  if (!user) {
    user = { id: GUEST_ID, email: 'host@local', password: null, username: guestName }
    users.push(user)
    save(K_USERS, users)
  }
  const profiles = load(K_PROFILES, {})
  if (!profiles[GUEST_ID]) {
    profiles[GUEST_ID] = {
      id: GUEST_ID,
      username: guestName,
      total_xp: 0,
      current_streak: 0,
      longest_streak: 0,
      bodyweight: null,
    }
    save(K_PROFILES, profiles)
  }
  // Ukázková data jen v prohlížečové verzi bez serveru; v telefonu by se
  // cizí tréninky pletly do vlastních a odešly by na účet.
  if (isNew && !API_MODE) seedDemoData(GUEST_ID)

  save(K_SESSION, GUEST_ID)
  const session = sessionFromUser(user)
  emitChange(session)
  return session
}

// Nasype pár ukázkových tréninků do minulosti, aby „Previous" hodnoty,
// historie a statistiky měly co zobrazovat hned po prvním spuštění.
function seedDemoData(userId) {
  const day = 86400000
  const make = (daysAgo, name, exs) => {
    const finished = new Date(Date.now() - daysAgo * day)
    const started = new Date(finished.getTime() - 55 * 60000)
    const volume = calcVolume(exs)
    const xp = calcWorkoutXp({ volume, streak: 1, prCount: 0 })
    return {
      id: makeId(),
      user_id: userId,
      name,
      started_at: started.toISOString(),
      finished_at: finished.toISOString(),
      total_volume: volume,
      xp_earned: xp.total,
      exercises: exs,
    }
  }
  // Třetí hodnota = RIR (opáčka v záloze, 0 = do selhání).
  const set = (weight, reps, rir) => ({ weight, reps, rir, is_warmup: false })
  const demo = [
    make(6, 'Push', [
      { exercise_id: 'bench-press', name: 'Bench Press', sets: [set(60, 10, 3), set(70, 8, 2), set(75, 6, 1)] },
      { exercise_id: 'overhead-press', name: 'Overhead Press', sets: [set(35, 10, 3), set(40, 8, 2)] },
      { exercise_id: 'triceps-pushdown', name: 'Triceps Pushdown', sets: [set(25, 12, 3), set(30, 10, 2)] },
    ]),
    make(4, 'Pull', [
      { exercise_id: 'deadlift', name: 'Deadlift', sets: [set(100, 5, 2), set(110, 5, 1)] },
      { exercise_id: 'lat-pulldown', name: 'Lat Pulldown', sets: [set(55, 10, 3), set(60, 9, 2)] },
      { exercise_id: 'barbell-curl', name: 'Barbell Curl', sets: [set(25, 12, 3), set(30, 9, 1)] },
    ]),
    make(2, 'Legs', [
      { exercise_id: 'squat', name: 'Squat', sets: [set(90, 8, 2), set(100, 6, 1)] },
      { exercise_id: 'leg-press', name: 'Leg Press', sets: [set(160, 12, 3), set(180, 10, 2)] },
      { exercise_id: 'calf-raise', name: 'Calf Raise', sets: [set(80, 15, 3), set(80, 15, 2)] },
    ]),
  ]

  const workouts = load(K_WORKOUTS, [])
  workouts.push(...demo)
  save(K_WORKOUTS, workouts)

  // Nejlepší váhy (pro PR detekci + strength ranky).
  const lifts = {}
  for (const w of demo)
    for (const ex of w.exercises) {
      const best = Math.max(0, ...ex.sets.map((s) => Number(s.weight) || 0))
      if (best > (lifts[ex.name] || 0)) lifts[ex.name] = best
    }
  save(K_LIFTS_PREFIX + userId, lifts)

  // XP + streak do profilu.
  const profiles = load(K_PROFILES, {})
  if (profiles[userId]) {
    profiles[userId].total_xp = demo.reduce((s, w) => s + w.xp_earned, 0)
    profiles[userId].current_streak = 2
    profiles[userId].longest_streak = 3
    save(K_PROFILES, profiles)
  }
}

// ---------- LOKÁLNÍ AUTH (localStorage) ----------
const localAuth = {
  async getSession() {
    const id = load(K_SESSION, null)
    const user = load(K_USERS, []).find((u) => u.id === id) || null
    return { data: { session: sessionFromUser(user) } }
  },
  onAuthStateChange(cb) {
    listeners.push(cb)
    return {
      data: {
        subscription: {
          unsubscribe() {
            listeners = listeners.filter((x) => x !== cb)
          },
        },
      },
    }
  },
  async register(email, password, username) {
    const users = load(K_USERS, [])
    if (users.some((u) => u.email === email)) {
      return {
        data: { session: null },
        error: { message: 'This email is already registered.' },
      }
    }
    const user = { id: makeId(), email, password, username }
    users.push(user)
    save(K_USERS, users)

    // Založ profil (stejné výchozí hodnoty jako v databázi).
    const profiles = load(K_PROFILES, {})
    profiles[user.id] = {
      id: user.id,
      username,
      total_xp: 0,
      current_streak: 0,
      longest_streak: 0,
      bodyweight: null,
    }
    save(K_PROFILES, profiles)

    // Rovnou přihlas (žádné potvrzování e-mailu v lokálním režimu).
    save(K_SESSION, user.id)
    const session = sessionFromUser(user)
    emitChange(session)
    return { data: { session }, error: null }
  },
  async login(email, password) {
    const user = load(K_USERS, []).find(
      (u) => u.email === email && u.password === password
    )
    if (!user) {
      return {
        data: { session: null },
        error: { message: 'Wrong email or password.' },
      }
    }
    save(K_SESSION, user.id)
    const session = sessionFromUser(user)
    emitChange(session)
    return { data: { session }, error: null }
  },
  async logout() {
    save(K_SESSION, null)
    emitChange(null)
    return { error: null }
  },
  // Google přihlášení potřebuje server (ověření tokenu) → lokálně není.
  async google() {
    return {
      data: { session: null },
      error: { message: 'Google sign-in needs the online server.' },
    }
  },
}

// ---------- ONLINE AUTH (vlastní API + JWT) ----------
// Společný konec registrace, přihlášení i Googlu.
function signedIn(data) {
  setToken(data.token)
  rememberGet('/auth/me', { user: data.user })
  if (LOCAL_MODE) {
    // Tréninky bez účtu patří tomu, kdo se teď přihlásil.
    if (load(K_USERS, []).some((u) => u.id === GUEST_ID)) localStorage.setItem(K_GUEST_IMPORT, data.user.id)
    setGuestMode(false)
  }
  const session = { user: data.user }
  emitChange(session)
  // Tréninky, které čekaly kvůli vypršelému přihlášení, odejdou hned.
  syncUp()
  return { data: { session }, error: null }
}
// Nejdřív data z doby bez účtu, pak fronta tréninků.
function syncUp() {
  importGuestData()
    .catch((e) => console.error('Přenos dat bez účtu se nepovedl, zkusí se znovu:', e))
    .then(() => flushOutbox())
}

const apiAuth = {
  async getSession() {
    if (!getToken()) return { data: { session: null } }
    // Známe uživatele z minula → pustíme ho do appky hned a ověříme na pozadí.
    // Dřív se při startu čekalo na server (cold start i 2 minuty) a když
    // neodpověděl, token se smazal: výpadek serveru = odhlášení, a přihlásit
    // se bez serveru nejde. Trénink se tak nedal ani začít.
    const known = cachedGet('/auth/me')
    if (known?.user) {
      api('/auth/me').then(({ error }) => {
        // Odhlásit jen když server výslovně řekl „neplatný token" (401
        // smaže token už v api()). Výpadek spojení na přihlášení nesahá.
        if (error?.status === 401) emitChange(null)
        else if (!error) syncUp()
      })
      return { data: { session: { user: known.user } } }
    }
    const { data, error } = await api('/auth/me')
    if (error || !data) return { data: { session: null } }
    syncUp()
    return { data: { session: { user: data.user } } }
  },
  onAuthStateChange(cb) {
    listeners.push(cb)
    return {
      data: {
        subscription: {
          unsubscribe() {
            listeners = listeners.filter((x) => x !== cb)
          },
        },
      },
    }
  },
  async register(email, password, username) {
    const { data, error } = await api('/auth/register', {
      method: 'POST',
      body: { email, password, username },
    })
    if (error) return { data: { session: null }, error }
    return signedIn(data)
  },
  async login(email, password) {
    const { data, error } = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    if (error) return { data: { session: null }, error }
    return signedIn(data)
  },
  // Přihlášení / registrace Googlem — `credential` je ID token, který nám
  // dá Google v prohlížeči; ověřuje ho až server (viz server/google.js).
  async google(credential) {
    const { data, error } = await api('/auth/google', {
      method: 'POST',
      body: { credential },
    })
    if (error) return { data: { session: null }, error }
    return signedIn(data)
  },
  async logout() {
    setToken(null)
    emitChange(null)
    return { error: null }
  },
}

// Podle režimu vybereme správnou sadu funkcí.
// Bez účtu v API appce: relace je lokální, ale registrace a přihlášení
// jdou na server.
export const auth = !API_MODE
  ? localAuth
  : {
      ...apiAuth,
      getSession: () => (LOCAL_MODE ? localAuth : apiAuth).getSession(),
      async logout() {
        if (!LOCAL_MODE) return apiAuth.logout()
        // Data zůstávají v telefonu, „Start without an account" je vrátí.
        setGuestMode(false)
        return localAuth.logout()
      },
    }

// Nevratné smazání účtu i všech dat. Apple ho u appek s registrací vyžaduje
// (Guideline 5.1.1(v)), ale hlavně: kdo si účet založil, musí ho umět zrušit
// přímo v appce.
//
// V API režimu stačí jeden request — na serveru je všechno navázané přes
// `on delete cascade`. V lokálním režimu musíme projít klíče v localStorage
// sami; vypsat je ručně je otrava, ale mazat všechno podle prefixu `gymrat_`
// by sebralo data i ostatním účtům v tomhle prohlížeči.
export async function deleteAccount(userId) {
  if (!LOCAL_MODE) {
    const { error } = await api('/auth/me', { method: 'DELETE' })
    if (error) return { error }
    // Kopie v telefonu: splity, rozdělaný trénink, fronta neodeslaných.
    for (const k of [K_SPLITS_PREFIX, K_DRAFT_PREFIX, K_SPLITPREF_PREFIX, K_LAYOUT_PREFIX, K_EXSET_PREFIX, K_WEIGHTGOAL_PREFIX, 'gymrat_outbox_']) {
      localStorage.removeItem(k + userId)
    }
    setToken(null)
    emitChange(null)
    return { error: null }
  }

  // Data vázaná na účet (klíč + id uživatele).
  for (const prefix of [
    K_LIFTS_PREFIX,
    K_ROUTINES_PREFIX,
    K_SPLITS_PREFIX,
    K_SPLITPREF_PREFIX,
    K_LAYOUT_PREFIX,
    K_EXSET_PREFIX,
    K_WEIGHTGOAL_PREFIX,
    K_DRAFT_PREFIX,
    K_BODYWEIGHT_PREFIX,
    K_MEASURE_PREFIX,
    K_NUTRI_GOAL_PREFIX,
    K_FOODLOG_PREFIX,
    K_GOALS_PREFIX,
    K_E1RM_PREFIX,
    K_FORMRESET_PREFIX,
  ]) {
    localStorage.removeItem(prefix + userId)
  }

  // Sdílené seznamy — vyndat jen řádky tohohle uživatele.
  save(
    K_WORKOUTS,
    load(K_WORKOUTS, []).filter((w) => w.user_id !== userId)
  )
  save(
    K_USERS,
    load(K_USERS, []).filter((u) => u.id !== userId)
  )
  const profiles = load(K_PROFILES, {})
  delete profiles[userId]
  save(K_PROFILES, profiles)
  // Vlastní cviky se v lokálním režimu neukládají k uživateli (nemají
  // created_by) — jsou to položky knihovny sdílené v tomhle prohlížeči,
  // takže se smazáním účtu nemažou. V API režimu je cascade smaže.

  localStorage.removeItem(K_SESSION)
  setGuestMode(false)
  emitChange(null)
  return { error: null }
}

// ---------- PROFIL (čte se stejně v obou režimech) ----------
export async function getProfile(userId) {
  if (LOCAL_MODE) {
    const data = load(K_PROFILES, {})[userId] || null
    return { data, error: data ? null : { message: 'Profil nenalezen.' } }
  }
  return api('/profile')
}

// Uloží změny profilu (např. tělesnou váhu). patch = { bodyweight: 75 }
export async function updateProfile(userId, patch) {
  if (LOCAL_MODE) {
    const profiles = load(K_PROFILES, {})
    if (!profiles[userId]) {
      return { data: null, error: { message: 'Profil nenalezen.' } }
    }
    profiles[userId] = { ...profiles[userId], ...patch }
    save(K_PROFILES, profiles)
    return { data: profiles[userId], error: null }
  }
  return api('/profile', { method: 'PATCH', body: patch })
}

// =============================================================
//  TRÉNINKY (workouts)
// =============================================================

// Datum jako "YYYY-MM-DD" v MÍSTNÍM čase telefonu (série dní, vážení,
// míry). Přes toISOString se den počítal v UTC — vážení v 0:30 se u nás
// zapsalo na včerejšek a přepsalo včerejší záznam.
function dateKey(d) {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d
  const t = new Date(d)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}
// Rozdíl dvou dnů (b - a) v celých dnech.
function dayDiff(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000)
}

// Knihovna cviků (lokálně z JS + vlastní, online z databáze).
export async function listExercises() {
  if (LOCAL_MODE) {
    const custom = load(K_CUSTOM_EX, [])
    return { data: [...EXERCISES, ...custom], error: null }
  }
  return api('/exercises')
}

// Přidá vlastní cvik. Lokálně do localStorage, online do DB (is_custom=true).
// ex = { name, muscle_group, equipment }
export async function addExercise(userId, ex) {
  const name = (ex.name || '').trim()
  if (!name) return { data: null, error: { message: 'Enter an exercise name.' } }
  const muscle_group = ex.muscle_group || 'chest'
  const equipment = ex.equipment || 'barbell'

  if (LOCAL_MODE) {
    const custom = load(K_CUSTOM_EX, [])
    const id = slugify(name)
    const exists =
      EXERCISES.some((e) => e.id === id) || custom.some((e) => e.id === id)
    if (exists) {
      return { data: null, error: { message: 'An exercise with this name already exists.' } }
    }
    const entry = { id, name, muscle_group, equipment, is_custom: true }
    custom.push(entry)
    save(K_CUSTOM_EX, custom)
    return { data: entry, error: null }
  }

  return api('/exercises', {
    method: 'POST',
    body: { name, muscle_group, equipment },
  })
}

// Smaže vlastní cvik (lokálně z localStorage, online z DB — řídí RLS).
export async function deleteExercise(exerciseId) {
  if (LOCAL_MODE) {
    const custom = load(K_CUSTOM_EX, []).filter((e) => e.id !== exerciseId)
    save(K_CUSTOM_EX, custom)
    return { error: null }
  }
  return api(`/exercises/${exerciseId}`, { method: 'DELETE' })
}

// Spočítá novou sérii dní z posledního tréninku a dneška.
function computeStreak(prevStreak, lastDate, today) {
  if (!lastDate) return 1
  const diff = dayDiff(lastDate, today)
  if (diff <= 0) return Math.max(prevStreak, 1) // dnes už trénoval
  // Dny volna NETRESTÁME — série drží, dokud trénuješ aspoň jednou za týden.
  // (rozumný lifter cvičí s dny odpočinku; každodenní dřina = přetrénování)
  if (diff <= 7) return prevStreak + 1
  return 1 // víc než týden pauza → série začíná znovu
}

// Uloží dokončený trénink, spočítá volume + XP + sérii + rekordy (PR)
// a přičte XP do profilu. workout = { name, started_at, exercises: [...] }
// exercises = [{ exercise_id, name, sets: [{ reps, weight, is_warmup }] }]
export async function saveWorkout(userId, workout) {
  const now = new Date().toISOString()
  const today = dateKey(now)

  if (LOCAL_MODE) {
    const profiles = load(K_PROFILES, {})
    const profile = profiles[userId] || {}
    const volume = calcVolume(workout.exercises, {
      bodyweight: profile.bodyweight,
      isBodyweightExercise,
    })
    const workouts = load(K_WORKOUTS, [])
    const mine = workouts.filter((w) => w.user_id === userId)

    // Série (streak) z data posledního tréninku.
    const lastDate = mine.length
      ? dateKey(mine.map((w) => w.finished_at).sort().slice(-1)[0])
      : null
    const streak = computeStreak(profile.current_streak || 0, lastDate, today)
    const longest = Math.max(profile.longest_streak || 0, streak)

    // Osobní rekordy (PR) podle odhadu 1RM (Epley) — férovější než holá váha:
    // 5×100 kg je silnější než jednorázový 1×102 kg a jako PR se pozná správně.
    // Zvlášť držíme i nejlepší váhu (pro editovatelné pole strength ranků).
    const lifts = load(K_LIFTS_PREFIX + userId, {}) // nejlepší váha na cvik
    const e1rms = load(K_E1RM_PREFIX + userId, {}) // nejlepší odhad 1RM na cvik
    let prCount = 0
    for (const ex of workout.exercises) {
      // Jen série s opakováními — stejně jako /lifts na serveru.
      const working = ex.sets.filter((s) => !s.is_warmup && Number(s.reps) > 0)
      const bestWeight = Math.max(0, ...working.map((s) => Number(s.weight) || 0))
      const bestE1rm = Math.max(0, ...working.map((s) => epley1RM(s.weight, s.reps)))
      if (bestWeight > (Number(lifts[ex.name]) || 0)) lifts[ex.name] = bestWeight
      const prevE1 = Number(e1rms[ex.name]) || 0
      if (bestE1rm > prevE1) {
        if (prevE1 > 0) prCount++ // překonaný rekord (ne první zápis)
        e1rms[ex.name] = Math.round(bestE1rm)
      }
    }
    save(K_LIFTS_PREFIX + userId, lifts)
    save(K_E1RM_PREFIX + userId, e1rms)

    const xp = calcWorkoutXp({ volume, streak, prCount })

    const saved = {
      id: makeId(),
      user_id: userId,
      name: workout.name || 'Workout',
      started_at: workout.started_at || now,
      finished_at: now,
      total_volume: volume,
      xp_earned: xp.total,
      exercises: workout.exercises,
    }
    workouts.push(saved)
    save(K_WORKOUTS, workouts)

    const oldXp = profile.total_xp || 0
    const newXp = oldXp + xp.total
    profiles[userId] = {
      ...profile,
      total_xp: newXp,
      current_streak: streak,
      longest_streak: longest,
    }
    save(K_PROFILES, profiles)

    return {
      data: { workout: saved, xp, prCount, ...rankChange(oldXp, newXp) },
      error: null,
    }
  }

  // ----- API režim -----
  // Server spočítá objem, sérii, PR i XP v jedné transakci a vrátí
  // staré/nové XP. Rank-up oslavu dopočítáme tady (potřebuje getRank).
  // client_id = začátek tréninku: stejný při každém opakovaném odeslání,
  // takže server pozná, že ho už má.
  const body = {
    name: workout.name,
    started_at: workout.started_at || now,
    finished_at: now,
    client_id: workout.started_at || now,
    exercises: workout.exercises,
  }
  const { data, error } = await api('/workouts', { method: 'POST', body })
  // Bez `data.workout` přišlo něco jiného než odpověď serveru — typicky
  // přihlašovací stránka Wi-Fi v posilovně (200 + HTML). Dřív to spadlo
  // na `data.workout` a Finish zůstal viset na „Saving…".
  if (error?.offline || (!error && !data?.workout)) return queueWorkout(userId, body)
  if (error) return { data: null, error }
  return {
    data: {
      workout: data.workout,
      xp: data.xp,
      prCount: data.prCount,
      ...rankChange(data.oldXp, data.newXp),
    },
    error: null,
  }
}

// ---------- Fronta tréninků k odeslání ----------
// Server nejede, trénink je ale odcvičený — nesmí se ztratit ani zablokovat
// telefon na obrazovce „Couldn't save". Uloží se do fronty a odejde sám,
// jakmile server odpoví (start appky, návrat signálu).
const K_OUTBOX_PREFIX = 'gymrat_outbox_'
export const OUTBOX_SYNCED = 'grind:outbox-synced'

function queueWorkout(userId, body) {
  const box = load(K_OUTBOX_PREFIX + userId, [])
  if (!box.some((w) => w.client_id === body.client_id)) box.push(body)
  save(K_OUTBOX_PREFIX + userId, box)

  // XP spočítá doopravdy až server (série, rekordy z celé historie). Tady
  // jen odhad z objemu a poslední známé série, ať odměna není nula.
  const profile = cachedGet('/profile') || {}
  const volume = calcVolume(body.exercises, {
    bodyweight: profile.bodyweight,
    isBodyweightExercise,
  })
  const xp = calcWorkoutXp({ volume, streak: profile.current_streak || 1, prCount: 0 })
  const oldXp = profile.total_xp || 0
  return {
    data: {
      workout: { id: null, ...body, total_volume: volume, xp_earned: xp.total },
      xp,
      prCount: 0,
      queued: true,
      ...rankChange(oldXp, oldXp + xp.total),
    },
    error: null,
  }
}

export function pendingWorkouts(userId) {
  return LOCAL_MODE ? [] : load(K_OUTBOX_PREFIX + userId, [])
}

// Odešle frontu. Volá se po startu, po úspěšném ověření přihlášení a při
// návratu signálu; souběžná volání se slijí do jednoho.
let flushing = null
export function flushOutbox() {
  if (LOCAL_MODE || flushing) return flushing
  const me = cachedGet('/auth/me')?.user
  if (!me?.id || !getToken()) return null
  flushing = (async () => {
    let sent = 0
    for (const body of load(K_OUTBOX_PREFIX + me.id, [])) {
      const { data, error } = await api('/workouts', { method: 'POST', body })
      // Vypršelé přihlášení: trénink je v pořádku, jen ho teď nejde odeslat.
      // Dřív se 401 brala jako „server ho odmítl" a fronta se vysypala —
      // odcvičené tréninky zmizely. Po novém přihlášení odejdou samy.
      if (error?.status === 401) break
      // Bez statusu = server vůbec neodpověděl → zkusí se příště.
      if (error?.offline && !error.status) break
      // Server odpověděl, ale chybou (5xx) — tenhle trénink nechat ve frontě,
      // jenže pokračovat dalším. Jeden vadný by jinak zablokoval všechny.
      if (error?.offline) continue
      // 200 bez tréninku = přihlašovací stránka Wi-Fi, ne server.
      if (!error && !data?.workout) break
      // Uloženo, nebo ho server odmítl jako vadný (4xx) — opakovat nemá smysl.
      const rest = load(K_OUTBOX_PREFIX + me.id, []).filter((w) => w.client_id !== body.client_id)
      save(K_OUTBOX_PREFIX + me.id, rest)
      if (!error) sent++
    }
    // Historie, XP a „Previous" v cache jsou po odeslání zastaralé.
    // Uživatele hned vrátíme, ať další start bez signálu pořád pustí dovnitř.
    if (sent) {
      clearCache()
      rememberGet('/auth/me', { user: me })
      // Obrazovky načítají data jen při otevření — dej jim vědět, ať si
      // přečtou nové XP a historii a zmizí hláška o čekajícím tréninku.
      window.dispatchEvent(new Event(OUTBOX_SYNCED))
    }
    return sent
  })().finally(() => {
    flushing = null
  })
  return flushing
}

if (typeof window !== 'undefined' && API_MODE) {
  window.addEventListener('online', () => {
    if (!LOCAL_MODE && getToken()) syncUp()
  })
  // Vypršelé přihlášení → zpět na login. Draft i fronta tréninků zůstávají
  // v telefonu (klíče podle id uživatele) a po přihlášení se vrátí / odešlou.
  window.addEventListener('grind:unauthorized', () => emitChange(null))
}

// Porovná rank před a po přičtení XP (kvůli rank-up oslavě).
function rankChange(oldXp, newXp) {
  const before = getRank(oldXp).current
  const after = getRank(newXp).current
  return { rankBefore: before, rankAfter: after, rankedUp: after.order > before.order }
}

// Seznam odcvičených tréninků (nejnovější první).
export async function listWorkouts(userId) {
  if (LOCAL_MODE) {
    const mine = load(K_WORKOUTS, [])
      .filter((w) => w.user_id === userId)
      .sort((a, b) => b.finished_at.localeCompare(a.finished_at))
    return { data: mine, error: null }
  }
  return api('/workouts')
}

// Detail jednoho tréninku (včetně cviků a sérií).
export async function getWorkout(userId, workoutId) {
  if (LOCAL_MODE) {
    const w = load(K_WORKOUTS, []).find(
      (x) => x.id === workoutId && x.user_id === userId
    )
    return { data: w || null, error: w ? null : { message: 'Workout not found.' } }
  }
  return api(`/workouts/${workoutId}`)
}

// Přejmenování tréninku. Odcvičená čísla zůstávají — mění se jen štítek.
export async function renameWorkout(userId, workoutId, name) {
  const clean = (name || '').trim().slice(0, 80)
  if (!clean) return { error: { message: 'Name can’t be empty.' } }

  if (LOCAL_MODE) {
    const list = load(K_WORKOUTS, [])
    const w = list.find((x) => x.id === workoutId && x.user_id === userId)
    if (!w) return { error: { message: 'Workout not found.' } }
    w.name = clean
    save(K_WORKOUTS, list)
    return { data: w, error: null }
  }
  return api(`/workouts/${workoutId}`, { method: 'PATCH', body: { name: clean } })
}

// Smazání tréninku VČETNĚ jeho XP.
//
// XP se nesmí nechat viset: rank se počítá z total_xp, takže kdyby se
// odečetlo jen ze seznamu, uživatel by měl rank za trénink, který už
// neexistuje. Do záporu nejdeme.
// Rekordy (váha a odhad 1RM) znovu z celé historie — po smazání nebo opravě.
function rebuildRecords(userId, workouts, resets = load(K_FORMRESET_PREFIX + userId, {})) {
  const lifts = {}
  const e1rms = {}
  for (const x of workouts) {
    if (x.user_id !== userId) continue
    for (const ex of x.exercises || []) {
      if (resets[ex.name] && x.finished_at < resets[ex.name]) continue
      for (const s of ex.sets || []) {
        if (s.is_warmup || !(Number(s.reps) > 0)) continue
        const wgt = Number(s.weight) || 0
        if (wgt > (lifts[ex.name] || 0)) lifts[ex.name] = wgt
        const e1 = Math.round(epley1RM(s.weight, s.reps))
        if (e1 > (e1rms[ex.name] || 0)) e1rms[ex.name] = e1
      }
    }
  }
  save(K_LIFTS_PREFIX + userId, lifts)
  save(K_E1RM_PREFIX + userId, e1rms)
}

// Server bere datum tréninku jen 60 dní zpátky; starší by přepsal na dnešek.
export const EDITABLE_DAYS = 59
export const canEditWorkout = (w) => LOCAL_MODE || Date.now() - Date.parse(w.finished_at) < EDITABLE_DAYS * 86400000

// Oprava sérií hotového tréninku. Vrací { data: { id }, error }.
// Server zatím neumí série přepsat, proto se opravená verze uloží jako nový
// trénink se stejným časem a teprve potom se smaže ta stará. V opačném pořadí
// by výpadek mezi kroky trénink ztratil.
export async function updateWorkoutSets(userId, workout, exercises) {
  if (!exercises.some((ex) => ex.sets.length)) return { data: null, error: { message: 'Keep at least one set.' } }
  if (LOCAL_MODE) {
    const workouts = load(K_WORKOUTS, [])
    const w = workouts.find((x) => x.id === workout.id && x.user_id === userId)
    if (!w) return { data: null, error: { message: 'Workout not found.' } }
    w.exercises = exercises
    w.total_volume = calcVolume(exercises, {
      bodyweight: load(K_PROFILES, {})[userId]?.bodyweight,
      isBodyweightExercise,
    })
    save(K_WORKOUTS, workouts)
    rebuildRecords(userId, workouts)
    return { data: { id: w.id }, error: null }
  }
  if (!canEditWorkout(workout)) return { data: null, error: { message: 'Workouts older than two months can’t be edited.' } }
  const { data, error } = await api('/workouts', {
    method: 'POST',
    body: {
      name: workout.name,
      started_at: workout.started_at,
      finished_at: workout.finished_at,
      client_id: `edit-${workout.id}-${Date.now()}`.slice(0, 64),
      exercises,
    },
  })
  const fresh = data?.workout?.id
  if (error || !fresh) return { data: null, error: error || { message: 'Couldn’t save the changes. Try again.' } }
  const del = await api(`/workouts/${workout.id}`, { method: 'DELETE' })
  if (del.error && del.error.status !== 404) {
    // Stará verze zůstala → vrátit zpátky, ať trénink není v historii dvakrát.
    const undo = await api(`/workouts/${fresh}`, { method: 'DELETE' })
    return {
      data: null,
      error: {
        message: undo.error
          ? 'The connection dropped halfway. This workout may show twice in History — delete the extra one.'
          : 'Couldn’t save the changes. Try again.',
      },
    }
  }
  return { data: { id: fresh }, error: null }
}

export async function deleteWorkout(userId, workoutId) {
  if (LOCAL_MODE) {
    const list = load(K_WORKOUTS, [])
    const w = list.find((x) => x.id === workoutId && x.user_id === userId)
    if (!w) return { error: { message: 'Workout not found.' } }
    const remaining = list.filter((x) => x.id !== workoutId)
    save(K_WORKOUTS, remaining)

    const profiles = load(K_PROFILES, {})
    const p = profiles[userId]
    if (p) {
      p.total_xp = Math.max(0, (p.total_xp || 0) - (w.xp_earned || 0))
      save(K_PROFILES, profiles)
    }

    // Rekordy přepočítat ze zbylé historie — stejně jako v API režimu, kde
    // se počítají z databáze. Dřív smazaný trénink s překlepem (500 kg)
    // nechal rekord i splněný milník napořád a nový PR už nepadl.
    const resets = load(K_FORMRESET_PREFIX + userId, {})
    rebuildRecords(userId, remaining, resets)
    return { data: { removedXp: w.xp_earned || 0, totalXp: p?.total_xp ?? 0 }, error: null }
  }
  return api(`/workouts/${workoutId}`, { method: 'DELETE' })
}

// =============================================================
//  PREVIOUS — minulý výkon u každého cviku (progresivní přetížení)
// =============================================================
// Vrací mapu: název cviku -> { sets: [{weight, reps, rir}], date }
// z posledního tréninku, kde se cvik objevil. Funguje v obou režimech.
export async function getLastPerformance(userId) {
  if (!LOCAL_MODE) {
    const { data } = await api('/performance/last')
    return data || {}
  }
  const mine = load(K_WORKOUTS, [])
    .filter((w) => w.user_id === userId)
    .sort((a, b) => b.finished_at.localeCompare(a.finished_at))

  const resets = load(K_FORMRESET_PREFIX + userId, {})

  const map = {}
  for (const w of mine) {
    for (const ex of w.exercises || []) {
      if (map[ex.name]) continue // bereme jen nejnovější výskyt
      // Po form resetu se starší výkony do Previous nepočítají — jinak by appka
      // pořád nabízela čísla z doby, kdy se cvik jel s horší technikou, a každá
      // čistě odcvičená série by vypadala jako propad.
      if (resets[ex.name] && w.finished_at < resets[ex.name]) continue
      const sets = (ex.sets || [])
        .filter((s) => !s.is_warmup)
        .map((s) => ({
          weight: Number(s.weight) || 0,
          reps: Number(s.reps) || 0,
          rir: s.rir ?? null,
        }))
      if (sets.length) map[ex.name] = { sets, date: w.finished_at }
    }
  }
  // Poslední neprázdná poznámka — stejně jako na serveru i přes form reset
  // a i když nejnovější trénink žádnou neměl.
  for (const w of mine) {
    for (const ex of w.exercises || []) {
      const note = (ex.note || '').trim()
      if (note && map[ex.name] && !map[ex.name].note) map[ex.name].note = note
    }
  }
  return map
}

// Nejlepší (pracovní) váha na cvik — pro ranky síly. Vrací mapu název→váha.
// Lokálně z uložených „lifts", online z historie tréninků (server dopočítá).
export async function getBestLifts(userId) {
  if (LOCAL_MODE) {
    try {
      return JSON.parse(localStorage.getItem(K_LIFTS_PREFIX + userId)) || {}
    } catch {
      return {}
    }
  }
  const { data } = await api('/lifts')
  return data || {}
}

// =============================================================
//  HISTORIE SÉRIÍ + FORM RESET
// =============================================================

// Historie jednoho cviku série po série: [{ date, sets: [{ weight, reps, rir }] }],
// nejnovější trénink první. Obrazovka si z toho vybere konkrétní sérii podle
// indexu, takže jde ukázat "co jsem v téhle druhé sérii dával naposledy".
export async function getSetHistory(userId, exerciseName, limit = 20) {
  if (!LOCAL_MODE) {
    const { data } = await api(
      `/performance/history?exercise=${encodeURIComponent(exerciseName)}&limit=${limit}`
    )
    return data || []
  }
  const out = []
  const mine = load(K_WORKOUTS, [])
    .filter((w) => w.user_id === userId)
    .sort((a, b) => b.finished_at.localeCompare(a.finished_at))
  for (const w of mine) {
    const ex = (w.exercises || []).find((e) => e.name === exerciseName)
    if (!ex) continue
    const sets = (ex.sets || [])
      .filter((x) => !x.is_warmup && ((Number(x.reps) || 0) > 0 || (Number(x.weight) || 0) > 0))
      .map((x) => ({
        weight: Number(x.weight) || 0,
        reps: Number(x.reps) || 0,
        rir: x.rir ?? null,
      }))
    if (!sets.length) continue
    out.push({ date: w.finished_at, sets })
    if (out.length >= limit) break
  }
  return out
}

// Mapa cvik -> ISO datum posledního form resetu.
export async function getFormResets(userId) {
  if (!LOCAL_MODE) {
    const { data } = await api('/form-resets')
    return data || {}
  }
  return load(K_FORMRESET_PREFIX + userId, {})
}

// Form reset u cviku: zahodí dosavadní rekordní zátěž i rekordní odhad 1RM
// a od téhle chvíle se starší tréninky neberou jako referenční.
//
// K čemu to je: když zpřesníš techniku (přestaneš kmitat, zpomalíš negativní
// fázi), dáš u stejné zátěže míň opakování. Technicky je to lepší série, ale
// appka by hlásila propad a progrese by tlačila zpátky na stará čísla.
// Reset řekne "tahle historie už neplatí, počítej odsud". Odcvičené tréninky
// se NEMAŽOU — v historii i ve statistikách zůstanou.
export async function setFormReset(userId, exerciseName) {
  const now = new Date().toISOString()
  if (!LOCAL_MODE) {
    return api('/form-resets', { method: 'POST', body: { exercise: exerciseName } })
  }
  const resets = load(K_FORMRESET_PREFIX + userId, {})
  resets[exerciseName] = now
  save(K_FORMRESET_PREFIX + userId, resets)

  const lifts = load(K_LIFTS_PREFIX + userId, {})
  delete lifts[exerciseName]
  save(K_LIFTS_PREFIX + userId, lifts)

  const e1rms = load(K_E1RM_PREFIX + userId, {})
  delete e1rms[exerciseName]
  save(K_E1RM_PREFIX + userId, e1rms)

  return { data: { exercise: exerciseName, reset_at: now }, error: null }
}

// Zruší form reset (vrátí cvik k celé historii).
export async function clearFormReset(userId, exerciseName) {
  if (!LOCAL_MODE) {
    return api(`/form-resets/${encodeURIComponent(exerciseName)}`, { method: 'DELETE' })
  }
  const resets = load(K_FORMRESET_PREFIX + userId, {})
  delete resets[exerciseName]
  save(K_FORMRESET_PREFIX + userId, resets)
  return { data: null, error: null }
}

// Nejlepší odhad 1RM na cvik — baseline pro "nový rekord" během tréninku.
// Na rozdíl od getBestLifts bere v potaz i opakování, takže přidaná opáčka
// při stejné zátěži jsou taky rekord.
export async function getBestE1rms(userId) {
  if (!LOCAL_MODE) {
    const { data } = await api('/e1rms')
    return data || {}
  }
  return load(K_E1RM_PREFIX + userId, {})
}

// =============================================================
//  RUTINY / ŠABLONY — výchozí (vestavěné) + vlastní (localStorage)
// =============================================================
// Vrací { defaults, custom }. defaults jsou vestavěné šablony,
// custom jsou uživatelovy uložené rutiny.
export async function listRoutines(userId) {
  if (LOCAL_MODE) {
    const custom = load(K_ROUTINES_PREFIX + userId, [])
    return { data: { defaults: withRoutineLayout(userId, DEFAULT_ROUTINES), custom }, error: null }
  }
  // API: vestavěné šablony + vlastní rutiny uživatele z databáze.
  const defaults = withRoutineLayout(userId, DEFAULT_ROUTINES)
  const { data, error } = await api('/routines')
  if (error) return { data: { defaults, custom: [] }, error }
  return { data: { defaults, custom: data || [] }, error: null }
}

// Vestavěné rutiny (Upper / Lower) žijí v kódu, takže je nejde uložit jako
// split. Uživatel si u nich ale upravuje složení — pořadí, jednoruční cviky,
// přidané a vyhozené cviky — a to si držíme jako „rozložení" vedle.
// Cviky, které v kódu jsou, si berou série a opáčka dál z kódu, ať se
// úprava plánu v appce propíše i lidem, kteří si rutinu upravili.
// Rozložení je jen v telefonu — vestavěná rutina na serveru neexistuje.
//
// Tvar: { items: [{ name, unilateral, exercise_id, muscle_group, sets, reps }],
//         removed: [název, …] }. Starší verze ukládala jen pole
// [{ name, unilateral }] (jen pořadí) — to čteme dál jako items bez removed.
export function getRoutineLayout(userId, routineId) {
  const all = load(K_LAYOUT_PREFIX + userId, {})
  const raw = all?.[routineId]
  if (Array.isArray(raw)) return { items: raw, removed: [] }
  if (raw && Array.isArray(raw.items)) return { items: raw.items, removed: raw.removed || [] }
  return null
}
export function saveRoutineLayout(userId, routineId, items, removedNow = []) {
  const all = load(K_LAYOUT_PREFIX + userId, {}) || {}
  const prev = getRoutineLayout(userId, routineId)
  const names = new Set(items.map((e) => e.name))
  // Vyhozené cviky se sčítají přes tréninky; cvik vrácený zpátky z nich zmizí.
  const removed = [...new Set([...(prev?.removed || []), ...removedNow])].filter((n) => !names.has(n))
  all[routineId] = {
    items: items.map((e) => ({
      name: e.name,
      unilateral: !!e.unilateral,
      ...(e.exercise_id != null ? { exercise_id: e.exercise_id } : {}),
      ...(e.muscle_group ? { muscle_group: e.muscle_group } : {}),
      ...(e.sets != null ? { sets: e.sets } : {}),
      ...(e.reps ? { reps: e.reps } : {}),
    })),
    removed,
  }
  save(K_LAYOUT_PREFIX + userId, all)
}
export function withRoutineLayout(userId, routines) {
  return routines.map((r) => {
    const layout = userId ? getRoutineLayout(userId, r.id) : null
    if (!layout) return r
    const fromCode = new Map(r.exercises.map((e) => [e.name, e]))
    const removed = new Set(layout.removed)
    const listed = new Set(layout.items.map((e) => e.name))
    const exercises = layout.items
      .map((it) => {
        const code = fromCode.get(it.name)
        if (code) return { ...code, unilateral: !!it.unilateral }
        // Cvik přidaný uživatelem — bez exercise_id (starý formát) ho nemáme jak spustit.
        if (it.exercise_id == null) return null
        const { unilateral, ...rest } = it
        return { ...rest, unilateral: !!unilateral }
      })
      .filter(Boolean)
    // Cvik, který v rozložení chybí a uživatel ho nevyhodil (přibyl v kódu
    // později), jde na konec ve svém původním pořadí.
    for (const e of r.exercises) {
      if (!listed.has(e.name) && !removed.has(e.name)) exercises.push({ ...e, unilateral: false })
    }
    return { ...r, exercises }
  })
}

// Uloží novou vlastní rutinu (nebo přepíše stávající podle id).
// routine = { name, exercises: [{ exercise_id, name, muscle_group }] }
export async function saveRoutine(userId, routine) {
  if (LOCAL_MODE) {
    const list = load(K_ROUTINES_PREFIX + userId, [])
    const id = routine.id && !routine.builtin ? routine.id : 'r_' + Date.now().toString(36)
    const entry = {
      id,
      name: routine.name || 'Moje rutina',
      emoji: routine.emoji || 'barbell',
      exercises: routine.exercises || [],
    }
    const idx = list.findIndex((r) => r.id === id)
    if (idx >= 0) list[idx] = entry
    else list.push(entry)
    save(K_ROUTINES_PREFIX + userId, list)
    return { data: entry, error: null }
  }
  // API: server sám rozhodne insert vs. update podle id.
  return api('/routines', {
    method: 'POST',
    body: {
      id: routine.id,
      builtin: routine.builtin,
      name: routine.name || 'Moje rutina',
      emoji: routine.emoji || 'barbell',
      exercises: routine.exercises || [],
    },
  })
}

export async function deleteRoutine(userId, routineId) {
  if (LOCAL_MODE) {
    const list = load(K_ROUTINES_PREFIX + userId, []).filter((r) => r.id !== routineId)
    save(K_ROUTINES_PREFIX + userId, list)
    return { error: null }
  }
  return api(`/routines/${routineId}`, { method: 'DELETE' })
}

// =============================================================
//  SPLITY — vlastní split (pojmenovaný, s barvou, ikonou a dny)
//  split = { id, name, accent, icon, days: [{ id, name, exercises }] }
// =============================================================
export async function listSplits(userId) {
  if (LOCAL_MODE) return { data: load(K_SPLITS_PREFIX + userId, []), error: null }
  // V API režimu si poslední známé splity držíme i v telefonu. Trénink jde
  // odcvičit i bez serveru (1.0.9) — bez kopie by uživatel bez spojení
  // neviděl svůj split a neměl by co spustit.
  const { data, error } = await api('/splits')
  if (error) return { data: load(K_SPLITS_PREFIX + userId, []), error }
  save(K_SPLITS_PREFIX + userId, data || [])
  return { data: data || [], error: null }
}

export async function getSplit(userId, splitId) {
  const { data, error } = await listSplits(userId)
  if (error) return { data: null, error }
  return { data: data.find((s) => String(s.id) === String(splitId)) || null, error: null }
}

export async function saveSplit(userId, split) {
  const body = {
    id: split.id,
    name: (split.name || '').trim() || 'My split',
    accent: split.accent,
    icon: split.icon,
    days: split.days || [],
  }
  if (LOCAL_MODE) {
    const list = load(K_SPLITS_PREFIX + userId, [])
    const entry = { ...body, id: body.id || 's_' + Date.now().toString(36) }
    const idx = list.findIndex((s) => s.id === entry.id)
    if (idx >= 0) list[idx] = entry
    else list.push(entry)
    save(K_SPLITS_PREFIX + userId, list)
    return { data: entry, error: null }
  }
  return api('/splits', { method: 'POST', body })
}

export async function deleteSplit(userId, splitId) {
  // Mazání vestavěného Upper/Lower = jen ho schovat (žije v kódu).
  if (splitId === BUILTIN_SPLIT_ID) {
    const prefs = getSplitPrefs(userId)
    // Byl aktivní → volba padá, jinak by ho „Bring back" tiše vrátil jako aktivní.
    setSplitPrefs(userId, { builtinHidden: true, ...(prefs.activeId === BUILTIN_SPLIT_ID ? { activeId: null } : {}) })
    return { error: null }
  }
  let res = { error: null }
  if (LOCAL_MODE) {
    save(K_SPLITS_PREFIX + userId, load(K_SPLITS_PREFIX + userId, []).filter((s) => s.id !== splitId))
  } else {
    res = await api(`/splits/${splitId}`, { method: 'DELETE' })
    // Kopie v telefonu musí zmizet hned, ne až po dalším načtení — jinak
    // by se smazaný split ještě objevil, kdyby server zrovna neodpověděl.
    if (!res.error) {
      save(K_SPLITS_PREFIX + userId, load(K_SPLITS_PREFIX + userId, []).filter((s) => String(s.id) !== String(splitId)))
    }
  }
  // Smazaný split nesmí zůstat „aktivní" — aktivní se pak dopočítá znovu.
  if (!res.error && String(getSplitPrefs(userId).activeId) === String(splitId)) {
    setSplitPrefs(userId, { activeId: null })
  }
  return { error: res.error || null }
}

// =============================================================
//  AKTIVNÍ SPLIT — který split appka nabízí na úvodu a v Dashboardu
// =============================================================
// Vestavěný Upper/Lower (jen majitel) má pevné id, ať se dá vybrat stejně
// jako vlastní split. Volba je jen v telefonu, stejně jako rozložení
// vestavěných rutin — server o vestavěném splitu neví.
export const BUILTIN_SPLIT_ID = 'builtin'

export function getSplitPrefs(userId) {
  const p = load(K_SPLITPREF_PREFIX + userId, {}) || {}
  return { activeId: p.activeId ?? null, builtinHidden: !!p.builtinHidden, convertedId: p.convertedId ?? null }
}
export function setSplitPrefs(userId, fields) {
  save(K_SPLITPREF_PREFIX + userId, { ...getSplitPrefs(userId), ...fields })
}
export function setActiveSplit(userId, splitId) {
  setSplitPrefs(userId, { activeId: splitId == null ? null : String(splitId) })
}

// Seznam splitů k výběru: vestavěný Upper/Lower (když ho majitel nesmazal)
// + vlastní. Vestavěný má stejný tvar jako vlastní split, takže s ním
// obrazovky zacházejí jednotně ({ id, name, accent, icon, days, builtin }).
export function allSplits({ owner, builtinRoutines = [], splits = [], prefs }) {
  const list = []
  if (owner && builtinRoutines.length && !prefs?.builtinHidden) {
    list.push({
      id: BUILTIN_SPLIT_ID,
      builtin: true,
      name: 'Upper / Lower',
      accent: builtinRoutines[0].accent,
      icon: 'barbell',
      days: builtinRoutines.map((r) => ({ ...r, id: r.id, builtinRoutine: true })),
    })
  }
  return [...list, ...splits]
}

// Aktivní split: uložená volba, pokud pořád existuje; jinak první v seznamu.
export function pickActiveSplit(list, prefs) {
  if (!list.length) return null
  return list.find((s) => String(s.id) === String(prefs?.activeId)) || list[0]
}

// =============================================================
//  DRAFT — rozdělaný (neuložený) trénink, ať refresh nic neztratí
// =============================================================
// Draft se čte při každém otevření tréninku. Poškozený (cvik bez pole
// sérií, starý formát) by shodil obrazovku pokaždé znovu — a tlačítko „+"
// by vedlo do zdi. Takový draft radši zahodíme.
export function loadDraft(userId) {
  const d = load(K_DRAFT_PREFIX + userId, null)
  if (!d || typeof d !== 'object') return null
  const ok =
    Array.isArray(d.exercises) &&
    d.exercises.every((ex) => ex && typeof ex.name === 'string' && Array.isArray(ex.sets)) &&
    (d.started_at == null || Number.isFinite(Date.parse(d.started_at)))
  if (!ok) {
    clearDraft(userId)
    return null
  }
  return d
}
// Volá se z efektu při každé změně série. Výjimka by tu znamenala bílou
// obrazovku uprostřed tréninku (error boundary v appce není) — chybu
// proto spolkneme; trénink na obrazovce běží dál a uloží se přes Finish.
export function saveDraft(userId, draft) {
  try {
    save(K_DRAFT_PREFIX + userId, draft)
  } catch {
    /* plné úložiště — viz save() */
  }
}
export function clearDraft(userId) {
  localStorage.removeItem(K_DRAFT_PREFIX + userId)
}

// =============================================================
//  TĚLESNÁ VÁHA — log v čase (graf + poměr síly k váze)
// =============================================================
// Záznam = { date: 'YYYY-MM-DD', weight: number }. Jeden na den
// (opětovné zadání téhož dne přepíše). Nejnovější váha se propíše
// i do profilu (bodyweight) kvůli rankům síly.

// Vrátí log seřazený chronologicky (nejstarší první).
export async function getBodyweightLog(userId) {
  if (LOCAL_MODE) {
    return { data: load(K_BODYWEIGHT_PREFIX + userId, []), error: null }
  }
  return api('/bodyweight')
}

// Přidá / přepíše záznam pro daný den a aktualizuje profil.
export async function addBodyweight(userId, weight, date) {
  const w = Number(weight)
  if (!w || w <= 0) return { data: null, error: { message: 'Enter a valid weight.' } }
  const dkey = dateKey(date || new Date())

  if (LOCAL_MODE) {
    const log = load(K_BODYWEIGHT_PREFIX + userId, [])
    const idx = log.findIndex((e) => e.date === dkey)
    const entry = { date: dkey, weight: w }
    if (idx >= 0) log[idx] = entry
    else log.push(entry)
    log.sort((a, b) => a.date.localeCompare(b.date))
    save(K_BODYWEIGHT_PREFIX + userId, log)

    // Nejnovější (podle data) váha → profil, ať sedí ranky síly.
    const latest = log[log.length - 1].weight
    const profiles = load(K_PROFILES, {})
    if (profiles[userId]) {
      profiles[userId].bodyweight = latest
      save(K_PROFILES, profiles)
    }
    return { data: entry, error: null }
  }
  // API: upsert + propsání nejnovější váhy do profilu řeší server.
  return api('/bodyweight', { method: 'POST', body: { weight: w, date: dkey } })
}

// Smaže záznam podle data. Profil srovná na nejnovější zbylý.
export async function deleteBodyweight(userId, date) {
  if (LOCAL_MODE) {
    const log = load(K_BODYWEIGHT_PREFIX + userId, []).filter((e) => e.date !== date)
    save(K_BODYWEIGHT_PREFIX + userId, log)
    const profiles = load(K_PROFILES, {})
    if (profiles[userId]) {
      profiles[userId].bodyweight = log.length ? log[log.length - 1].weight : null
      save(K_PROFILES, profiles)
    }
    return { error: null }
  }
  // API: smazání dne + srovnání profilu řeší server.
  return api(`/bodyweight/${date}`, { method: 'DELETE' })
}

// ---------- Cíl trackeru váhy (obrazovka Weight) ----------
// Volba je jen v telefonu, stejně jako aktivní split: server o ní neví
// a kvůli jedné hodnotě se nepřidává sloupec ani endpoint. Po přeinstalaci
// nebo na jiném zařízení si ji člověk vybere znovu. Historie váhy se
// změnou cíle nemění — cíl jen říká, s čím se tempo porovnává.
export const WEIGHT_GOALS = ['cut', 'maintain', 'bulk']

// Vrací 'cut' | 'maintain' | 'bulk', nebo null, dokud si člověk nevybral.
// Cokoli jiného v úložišti (poškozená hodnota) se bere jako nevybráno.
export function getWeightGoal(userId) {
  const goal = load(K_WEIGHTGOAL_PREFIX + userId, null)
  return WEIGHT_GOALS.includes(goal) ? goal : null
}
// Vrací true, když se volba opravdu uložila. Plné úložiště umí zápis
// odmítnout — obrazovka pak nesmí ukazovat cíl, který po restartu zmizí.
export function setWeightGoal(userId, goal) {
  if (!WEIGHT_GOALS.includes(goal)) return false
  try {
    save(K_WEIGHTGOAL_PREFIX + userId, goal)
    return true
  } catch {
    return false
  }
}

// =============================================================
//  MÍRY TĚLA — obvody (pas, hrudník, biceps…) v čase
// =============================================================
// Záznam = { date, ...míry } v cm. Jeden snapshot na den (nová hodnota
// dané míry přepíše/doplní ten den). Které míry existují řídí UI.

export async function getMeasurements(userId) {
  if (LOCAL_MODE) {
    return { data: load(K_MEASURE_PREFIX + userId, []), error: null }
  }
  // Server vrací už plochý tvar { date, ...míry } — stejný jako lokálně.
  return api('/measurements')
}

// Přidá / doplní míry pro daný den. fields = { date?, waist, chest, ... }.
export async function addMeasurement(userId, fields) {
  const dkey = dateKey(fields.date || new Date())
  const clean = {}
  for (const [k, v] of Object.entries(fields)) {
    if (k === 'date') continue
    const n = Number(v)
    if (n > 0) clean[k] = n
  }
  if (Object.keys(clean).length === 0) {
    return { data: null, error: { message: 'Enter at least one measurement.' } }
  }
  if (LOCAL_MODE) {
    const log = load(K_MEASURE_PREFIX + userId, [])
    const idx = log.findIndex((e) => e.date === dkey)
    // Doplní/přepíše jen zadané míry, ostatní ten den nechá být.
    const merged = { ...(idx >= 0 ? log[idx] : {}), ...clean, date: dkey }
    if (idx >= 0) log[idx] = merged
    else log.push(merged)
    log.sort((a, b) => a.date.localeCompare(b.date))
    save(K_MEASURE_PREFIX + userId, log)
    return { data: merged, error: null }
  }
  // API: doplnění/přepis měr daného dne (merge s existujícími) řeší server.
  return api('/measurements', { method: 'POST', body: { date: dkey, ...clean } })
}

export async function deleteMeasurement(userId, date) {
  if (LOCAL_MODE) {
    const log = load(K_MEASURE_PREFIX + userId, []).filter((e) => e.date !== date)
    save(K_MEASURE_PREFIX + userId, log)
    return { error: null }
  }
  return api(`/measurements/${date}`, { method: 'DELETE' })
}

// =============================================================
//  VÝŽIVA — denní cíl (kalorie + makra) a log snědených jídel
// =============================================================
// Cíl = { calories, protein, carbs, fat }. Jídlo = { id, date, name,
// grams?, kcal, protein, carbs, fat }.

export async function getNutritionGoal(userId) {
  if (LOCAL_MODE) return { data: load(K_NUTRI_GOAL_PREFIX + userId, null), error: null }
  return api('/nutrition/goal')
}

export async function setNutritionGoal(userId, goal) {
  const clean = {
    calories: Math.round(Number(goal.calories) || 0),
    protein: Math.round(Number(goal.protein) || 0),
    carbs: Math.round(Number(goal.carbs) || 0),
    fat: Math.round(Number(goal.fat) || 0),
  }
  if (LOCAL_MODE) {
    save(K_NUTRI_GOAL_PREFIX + userId, clean)
    return { data: clean, error: null }
  }
  return api('/nutrition/goal', { method: 'PUT', body: clean })
}

// Celý log jídel (napříč dny). Filtrování podle dne řeší UI.
export async function getFoodLog(userId) {
  if (LOCAL_MODE) return { data: load(K_FOODLOG_PREFIX + userId, []), error: null }
  return api('/nutrition/food')
}

// Přidá snědené jídlo. entry = { date?, name, grams?, kcal, protein, carbs, fat }.
export async function addFood(userId, entry) {
  const row = {
    id: makeId(),
    date: dateKey(entry.date || new Date()),
    name: (entry.name || 'Food').trim() || 'Food',
    grams: Number(entry.grams) > 0 ? Number(entry.grams) : null,
    kcal: Math.round(Number(entry.kcal) || 0),
    protein: Math.round((Number(entry.protein) || 0) * 10) / 10,
    carbs: Math.round((Number(entry.carbs) || 0) * 10) / 10,
    fat: Math.round((Number(entry.fat) || 0) * 10) / 10,
  }
  if (LOCAL_MODE) {
    const log = load(K_FOODLOG_PREFIX + userId, [])
    log.push(row)
    save(K_FOODLOG_PREFIX + userId, log)
    return { data: row, error: null }
  }
  // API: id generuje databáze (uuid), lokální row.id se nepoužije.
  return api('/nutrition/food', {
    method: 'POST',
    body: {
      date: row.date,
      name: row.name,
      grams: row.grams,
      kcal: row.kcal,
      protein: row.protein,
      carbs: row.carbs,
      fat: row.fat,
    },
  })
}

export async function deleteFood(userId, id) {
  if (LOCAL_MODE) {
    const log = load(K_FOODLOG_PREFIX + userId, []).filter((f) => f.id !== id)
    save(K_FOODLOG_PREFIX + userId, log)
    return { error: null }
  }
  return api(`/nutrition/food/${id}`, { method: 'DELETE' })
}

// =============================================================
//  NASTAVENÍ CVIKU — stroj se závažím (plný zásobník, krok závaží)
//  a případně přepnutý druh (stack / volná váha). Z toho se počítají
//  ranky strojů (lib/exerciseRanks.js).
//  Tvar: { [název cviku]: { kind, fullStack, step } }
// =============================================================
// V API režimu je kopie v telefonu vždy první: nastavení zásobníku se
// zadává uprostřed tréninku a nesmí čekat na server (ani na nový server,
// který tuhle cestu ještě nemá). Server je synchronizace mezi zařízeními.
function cleanExSetting(x) {
  const fullStack = Math.round(Math.min(1000, Math.max(0, Number(x?.fullStack) || 0)) * 100) / 100
  const step = Math.round(Math.min(50, Math.max(0, Number(x?.step) || 0)) * 100) / 100
  const kind = x?.kind === 'stack' || x?.kind === 'free' ? x.kind : null
  return { kind, fullStack: fullStack || null, step: step || null }
}

export async function getExerciseSettings(userId) {
  const local = load(K_EXSET_PREFIX + userId, {}) || {}
  if (LOCAL_MODE) return local
  const { data, error } = await api('/exercise-settings')
  if (error || !data || typeof data !== 'object') return local
  // Server vyhrává, ale co je jen v telefonu (uložené bez spojení), zůstane.
  const merged = { ...local, ...data }
  save(K_EXSET_PREFIX + userId, merged)
  return merged
}

export async function saveExerciseSetting(userId, exercise, setting) {
  const name = String(exercise || '').trim()
  if (!name) return { error: { message: 'missing exercise' } }
  const clean = cleanExSetting(setting)
  const all = load(K_EXSET_PREFIX + userId, {}) || {}
  all[name] = clean
  save(K_EXSET_PREFIX + userId, all)
  if (LOCAL_MODE) return { data: clean, error: null }
  // Chyba serveru nevadí — v telefonu je uloženo a příště se pošle znovu
  // s dalším uložením. Hlášku nevracíme, aby trénink nerušila.
  await api('/exercise-settings', { method: 'PUT', body: { exercise: name, ...clean } })
  return { data: clean, error: null }
}

// =============================================================
//  PŘENOS DAT BEZ ÚČTU NA ÚČET
// =============================================================
// Po registraci (nebo přihlášení) se všechno, co člověk zapsal bez účtu,
// přestěhuje na server. Každá položka zmizí z telefonu až ve chvíli, kdy ji
// server potvrdí (tréninky, až když jsou ve frontě k odeslání). Přerušený
// přenos proto při dalším startu pokračuje tam, kde skončil.
let importing = null
export function importGuestData() {
  if (!importing) importing = runGuestImport().finally(() => (importing = null))
  return importing
}

async function runGuestImport() {
  const userId = localStorage.getItem(K_GUEST_IMPORT)
  const me = cachedGet('/auth/me')?.user
  if (!userId || LOCAL_MODE || String(me?.id) !== userId) return
  const G = GUEST_ID

  // 1) Tréninky do fronty; client_id brání dvojímu uložení.
  const all = load(K_WORKOUTS, [])
  const mine = all.filter((w) => w.user_id === G).sort((a, b) => a.finished_at.localeCompare(b.finished_at))
  if (mine.length) {
    const box = load(K_OUTBOX_PREFIX + userId, [])
    for (const w of mine) {
      if (box.some((b) => b.client_id === w.id)) continue
      const tooOld = Date.now() - Date.parse(w.finished_at) > EDITABLE_DAYS * 86400000
      box.push({
        // Starší datum server nepřijme, tak ať je aspoň v názvu.
        name: tooOld ? `${w.name} (${dateKey(w.finished_at)})` : w.name,
        started_at: w.started_at,
        finished_at: w.finished_at,
        client_id: w.id,
        exercises: w.exercises,
      })
    }
    save(K_OUTBOX_PREFIX + userId, box)
    save(K_WORKOUTS, all.filter((w) => w.user_id !== G))
  }

  // 2) Co žije jen v telefonu. Vlastní data účtu se nepřepisují.
  for (const p of [K_DRAFT_PREFIX, K_LAYOUT_PREFIX, K_WEIGHTGOAL_PREFIX]) {
    const raw = localStorage.getItem(p + G)
    if (raw != null && localStorage.getItem(p + userId) == null) localStorage.setItem(p + userId, raw)
    localStorage.removeItem(p + G)
  }
  // Uvítání a průvodce už viděl.
  for (const p of ['grind_onboarded_', 'grind_tutorial_']) {
    if (localStorage.getItem(p + G)) localStorage.setItem(p + userId, '1')
  }

  // 3) Seznamy položku po položce. `send` vrací { error }.
  const drain = async (key, send) => {
    for (;;) {
      const list = load(key, [])
      if (!list.length) break
      const { data, error } = await send(list[0])
      // Výpadek nebo odhlášení → zkusí se příště. Odmítnutou (4xx) přeskočit,
      // opakování by nepomohlo a zablokovala by ostatní.
      if (error?.offline || error?.status === 401) throw new Error(error.message)
      // 200 bez dat = přihlašovací stránka Wi-Fi, server nic neuložil.
      if (!error && !data) throw new Error('no answer from the server')
      save(key, load(key, []).slice(1))
    }
  }
  await drain(K_CUSTOM_EX, (ex) => addExercise(userId, ex))
  await drain(K_SPLITS_PREFIX + G, async (split) => {
    const res = await saveSplit(userId, { ...split, id: undefined })
    // Server dal splitu nové id → aktivní split musí ukazovat na něj.
    if (res.data?.id && getSplitPrefs(G).activeId === split.id && !getSplitPrefs(userId).activeId) {
      setActiveSplit(userId, res.data.id)
    }
    return res
  })
  await drain(K_ROUTINES_PREFIX + G, (r) => saveRoutine(userId, { ...r, id: undefined }))
  if (load(K_BODYWEIGHT_PREFIX + G, []).length) {
    const { data, error } = await getBodyweightLog(userId)
    if (error) throw new Error(error.message)
    const have = new Set((data || []).map((e) => e.date))
    await drain(K_BODYWEIGHT_PREFIX + G, (e) => (have.has(e.date) ? { data: e } : addBodyweight(userId, e.weight, e.date)))
  }
  await drain(K_MEASURE_PREFIX + G, (m) => addMeasurement(userId, m))
  await drain(K_FOODLOG_PREFIX + G, (f) => addFood(userId, f))

  for (const [name, setting] of Object.entries(load(K_EXSET_PREFIX + G, {}))) {
    if (!load(K_EXSET_PREFIX + userId, {})[name]) await saveExerciseSetting(userId, name, setting)
  }
  const goal = load(K_NUTRI_GOAL_PREFIX + G, null)
  if (goal) {
    const { data, error } = await getNutritionGoal(userId)
    const res = error || data ? { error } : await setNutritionGoal(userId, goal)
    if (res.error) throw new Error(res.error.message)
  }
  const bodyweight = load(K_PROFILES, {})[G]?.bodyweight
  if (bodyweight) {
    const { data, error } = await getProfile(userId)
    const res = error || data?.bodyweight ? { error } : await updateProfile(userId, { bodyweight })
    if (res.error) throw new Error(res.error.message)
  }

  // 4) Hotovo — po účtu „bez účtu" nezůstane nic, co by se přeneslo dvakrát.
  for (const p of [K_LIFTS_PREFIX, K_E1RM_PREFIX, K_FORMRESET_PREFIX, K_SPLITPREF_PREFIX, K_EXSET_PREFIX, K_NUTRI_GOAL_PREFIX,
    K_SPLITS_PREFIX, K_ROUTINES_PREFIX, K_BODYWEIGHT_PREFIX, K_MEASURE_PREFIX, K_FOODLOG_PREFIX, K_GOALS_PREFIX]) {
    localStorage.removeItem(p + G)
  }
  const profiles = load(K_PROFILES, {})
  delete profiles[G]
  save(K_PROFILES, profiles)
  save(K_USERS, load(K_USERS, []).filter((u) => u.id !== G))
  if (load(K_SESSION, null) === G) localStorage.removeItem(K_SESSION)
  localStorage.removeItem(K_GUEST_IMPORT)
  clearCache()
  rememberGet('/auth/me', { user: me })
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OUTBOX_SYNCED))
}
