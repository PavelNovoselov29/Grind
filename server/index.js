// =============================================================
//  Grind API server — Express + PostgreSQL (náhrada za Supabase).
//  Endpointy zrcadlí funkce z frontendu (src/lib/backend.js) a vracejí
//  data ve stejném tvaru jako lokální režim, aby appka nepoznala rozdíl.
// =============================================================
import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import { q, one, tx, pool } from './db.js'
import {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  sessionUser,
} from './auth.js'
import { calcVolume, calcWorkoutXp, epley1RM, computeStreak } from './xp.js'
import { verifyGoogleToken, googleEnabled, GOOGLE_CLIENT_ID } from './google.js'

const app = express()
// Povolíme všechny originy — API běží jen lokálně (localhost) a chráníme ho
// JWT tokenem, ne cookies. Desktopová appka běží z file:// (origin "null"),
// takže omezení na jeden origin by ji zablokovalo.
app.use(cors())
app.use(express.json({ limit: '1mb' }))

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const asUuid = (v) => (typeof v === 'string' && UUID_RE.test(v) ? v : null)
// Den jako YYYY-MM-DD. Den poslaný z telefonu bereme, jak je — převod přes
// toISOString by ho posunul do UTC (vážení v 0:30 by se zapsalo na
// včerejšek). Nesmyslné datum dřív shodilo požadavek na RangeError → 500;
// teď se z něj stane dnešek.
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const dateKey = (d) => {
  if (typeof d === 'string' && DAY_RE.test(d)) return d
  const t = new Date(d)
  return (Number.isFinite(t.getTime()) ? t : new Date()).toISOString().slice(0, 10)
}

// Obalí async handler, aby chyby spadly do error middleware.
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

// -------------------------------------------------------------
//  Zdraví
// -------------------------------------------------------------
// /health schválně NEsahá na databázi. Pingá ho keep-alive každých 10 minut
// a dřívější `select 1` tím držel Neon compute vzhůru nonstop — free tier má
// měsíční limit hodin, a když dojde, databáze přestane odpovídat úplně.
// Stav DB ukazuje /health/db.
app.get('/health', (_req, res) => {
  res.json({ ok: true, db: schemaReady ? 'ready' : 'starting' })
})

app.get('/health/db', h(async (_req, res) => {
  await q('select 1')
  res.json({ ok: true })
}))

// =============================================================
//  AUTH
// =============================================================
// Co server umí — frontend se zeptá při startu přihlašovací obrazovky.
// Client ID je veřejná hodnota (jde stejně vidět v prohlížeči), takže ho
// můžeme poslat. Výhoda: nastavuje se JEN na serveru, frontend se nemusí
// kvůli němu znovu buildit.
app.get('/auth/config', (_req, res) => {
  res.json({ googleClientId: GOOGLE_CLIENT_ID || null })
})

app.post('/auth/register', h(async (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase()
  const password = req.body.password || ''
  const username = (req.body.username || '').trim() || email.split('@')[0]
  if (!email || !password) return res.status(400).json({ error: 'Zadej e-mail a heslo.' })

  const exists = await one('select 1 from users where email=$1', [email])
  if (exists) return res.status(409).json({ error: 'Tento e-mail už je registrovaný.' })
  const nameTaken = await one('select 1 from profiles where lower(username)=lower($1)', [username])
  if (nameTaken) return res.status(409).json({ error: 'Tuto přezdívku už někdo má, zvol jinou.' })

  const user = await tx(async (c) => {
    const hash = await hashPassword(password)
    const u = (await c.query(
      'insert into users (email, password_hash, username) values ($1,$2,$3) returning id, email, username',
      [email, hash, username]
    )).rows[0]
    await c.query('insert into profiles (id, username) values ($1,$2)', [u.id, username])
    return u
  })
  res.json({ token: signToken(user), user: sessionUser(user) })
}))

app.post('/auth/login', h(async (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase()
  const password = req.body.password || ''
  const user = await one(
    'select id, email, username, password_hash from users where email=$1',
    [email]
  )
  // Účet založený přes Google žádné heslo nemá → poradíme, kudy dovnitř.
  if (user && !user.password_hash) {
    return res.status(401).json({ error: 'Tenhle účet používá přihlášení přes Google.' })
  }
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).json({ error: 'Špatný e-mail nebo heslo.' })
  }
  res.json({ token: signToken(user), user: sessionUser(user) })
}))

// -------------------------------------------------------------
//  Přihlášení / registrace přes Google (jedno tlačítko pro obojí).
//  Frontend pošle ID token z Google Identity Services, my ho ověříme
//  a podle e-mailu buď najdeme účet, propojíme ho, nebo založíme nový.
// -------------------------------------------------------------
app.post('/auth/google', h(async (req, res) => {
  if (!googleEnabled()) {
    return res.status(503).json({ error: 'Přihlášení přes Google není na serveru nastavené.' })
  }

  let g
  try {
    g = await verifyGoogleToken(req.body?.credential)
  } catch (err) {
    return res.status(401).json({ error: err.message || 'Google přihlášení selhalo.' })
  }

  // 1) Známe už tenhle Google účet?
  let user = await one(
    'select id, email, username from users where google_sub=$1',
    [g.sub]
  )

  // 2) Ne, ale e-mail už v DB je (registrace heslem) → účty propojíme.
  if (!user) {
    const byEmail = await one(
      'select id, email, username from users where email=$1',
      [g.email]
    )
    if (byEmail) {
      user = await one(
        `update users set google_sub=$2, avatar_url=coalesce(avatar_url,$3)
          where id=$1 returning id, email, username`,
        [byEmail.id, g.sub, g.picture]
      )
    }
  }

  // 3) Úplně nový uživatel → založíme účet i profil (bez hesla).
  if (!user) {
    const username = await freeUsername(g.name || g.email.split('@')[0])
    user = await tx(async (c) => {
      const u = (await c.query(
        `insert into users (email, password_hash, username, google_sub, avatar_url)
         values ($1, null, $2, $3, $4)
         returning id, email, username`,
        [g.email, username, g.sub, g.picture]
      )).rows[0]
      await c.query('insert into profiles (id, username) values ($1,$2)', [u.id, username])
      return u
    })
  }

  res.json({ token: signToken(user), user: sessionUser(user) })
}))

// Z Google jména udělá volnou přezdívku ("Pavel Novoselov" → "Pavel",
// případně "Pavel2"…). Přezdívka je v profiles unikátní.
async function freeUsername(raw) {
  const base =
    String(raw)
      .trim()
      .split(/\s+/)[0]
      .replace(/[^\p{L}\p{N}_.-]/gu, '')
      .slice(0, 20) || 'Lifter'
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}${i + 1}`
    const taken = await one('select 1 from profiles where lower(username)=lower($1)', [candidate])
    if (!taken) return candidate
  }
  return `${base}${Date.now().toString(36).slice(-4)}`
}

// Ověření tokenu → vrátí session usera (pro obnovení přihlášení po refreshi).
// Kontrolujeme i to, že účet v DB pořád existuje — kdyby byl smazaný, token
// je neplatný (jinak by appka visela na „Couldn't load your profile").
app.get('/auth/me', requireAuth, h(async (req, res) => {
  const exists = await one('select 1 from profiles where id=$1', [req.user.id])
  if (!exists) return res.status(401).json({ error: 'Účet neexistuje.' })
  res.json({ user: sessionUser(req.user) })
}))

// Smazání účtu. Apple ho u appek s registrací vyžaduje (App Store Review
// Guideline 5.1.1(v)) — a je to správně i bez Applu: kdo si účet založil,
// musí ho umět zrušit přímo v appce, ne mailem na podporu.
//
// Maže se JEDEN řádek v `users`; všechno ostatní (profil, tréninky, série,
// XP, rutiny, cíle, váha, míry, jídelníček i vlastní cviky) visí přes
// `on delete cascade`, takže zmizí s ním. Nic se neschovává do koše —
// smazané je smazané.
app.delete('/auth/me', requireAuth, h(async (req, res) => {
  await q('delete from users where id=$1', [req.user.id])
  res.json({ ok: true })
}))

// =============================================================
//  PROFIL
// =============================================================
app.get('/profile', requireAuth, h(async (req, res) => {
  const p = await one(
    'select username, total_xp, current_streak, longest_streak, bodyweight from profiles where id=$1',
    [req.user.id]
  )
  if (!p) return res.status(404).json({ error: 'Profil nenalezen.' })
  res.json(p)
}))

// XP a série si klient nastavovat nesmí — počítá je jen server z tréninků.
// Dřív šlo poslat {"total_xp": 999999} a být rovnou na nejvyšším ranku.
app.patch('/profile', requireAuth, h(async (req, res) => {
  const patch = req.body || {}
  const clean = {}
  if ('bodyweight' in patch) {
    const bw = Number(patch.bodyweight)
    if (!Number.isFinite(bw) || bw < 20 || bw > 400) {
      return res.status(400).json({ error: 'Váha musí být mezi 20 a 400 kg.' })
    }
    clean.bodyweight = bw
  }
  if ('username' in patch) {
    const name = String(patch.username ?? '').trim()
    if (name.length < 2 || name.length > 30) {
      return res.status(400).json({ error: 'Přezdívka musí mít 2–30 znaků.' })
    }
    const taken = await one(
      'select 1 from profiles where lower(username)=lower($1) and id<>$2',
      [name, req.user.id]
    )
    if (taken) return res.status(409).json({ error: 'Tahle přezdívka je obsazená.' })
    clean.username = name
  }
  const keys = Object.keys(clean)
  if (!keys.length) return res.status(400).json({ error: 'Nic k uložení.' })
  const sets = keys.map((k, i) => `${k}=$${i + 2}`).join(', ')
  const vals = keys.map((k) => clean[k])
  const updated = await one(
    `update profiles set ${sets} where id=$1 returning username, total_xp, current_streak, longest_streak, bodyweight`,
    [req.user.id, ...vals]
  )
  res.json(updated)
}))

// =============================================================
//  CVIKY
// =============================================================
app.get('/exercises', requireAuth, h(async (req, res) => {
  const rows = await q(
    `select id, name, muscle_group, equipment, is_custom
       from exercises
      where is_custom=false or created_by=$1
      order by name`,
    [req.user.id]
  )
  res.json(rows)
}))

app.post('/exercises', requireAuth, h(async (req, res) => {
  const name = (req.body.name || '').trim()
  if (!name) return res.status(400).json({ error: 'Zadej název cviku.' })
  const muscle_group = req.body.muscle_group || 'chest'
  const equipment = req.body.equipment || 'barbell'
  const dup = await one(
    'select 1 from exercises where lower(name)=lower($1) and (is_custom=false or created_by=$2)',
    [name, req.user.id]
  )
  if (dup) return res.status(409).json({ error: 'Cvik s tímto názvem už existuje.' })
  const ex = await one(
    `insert into exercises (name, muscle_group, equipment, is_custom, created_by)
     values ($1,$2,$3,true,$4) returning id, name, muscle_group, equipment`,
    [name, muscle_group, equipment, req.user.id]
  )
  res.json(ex)
}))

app.delete('/exercises/:id', requireAuth, h(async (req, res) => {
  await q('delete from exercises where id=$1 and created_by=$2', [
    asUuid(req.params.id),
    req.user.id,
  ])
  res.json({ ok: true })
}))

// =============================================================
//  TRÉNINKY
// =============================================================

// Načte tréninky (volitelně jeden) i s cviky a sériemi ve tvaru lokálního režimu.
async function loadWorkouts(userId, workoutId) {
  const params = [userId]
  let where = 'w.user_id=$1'
  if (workoutId) {
    params.push(workoutId)
    where += ' and w.id=$2'
  }
  const workouts = await q(
    `select id, user_id, name, started_at, finished_at, total_volume, xp_earned
       from workouts w where ${where} order by w.finished_at desc nulls last`,
    params
  )
  if (!workouts.length) return []
  const ids = workouts.map((w) => w.id)
  const rows = await q(
    `select we.workout_id, we.order_index, we.name as ex_name, we.note,
            s.set_number, s.reps, s.weight, s.rir, s.is_warmup, s.side
       from workout_exercises we
       left join sets s on s.workout_exercise_id=we.id
      where we.workout_id = any($1::uuid[])
      order by we.order_index, s.set_number`,
    [ids]
  )
  // total_volume je v PG `numeric` → ovladač ho vrací jako STRING. Přetypujeme
  // na číslo, jinak by se v grafech/součtech spojoval jako text.
  const byWorkout = new Map(
    workouts.map((w) => [w.id, { ...w, total_volume: Number(w.total_volume) || 0, exercises: [] }])
  )
  const exKey = (wid, oi, name) => `${wid}|${oi}|${name}`
  const exMap = new Map()
  for (const r of rows) {
    const key = exKey(r.workout_id, r.order_index, r.ex_name)
    let ex = exMap.get(key)
    if (!ex) {
      // note: detail tréninku v Historii ho umí ukázat, jen ho server neposílal.
      ex = { name: r.ex_name, sets: [], ...(r.note ? { note: r.note } : {}) }
      exMap.set(key, ex)
      byWorkout.get(r.workout_id).exercises.push(ex)
    }
    if (r.set_number != null) {
      ex.sets.push({
        weight: Number(r.weight) || 0,
        reps: Number(r.reps) || 0,
        rir: r.rir,
        is_warmup: r.is_warmup,
        ...(r.side ? { side: r.side } : {}),
      })
    }
  }
  return [...byWorkout.values()]
}

app.get('/workouts', requireAuth, h(async (req, res) => {
  res.json(await loadWorkouts(req.user.id))
}))

app.get('/workouts/:id', requireAuth, h(async (req, res) => {
  const list = await loadWorkouts(req.user.id, asUuid(req.params.id))
  if (!list.length) return res.status(404).json({ error: 'Trénink nenalezen.' })
  res.json(list[0])
}))

// Uloží dokončený trénink — spočítá objem, sérii, PR a XP v jedné transakci.
// Čísla ze série tak, aby je Postgres vždycky vzal. Dřív šlo do `reps`
// (integer) třeba 8.5 nebo obří číslo → 500 → appka to brala jako výpadek
// serveru, trénink zůstal ve frontě a zablokoval odeslání všech dalších.
const clampNum = (v, min, max) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0
}
const clampInt = (v, min, max) => Math.round(clampNum(v, min, max))

function cleanExercises(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter((ex) => ex && typeof ex === 'object')
    .slice(0, 60)
    .map((ex) => ({
      exercise_id: asUuid(ex.exercise_id),
      name: String(ex.name ?? '').trim().slice(0, 80),
      note: String(ex.note ?? '').trim().slice(0, 500) || null,
      sets: (Array.isArray(ex.sets) ? ex.sets : [])
        .filter((s) => s && typeof s === 'object')
        .slice(0, 50)
        .map((s) => ({
          // Záporná váha je odlehčení (asistovaný shyb) — necháváme projít.
          weight: Math.round(clampNum(s.weight, -500, 1500) * 100) / 100,
          reps: clampInt(s.reps, 0, 500),
          rir: s.rir == null || s.rir === '' ? null : clampInt(s.rir, 0, 20),
          is_warmup: !!s.is_warmup,
          // Strana u jednoručního cviku. Cokoli jiného než L/R zahodíme.
          side: s.side === 'L' || s.side === 'R' ? s.side : null,
        })),
    }))
}

app.post('/workouts', requireAuth, h(async (req, res) => {
  const userId = req.user.id
  const workout = req.body || {}
  const exercises = cleanExercises(workout.exercises)
  // id cviku, který mezitím někdo smazal (nebo cizí), by narazilo na cizí
  // klíč → 500. Název nese série dál, id prostě zahodíme.
  const ids = [...new Set(exercises.map((e) => e.exercise_id).filter(Boolean))]
  if (ids.length) {
    const known = new Set((await q(
      'select id from exercises where id = any($1::uuid[]) and (is_custom=false or created_by=$2)',
      [ids, userId]
    )).map((r) => r.id))
    for (const e of exercises) if (e.exercise_id && !known.has(e.exercise_id)) e.exercise_id = null
  }
  // Trénink dokončený bez spojení přijde až po čase — počítá se ke dni, kdy
  // se odcvičil, ne kdy dorazil (jinak by se rozbila série). Budoucnost ani
  // nesmyslně staré datum nebereme.
  const sent = Date.parse(workout.finished_at)
  const valid = Number.isFinite(sent) && sent <= Date.now() + 5 * 60000 && sent > Date.now() - 60 * 86400000
  const now = new Date(valid ? sent : Date.now()).toISOString()
  const today = dateKey(now)
  const clientId = typeof workout.client_id === 'string' ? workout.client_id.slice(0, 64) : null

  // Opakované odeslání téhož tréninku (ztracená odpověď) → vrátit už uložený.
  if (clientId) {
    const dup = await one(
      `select id, user_id, name, started_at, finished_at, total_volume, xp_earned
         from workouts where user_id=$1 and client_id=$2`,
      [userId, clientId]
    )
    if (dup) {
      const p = await one('select total_xp from profiles where id=$1', [userId])
      return res.json({
        workout: dup,
        xp: { total: dup.xp_earned, breakdown: [] },
        prCount: 0,
        oldXp: p?.total_xp ?? 0,
        newXp: p?.total_xp ?? 0,
        duplicate: true,
      })
    }
  }

  const profile = await one(
    'select total_xp, current_streak, longest_streak, bodyweight from profiles where id=$1',
    [userId]
  )
  if (!profile) return res.status(404).json({ error: 'Profil nenalezen.' })

  // Které názvy cviků jsou "s vlastní vahou" (přičítá se tělesná váha do objemu).
  // Jen knihovna a vlastní cviky TOHOHLE uživatele — cizí vlastní cvik se
  // stejným názvem by jinak přičítal tělesnou váhu do objemu.
  const bwRows = await q(
    "select name from exercises where equipment='bodyweight' and (is_custom=false or created_by=$1)",
    [userId]
  )
  const bwNames = new Set(bwRows.map((r) => r.name))
  const exForVolume = exercises.map((ex) => ({
    sets: ex.sets || [],
    bodyweight: bwNames.has(ex.name),
  }))
  const volume = calcVolume(exForVolume, profile.bodyweight)

  // Datum posledního tréninku → série.
  const last = await one(
    'select finished_at from workouts where user_id=$1 and finished_at is not null order by finished_at desc limit 1',
    [userId]
  )
  const lastDate = last?.finished_at ? dateKey(last.finished_at) : null
  const streak = computeStreak(profile.current_streak || 0, lastDate, today)
  const longest = Math.max(profile.longest_streak || 0, streak)

  // PR: nejlepší odhad 1RM na cvik z historie (před vložením tohoto tréninku).
  // Form reset u cviku posune start historie — starší série se do rekordu
  // nepočítají (viz tabulka form_resets ve schema.sql).
  const prevRows = await q(
    `select we.name, max(s.weight * (1 + s.reps / 30.0)) as e1rm
       from sets s
       join workout_exercises we on we.id = s.workout_exercise_id
       join workouts w on w.id = we.workout_id
       left join form_resets fr on fr.user_id = w.user_id and fr.exercise_name = we.name
      where w.user_id=$1 and s.is_warmup=false
        and (fr.reset_at is null or w.finished_at >= fr.reset_at)
      group by we.name`,
    [userId]
  )
  const prevE1 = new Map(prevRows.map((r) => [r.name, Number(r.e1rm) || 0]))
  let prCount = 0
  for (const ex of exercises) {
    const working = (ex.sets || []).filter((s) => !s.is_warmup)
    const bestE1 = Math.max(0, ...working.map((s) => epley1RM(s.weight, s.reps)))
    const prev = prevE1.get(ex.name) || 0
    if (bestE1 > prev && prev > 0) prCount++
  }

  const xp = calcWorkoutXp({ volume, streak, prCount })
  const startedMs = Date.parse(workout.started_at)
  const startedAt = Number.isFinite(startedMs) && startedMs <= Date.parse(now) ? new Date(startedMs).toISOString() : now
  const name = String(workout.name ?? '').trim().slice(0, 80) || 'Trénink'

  const saved = await tx(async (c) => {
    const w = (await c.query(
      `insert into workouts (user_id, name, started_at, finished_at, total_volume, xp_earned, client_id)
       values ($1,$2,$3,$4,$5,$6,$7) returning id, user_id, name, started_at, finished_at, total_volume, xp_earned`,
      [userId, name, startedAt, now, volume, xp.total, clientId]
    )).rows[0]

    for (let i = 0; i < exercises.length; i++) {
      const ex = exercises[i]
      const we = (await c.query(
        `insert into workout_exercises (workout_id, exercise_id, name, order_index, note)
         values ($1,$2,$3,$4,$5) returning id`,
        [w.id, ex.exercise_id, ex.name, i, ex.note]
      )).rows[0]
      for (let j = 0; j < ex.sets.length; j++) {
        const s = ex.sets[j]
        await c.query(
          `insert into sets (workout_exercise_id, set_number, reps, weight, rir, is_warmup, side)
           values ($1,$2,$3,$4,$5,$6,$7)`,
          [we.id, j + 1, s.reps, s.weight, s.rir, s.is_warmup, s.side]
        )
      }
    }

    for (const e of xp.breakdown) {
      await c.query(
        'insert into xp_events (user_id, workout_id, amount, reason) values ($1,$2,$3,$4)',
        [userId, w.id, e.amount, e.reason]
      )
    }
    // Přičíst, ne přepsat: fronta z telefonu a nový trénink můžou dorazit
    // naráz. Oba by přečetly stejné total_xp a jeden by XP druhého přepsal,
    // i když jeho xp_events v databázi zůstaly.
    const p = (await c.query(
      `update profiles set total_xp = total_xp + $2, current_streak=$3,
              longest_streak = greatest(longest_streak, $4)
        where id=$1 returning total_xp`,
      [userId, xp.total, streak, longest]
    )).rows[0]
    return { w, newXp: p.total_xp }
  })

  res.json({ workout: saved.w, xp, prCount, oldXp: saved.newXp - xp.total, newXp: saved.newXp })
}))

// PREVIOUS — poslední výkon u každého cviku (pro progresivní přetížení).
// Přejmenování tréninku. Jediné, co jde na hotovém tréninku měnit —
// čísla zůstávají, jak byla odcvičená.
app.patch('/workouts/:id', requireAuth, h(async (req, res) => {
  const name = (req.body?.name || '').trim()
  if (!name) return res.status(400).json({ error: 'Název nesmí být prázdný.' })
  const w = await one(
    'update workouts set name=$3 where id=$2 and user_id=$1 returning id, name',
    [req.user.id, asUuid(req.params.id), name.slice(0, 80)]
  )
  if (!w) return res.status(404).json({ error: 'Trénink nenalezen.' })
  res.json(w)
}))

// Smazání tréninku i s jeho XP.
//
// XP se drží na DVOU místech: v `xp_events` (historie, maže se kaskádou)
// a jako průběžný součet v `profiles.total_xp`. Kdyby se odečetl jen jeden,
// rank by lhal — buď by zůstal nafouknutý z tréninku, který už neexistuje,
// nebo by se rozešel s historií. Proto obojí v jedné transakci.
//
// Do záporu XP nejdeme: `greatest(0, ...)` je pojistka pro případ, že by
// se součet někdy rozešel se součtem událostí.
app.delete('/workouts/:id', requireAuth, h(async (req, res) => {
  const out = await tx(async (c) => {
    const w = (
      await c.query('select id, xp_earned from workouts where id=$1 and user_id=$2', [
        asUuid(req.params.id),
        req.user.id,
      ])
    ).rows[0]
    if (!w) return null

    await c.query('delete from workouts where id=$1', [w.id])
    const p = (
      await c.query(
        'update profiles set total_xp = greatest(0, total_xp - $2) where id=$1 returning total_xp',
        [req.user.id, w.xp_earned || 0]
      )
    ).rows[0]
    return { removedXp: w.xp_earned || 0, totalXp: p?.total_xp ?? 0 }
  })
  if (!out) return res.status(404).json({ error: 'Trénink nenalezen.' })
  res.json(out)
}))

app.get('/performance/last', requireAuth, h(async (req, res) => {
  const rows = await q(
    `select w.finished_at, we.name, we.order_index,
            s.reps, s.weight, s.rir, s.is_warmup, s.set_number
       from workouts w
       join workout_exercises we on we.workout_id = w.id
       join sets s on s.workout_exercise_id = we.id
       left join form_resets fr on fr.user_id = w.user_id and fr.exercise_name = we.name
      where w.user_id=$1
        and (fr.reset_at is null or w.finished_at >= fr.reset_at)
      order by w.finished_at desc, we.order_index, s.set_number`,
    [req.user.id]
  )
  const map = {}
  const seenAt = {}
  for (const r of rows) {
    if (r.is_warmup) continue
    // Bereme jen nejnovější výskyt cviku (podle finished_at).
    if (map[r.name] && seenAt[r.name] !== String(r.finished_at)) continue
    if (!map[r.name]) { map[r.name] = { sets: [], date: r.finished_at }; seenAt[r.name] = String(r.finished_at) }
    map[r.name].sets.push({
      weight: Number(r.weight) || 0,
      reps: Number(r.reps) || 0,
      rir: r.rir ?? null,
    })
  }
  // Poslední neprázdná poznámka ke cviku — i když nejnovější trénink žádnou
  // neměl a i přes form reset: poznámka o technice platí dál, čísla ne.
  const notes = await q(
    `select distinct on (we.name) we.name, we.note
       from workouts w
       join workout_exercises we on we.workout_id = w.id
      where w.user_id=$1 and we.note is not null and we.note <> ''
      order by we.name, w.finished_at desc`,
    [req.user.id]
  )
  for (const n of notes) if (map[n.name]) map[n.name].note = n.note
  res.json(map)
}))

// HISTORIE JEDNOHO CVIKU — série po série, trénink po tréninku.
// Obrazovka tréninku si z toho bere konkrétní sérii podle indexu, aby
// u druhé série ukázala, co se v druhé sérii dávalo naposled.
app.get('/performance/history', requireAuth, h(async (req, res) => {
  const name = (req.query?.exercise || '').trim()
  if (!name) return res.status(400).json({ error: 'Chybí parametr exercise.' })
  const limit = Math.min(Math.max(Number(req.query?.limit) || 20, 1), 60)

  const rows = await q(
    `select w.finished_at, s.reps, s.weight, s.rir, s.set_number
       from workouts w
       join workout_exercises we on we.workout_id = w.id
       join sets s on s.workout_exercise_id = we.id
      where w.user_id=$1 and we.name=$2 and s.is_warmup=false
        and (s.reps > 0 or s.weight > 0)
      order by w.finished_at desc, s.set_number`,
    [req.user.id, name]
  )

  // Seskupíme po tréninku a uřízneme na limit AŽ po seskupení — limit je
  // v trénincích, ne v sériích.
  const out = []
  let cur = null
  for (const r of rows) {
    const key = String(r.finished_at)
    if (!cur || cur.key !== key) {
      if (out.length >= limit) break
      cur = { key, date: r.finished_at, sets: [] }
      out.push(cur)
    }
    cur.sets.push({
      weight: Number(r.weight) || 0,
      reps: Number(r.reps) || 0,
      rir: r.rir ?? null,
    })
  }
  res.json(out.map(({ date, sets }) => ({ date, sets })))
}))

// Nejlepší odhad 1RM na cvik — baseline pro "nový rekord" během tréninku.
// Bere v potaz i opakování, takže přidaná opáčka při stejné zátěži jsou rekord.
app.get('/e1rms', requireAuth, h(async (req, res) => {
  const rows = await q(
    `select we.name, max(s.weight * (1 + s.reps / 30.0)) as e1rm
       from sets s
       join workout_exercises we on we.id = s.workout_exercise_id
       join workouts w on w.id = we.workout_id
       left join form_resets fr on fr.user_id = w.user_id and fr.exercise_name = we.name
      where w.user_id=$1 and s.is_warmup=false and s.weight > 0 and s.reps > 0
        and (fr.reset_at is null or w.finished_at >= fr.reset_at)
      group by we.name`,
    [req.user.id]
  )
  const map = {}
  for (const r of rows) map[r.name] = Math.round(Number(r.e1rm) || 0)
  res.json(map)
}))

// =============================================================
//  FORM RESET — "od téhle chvíle počítej cvik znovu"
// =============================================================
app.get('/form-resets', requireAuth, h(async (req, res) => {
  const rows = await q(
    'select exercise_name, reset_at from form_resets where user_id=$1',
    [req.user.id]
  )
  const map = {}
  for (const r of rows) map[r.exercise_name] = r.reset_at
  res.json(map)
}))

app.post('/form-resets', requireAuth, h(async (req, res) => {
  const name = (req.body?.exercise || '').trim()
  if (!name) return res.status(400).json({ error: 'Chybí název cviku.' })
  const row = await one(
    `insert into form_resets (user_id, exercise_name, reset_at)
     values ($1,$2,now())
     on conflict (user_id, exercise_name) do update set reset_at = now()
     returning exercise_name, reset_at`,
    [req.user.id, name]
  )
  res.json({ exercise: row.exercise_name, reset_at: row.reset_at })
}))

app.delete('/form-resets/:exercise', requireAuth, h(async (req, res) => {
  await q('delete from form_resets where user_id=$1 and exercise_name=$2', [
    req.user.id,
    req.params.exercise,
  ])
  res.json({ ok: true })
}))

// =============================================================
//  MILNÍKY SÍLY — osobní cíl u cviku (kam se chci dostat a po jakém kroku)
// =============================================================
const goalRow = (r) => ({
  exercise: r.exercise,
  startWeight: Number(r.start_weight) || 0,
  startReps: r.start_reps || 0,
  goalWeight: Number(r.goal_weight) || 0,
  step: Number(r.step) || 10,
})

app.get('/lift-goals', requireAuth, h(async (req, res) => {
  const rows = await q(
    'select exercise, start_weight, start_reps, goal_weight, step from lift_goals where user_id=$1 order by created_at',
    [req.user.id]
  )
  res.json(rows.map(goalRow))
}))

// Upsert — jeden cíl na cvik, opakované uložení ho přepíše.
app.put('/lift-goals', requireAuth, h(async (req, res) => {
  const g = req.body || {}
  const exercise = String(g.exercise || '').trim()
  const goalWeight = Number(g.goalWeight) || 0
  const startWeight = Number(g.startWeight) || 0
  if (!exercise) return res.status(400).json({ error: 'Chybí cvik.' })
  if (goalWeight <= startWeight) {
    return res.status(400).json({ error: 'Cíl musí být vyšší než současná váha.' })
  }
  const row = await one(
    `insert into lift_goals (user_id, exercise, start_weight, start_reps, goal_weight, step)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (user_id, exercise) do update
       set start_weight=excluded.start_weight,
           start_reps=excluded.start_reps,
           goal_weight=excluded.goal_weight,
           step=excluded.step
     returning exercise, start_weight, start_reps, goal_weight, step`,
    [
      req.user.id,
      exercise,
      startWeight,
      Math.max(0, Number(g.startReps) || 0),
      goalWeight,
      Math.max(1, Number(g.step) || 10),
    ]
  )
  res.json(goalRow(row))
}))

app.delete('/lift-goals/:exercise', requireAuth, h(async (req, res) => {
  await q('delete from lift_goals where user_id=$1 and exercise=$2', [
    req.user.id,
    req.params.exercise,
  ])
  res.json({ ok: true })
}))

// =============================================================
//  NASTAVENÍ CVIKU — plný zásobník stroje (ranky strojů se závažím)
// =============================================================
const num = (v, max) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(Math.min(max, n) * 100) / 100 : null
}

app.get('/exercise-settings', requireAuth, h(async (req, res) => {
  const rows = await q(
    'select exercise, kind, full_stack, step from exercise_settings where user_id=$1',
    [req.user.id]
  )
  const map = {}
  for (const r of rows) {
    map[r.exercise] = {
      kind: r.kind || null,
      fullStack: r.full_stack == null ? null : Number(r.full_stack),
      step: r.step == null ? null : Number(r.step),
    }
  }
  res.json(map)
}))

app.put('/exercise-settings', requireAuth, h(async (req, res) => {
  const b = req.body || {}
  const exercise = String(b.exercise || '').trim().slice(0, 80)
  if (!exercise) return res.status(400).json({ error: 'Missing exercise.' })
  const kind = b.kind === 'stack' || b.kind === 'free' ? b.kind : null
  await q(
    `insert into exercise_settings (user_id, exercise, kind, full_stack, step, updated_at)
     values ($1,$2,$3,$4,$5,now())
     on conflict (user_id, exercise) do update
       set kind=excluded.kind, full_stack=excluded.full_stack, step=excluded.step, updated_at=now()`,
    [req.user.id, exercise, kind, num(b.fullStack, 1000), num(b.step, 50)]
  )
  res.json({ ok: true })
}))

// =============================================================
//  JÍDLO — proxy na Open Food Facts (server-side, žádné CORS problémy,
//  funguje i z desktopu file://). Vrací tvar { name, kcal, protein,
//  carbs, fat } / 100 g, stejný jako lokální databáze potravin.
// =============================================================
const OFF = 'https://world.openfoodfacts.org'
const OFF_UA = 'Grind/1.0 (personal fitness tracker)'

function mapOff(p) {
  if (!p) return null
  const n = p.nutriments || {}
  let kcal = n['energy-kcal_100g']
  if (kcal == null && n['energy_100g'] != null) kcal = n['energy_100g'] / 4.184
  if (kcal == null || !isFinite(kcal)) return null
  const base = (p.product_name || '').trim()
  if (!base) return null
  const brand = (p.brands || '').split(',')[0]?.trim()
  const r1 = (v) => (v == null ? 0 : Math.round(Number(v) * 10) / 10)
  return {
    name: (brand ? `${base} · ${brand}` : base).slice(0, 60),
    kcal: Math.round(kcal),
    protein: r1(n.proteins_100g),
    carbs: r1(n.carbohydrates_100g),
    fat: r1(n.fat_100g),
    off: true,
  }
}

app.get('/food/search', requireAuth, h(async (req, res) => {
  const q = (req.query.q || '').trim()
  if (q.length < 2) return res.json([])
  const url =
    `${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}` +
    `&search_simple=1&action=process&json=1&page_size=20` +
    `&fields=product_name,brands,nutriments`
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': OFF_UA } })
      if (!r.ok) continue // OFF občas 503 → retry
      const data = await r.json()
      const seen = new Set()
      return res.json(
        (data.products || []).map(mapOff).filter((f) => f && !seen.has(f.name) && seen.add(f.name))
      )
    } catch {
      /* zkusit znovu / vzdát */
    }
  }
  res.json([])
}))

app.get('/food/barcode/:code', requireAuth, h(async (req, res) => {
  const code = String(req.params.code).replace(/\D/g, '')
  if (!code) return res.json(null)
  try {
    const r = await fetch(`${OFF}/api/v2/product/${code}.json?fields=product_name,brands,nutriments`, {
      headers: { 'User-Agent': OFF_UA },
    })
    if (!r.ok) return res.json(null)
    const data = await r.json()
    return res.json(data.status === 1 ? mapOff(data.product) : null)
  } catch {
    res.json(null)
  }
}))

// Nejlepší (pracovní) váha na cvik z historie — pro ranky síly.
app.get('/lifts', requireAuth, h(async (req, res) => {
  const rows = await q(
    `select we.name, max(s.weight) as best
       from sets s
       join workout_exercises we on we.id = s.workout_exercise_id
       join workouts w on w.id = we.workout_id
       left join form_resets fr on fr.user_id = w.user_id and fr.exercise_name = we.name
      where w.user_id=$1 and s.is_warmup=false and s.weight > 0 and s.reps > 0
        and (fr.reset_at is null or w.finished_at >= fr.reset_at)
      group by we.name`,
    [req.user.id]
  )
  // reps > 0: série jen s předvyplněnou vahou (nikdy nezvednutou) se dřív
  // počítala jako rekord a splnila milník.
  const map = {}
  for (const r of rows) map[r.name] = Number(r.best) || 0
  res.json(map)
}))

// =============================================================
//  RUTINY
// =============================================================
app.get('/routines', requireAuth, h(async (req, res) => {
  const rows = await q(
    'select id, name, emoji, exercises from routines where user_id=$1 order by created_at asc',
    [req.user.id]
  )
  res.json(rows)
}))

app.post('/routines', requireAuth, h(async (req, res) => {
  const r = req.body || {}
  const name = r.name || 'Moje rutina'
  const emoji = r.emoji || '🏋️'
  const exercises = JSON.stringify(r.exercises || [])
  const existing = r.id && !r.builtin ? asUuid(r.id) : null
  if (existing) {
    const upd = await one(
      `update routines set name=$3, emoji=$4, exercises=$5::jsonb
        where id=$1 and user_id=$2 returning id, name, emoji, exercises`,
      [existing, req.user.id, name, emoji, exercises]
    )
    if (upd) return res.json(upd)
  }
  const ins = await one(
    `insert into routines (user_id, name, emoji, exercises)
     values ($1,$2,$3,$4::jsonb) returning id, name, emoji, exercises`,
    [req.user.id, name, emoji, exercises]
  )
  res.json(ins)
}))

app.delete('/routines/:id', requireAuth, h(async (req, res) => {
  await q('delete from routines where id=$1 and user_id=$2', [
    asUuid(req.params.id),
    req.user.id,
  ])
  res.json({ ok: true })
}))

// =============================================================
//  SPLITY — vlastní split uživatele (dny × cviky)
// =============================================================
const HEX_RE = /^#[0-9a-f]{6}$/i

// Klient posílá, co chce; do DB jde jen to, co appka umí vykreslit.
// Barva se skládá do CSS — cokoli jiného než hex by tam nemělo co dělat.
function cleanSplit(body) {
  const r = body || {}
  const days = (Array.isArray(r.days) ? r.days : []).slice(0, 14).map((d, i) => ({
    id: String(d?.id || `d${i}`).slice(0, 40),
    name: String(d?.name || `Day ${i + 1}`).trim().slice(0, 40) || `Day ${i + 1}`,
    exercises: (Array.isArray(d?.exercises) ? d.exercises : []).slice(0, 40).map((e) => ({
      exercise_id: e?.exercise_id ?? null,
      name: String(e?.name || '').slice(0, 80),
      muscle_group: String(e?.muscle_group || '').slice(0, 20),
      sets: Math.min(10, Math.max(1, Number(e?.sets) || 1)),
      reps: String(e?.reps || '').slice(0, 12),
      // Jednoruční cvik (každá strana zvlášť) — trénink pak nabídne série L / P.
      unilateral: !!e?.unilateral,
    })).filter((e) => e.name),
  }))
  return {
    name: String(r.name || 'My split').trim().slice(0, 40) || 'My split',
    accent: HEX_RE.test(r.accent || '') ? r.accent : '#3b82f6',
    icon: String(r.icon || 'barbell').slice(0, 20),
    days: JSON.stringify(days),
  }
}

app.get('/splits', requireAuth, h(async (req, res) => {
  const rows = await q(
    'select id, name, accent, icon, days from splits where user_id=$1 order by created_at asc',
    [req.user.id]
  )
  res.json(rows)
}))

app.post('/splits', requireAuth, h(async (req, res) => {
  const s = cleanSplit(req.body)
  const existing = asUuid(req.body?.id)
  if (existing) {
    const upd = await one(
      `update splits set name=$3, accent=$4, icon=$5, days=$6::jsonb
        where id=$1 and user_id=$2 returning id, name, accent, icon, days`,
      [existing, req.user.id, s.name, s.accent, s.icon, s.days]
    )
    if (upd) return res.json(upd)
  }
  const ins = await one(
    `insert into splits (user_id, name, accent, icon, days)
     values ($1,$2,$3,$4,$5::jsonb) returning id, name, accent, icon, days`,
    [req.user.id, s.name, s.accent, s.icon, s.days]
  )
  res.json(ins)
}))

app.delete('/splits/:id', requireAuth, h(async (req, res) => {
  await q('delete from splits where id=$1 and user_id=$2', [
    asUuid(req.params.id),
    req.user.id,
  ])
  res.json({ ok: true })
}))

// =============================================================
//  TĚLESNÁ VÁHA
// =============================================================
app.get('/bodyweight', requireAuth, h(async (req, res) => {
  const rows = await q(
    'select to_char(date, \'YYYY-MM-DD\') as date, weight from bodyweight_log where user_id=$1 order by date asc',
    [req.user.id]
  )
  res.json(rows.map((r) => ({ date: r.date, weight: Number(r.weight) })))
}))

app.post('/bodyweight', requireAuth, h(async (req, res) => {
  const w = Number(req.body.weight)
  // Tělesná váha jde do objemu cviků s vlastní vahou — 1e9 nebo Infinity by
  // nafoukly XP. Stejný rozsah jako PATCH /profile.
  if (!Number.isFinite(w) || w < 20 || w > 400) {
    return res.status(400).json({ error: 'Váha musí být mezi 20 a 400 kg.' })
  }
  const dkey = dateKey(req.body.date || new Date())
  await tx(async (c) => {
    await c.query(
      `insert into bodyweight_log (user_id, date, weight) values ($1,$2,$3)
       on conflict (user_id, date) do update set weight=excluded.weight`,
      [req.user.id, dkey, w]
    )
    const latest = (await c.query(
      'select weight from bodyweight_log where user_id=$1 order by date desc limit 1',
      [req.user.id]
    )).rows[0]
    await c.query('update profiles set bodyweight=$2 where id=$1', [
      req.user.id,
      latest ? latest.weight : null,
    ])
  })
  res.json({ date: dkey, weight: w })
}))

app.delete('/bodyweight/:date', requireAuth, h(async (req, res) => {
  // Neplatné datum nesmí spadnout na dnešek (viz dateKey) — smazal by se
  // jiný záznam, než o který uživatel žádal.
  if (!DAY_RE.test(req.params.date)) return res.status(404).json({ error: 'Záznam nenalezen.' })
  await tx(async (c) => {
    await c.query('delete from bodyweight_log where user_id=$1 and date=$2', [
      req.user.id,
      req.params.date,
    ])
    const latest = (await c.query(
      'select weight from bodyweight_log where user_id=$1 order by date desc limit 1',
      [req.user.id]
    )).rows[0]
    await c.query('update profiles set bodyweight=$2 where id=$1', [
      req.user.id,
      latest ? latest.weight : null,
    ])
  })
  res.json({ ok: true })
}))

// =============================================================
//  MÍRY TĚLA
// =============================================================
app.get('/measurements', requireAuth, h(async (req, res) => {
  const rows = await q(
    'select to_char(date, \'YYYY-MM-DD\') as date, values from measurements where user_id=$1 order by date asc',
    [req.user.id]
  )
  res.json(rows.map((r) => ({ date: r.date, ...r.values })))
}))

app.post('/measurements', requireAuth, h(async (req, res) => {
  const fields = req.body || {}
  const dkey = dateKey(fields.date || new Date())
  const clean = {}
  for (const [k, v] of Object.entries(fields).slice(0, 30)) {
    if (k === 'date' || k.length > 30) continue
    const n = Number(v)
    if (n > 0 && n < 1000) clean[k] = Math.round(n * 10) / 10
  }
  if (!Object.keys(clean).length) return res.status(400).json({ error: 'Zadej aspoň jednu míru.' })
  const merged = await tx(async (c) => {
    const existing = (await c.query(
      'select values from measurements where user_id=$1 and date=$2',
      [req.user.id, dkey]
    )).rows[0]
    const m = { ...(existing?.values || {}), ...clean }
    await c.query(
      `insert into measurements (user_id, date, values) values ($1,$2,$3::jsonb)
       on conflict (user_id, date) do update set values=excluded.values`,
      [req.user.id, dkey, JSON.stringify(m)]
    )
    return m
  })
  res.json({ date: dkey, ...merged })
}))

app.delete('/measurements/:date', requireAuth, h(async (req, res) => {
  if (!DAY_RE.test(req.params.date)) return res.status(404).json({ error: 'Záznam nenalezen.' })
  await q('delete from measurements where user_id=$1 and date=$2', [
    req.user.id,
    req.params.date,
  ])
  res.json({ ok: true })
}))

// =============================================================
//  VÝŽIVA
// =============================================================
app.get('/nutrition/goal', requireAuth, h(async (req, res) => {
  const g = await one(
    'select calories, protein, carbs, fat from nutrition_goals where user_id=$1',
    [req.user.id]
  )
  res.json(g || null)
}))

app.put('/nutrition/goal', requireAuth, h(async (req, res) => {
  const g = req.body || {}
  const clean = {
    calories: clampInt(g.calories, 0, 20000),
    protein: clampInt(g.protein, 0, 2000),
    carbs: clampInt(g.carbs, 0, 2000),
    fat: clampInt(g.fat, 0, 2000),
  }
  const saved = await one(
    `insert into nutrition_goals (user_id, calories, protein, carbs, fat)
     values ($1,$2,$3,$4,$5)
     on conflict (user_id) do update set
       calories=excluded.calories, protein=excluded.protein,
       carbs=excluded.carbs, fat=excluded.fat
     returning calories, protein, carbs, fat`,
    [req.user.id, clean.calories, clean.protein, clean.carbs, clean.fat]
  )
  res.json(saved)
}))

app.get('/nutrition/food', requireAuth, h(async (req, res) => {
  const rows = await q(
    `select id, to_char(date, 'YYYY-MM-DD') as date, name, grams, kcal, protein, carbs, fat
       from food_log where user_id=$1 order by created_at asc`,
    [req.user.id]
  )
  res.json(rows.map((r) => ({
    id: r.id,
    date: r.date,
    name: r.name,
    grams: r.grams == null ? null : Number(r.grams),
    kcal: r.kcal,
    protein: Number(r.protein),
    carbs: Number(r.carbs),
    fat: Number(r.fat),
  })))
}))

app.post('/nutrition/food', requireAuth, h(async (req, res) => {
  const e = req.body || {}
  const row = await one(
    `insert into food_log (user_id, date, name, grams, kcal, protein, carbs, fat)
     values ($1,$2,$3,$4,$5,$6,$7,$8)
     returning id, to_char(date, 'YYYY-MM-DD') as date, name, grams, kcal, protein, carbs, fat`,
    [
      req.user.id,
      dateKey(e.date || new Date()),
      // Nečíselný název (objekt, číslo) dřív shodil `.trim()` → 500.
      String(e.name ?? '').trim().slice(0, 80) || 'Jídlo',
      Number(e.grams) > 0 ? clampNum(e.grams, 0, 10000) : null,
      clampInt(e.kcal, 0, 20000),
      Math.round(clampNum(e.protein, 0, 2000) * 10) / 10,
      Math.round(clampNum(e.carbs, 0, 2000) * 10) / 10,
      Math.round(clampNum(e.fat, 0, 2000) * 10) / 10,
    ]
  )
  res.json({
    ...row,
    grams: row.grams == null ? null : Number(row.grams),
    protein: Number(row.protein),
    carbs: Number(row.carbs),
    fat: Number(row.fat),
  })
}))

app.delete('/nutrition/food/:id', requireAuth, h(async (req, res) => {
  await q('delete from food_log where id=$1 and user_id=$2', [
    asUuid(req.params.id),
    req.user.id,
  ])
  res.json({ ok: true })
}))

// -------------------------------------------------------------
//  Frontend — server oddává i sestavenou appku z ../dist, takže na jednom
//  adrese běží web I API (ideální pro tunel / hosting). App používá
//  HashRouter, takže stačí odbavit index.html na „/" + statické assety.
// -------------------------------------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(__dirname, '..', 'dist')

// Privacy policy — veřejná stránka vyžadovaná App Store i Google Play.
// Servíruje se přímo serverem, takže URL je https://<host>/privacy.
app.get('/privacy', (_req, res) => {
  res.sendFile(path.join(__dirname, 'privacy.html'))
})

// Podpora — App Store vyžaduje funkční support URL u každé verze.
app.get('/support', (_req, res) => {
  res.sendFile(path.join(__dirname, 'support.html'))
})

app.use(express.static(DIST))

// -------------------------------------------------------------
//  Error middleware
// -------------------------------------------------------------
app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: err.message || 'Serverová chyba.' })
})

// Aplikuje schéma (idempotentní — create table if not exists, seed jen když
// prázdno). Díky tomu produkční DB (Render/Neon) nepotřebuje ruční krok.
let schemaReady = false

async function ensureSchema() {
  const sqlPath = path.join(__dirname, 'schema.sql')
  const sql = fs.readFileSync(sqlPath, 'utf8')
  await pool.query(sql)
  console.log('Schéma připraveno.')
}

// -------------------------------------------------------------
//  Keep-alive — Render free tier uspí službu po ~15 min bez příchozího
//  requestu a studený start pak trvá 30-50 s (na telefonu to vypadá,
//  že appka zamrzla). Server proto sám sobě každých 10 minut pingne
//  /health přes svoji VEŘEJNOU adresu — to se počítá jako provoz.
//
//  RENDER_EXTERNAL_URL dosazuje Render automaticky, takže lokálně
//  (npm run dev) se nic nespustí. Vypnout jde přes KEEP_AWAKE=0.
// -------------------------------------------------------------
function startKeepAlive() {
  const base = process.env.RENDER_EXTERNAL_URL
  if (!base || process.env.KEEP_AWAKE === '0') return
  const url = `${base.replace(/\/$/, '')}/health`
  const tick = async () => {
    try {
      await fetch(url, { signal: AbortSignal.timeout(20000) })
    } catch (err) {
      console.warn('Keep-alive ping selhal:', err.message)
    }
  }
  setInterval(tick, 10 * 60 * 1000).unref()
  console.log(`Keep-alive zapnutý (${url}, každých 10 min).`)
}

// Server nejdřív začne poslouchat a schéma doplňuje až potom, s opakováním.
// Dřív to bylo obráceně: dokud DB neodpověděla, port se neotevřel a každý
// požadavek z appky skončil po minutě ticha. Teď server odpoví hned —
// nanejvýš chybou, kterou appka umí ukázat.
const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`Grind API běží na portu ${PORT}`)
  startKeepAlive()
  prepareSchema()
})

async function prepareSchema() {
  for (let attempt = 1; ; attempt++) {
    try {
      await ensureSchema()
      schemaReady = true
      return
    } catch (err) {
      const wait = Math.min(60, 5 * attempt)
      console.error(`Schéma se nepodařilo aplikovat (pokus ${attempt}), další za ${wait} s:`, err.message)
      await new Promise((r) => setTimeout(r, wait * 1000))
    }
  }
}

// Jeden nezachycený reject (třeba spadlý dotaz mimo Express) by jinak
// v Node 20 ukončil celý proces. Zalogovat a běžet dál.
process.on('unhandledRejection', (err) => {
  console.error('Nezachycená chyba:', err)
})

process.on('SIGTERM', () => pool.end())
