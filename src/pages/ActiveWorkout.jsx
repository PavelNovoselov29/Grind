// Aktivní trénink — logování sérií s "dopaminovým" zážitkem:
// odškrtnutí série probleskne + zavibruje + auto-spustí odpočinek,
// osobní rekord (PR) zazáří a postup na nový rank spustí oslavu.
// Navíc: živý časovač tréninku, "Previous" hodnoty z minula (progresivní
// přetížení), RIR u série, start z rutiny a perzistence rozdělaného
// tréninku (refresh nic neztratí).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  getProfile,
  saveWorkout,
  listWorkouts,
  getLastPerformance,
  saveRoutine,
  loadDraft,
  saveDraft,
  clearDraft,
  getBestE1rms,
  getFormResets,
  getSplit,
  saveSplit,
  saveRoutineLayout,
  getBestLifts,
  getExerciseSettings,
  saveExerciseSetting,
  listExercises,
} from '../lib/backend'
import { epley1RM } from '../lib/xp'
import { getRank } from '../lib/ranks'
import { syncRestNotification } from '../lib/restNotify'
import { commitSet, hasReps, nextOpenSet, openSets, prevFor, restAfter, setLabel } from '../lib/setEntry'
import { heaviestSet, parseRepRange, suggestProgression } from '../lib/progression'
import { routineTint } from '../lib/routines'
import ExercisePicker from '../components/ExercisePicker'
import RankUpOverlay from '../components/RankUpOverlay'
import { RankStrip, RankLadder, RankBadge as ExRankBadge, StackSheet, RankUpCelebration, RankSafe } from '../components/ExerciseRank'
import { rankInfo, fmtKg } from '../lib/exerciseRanks'
import { EXERCISES } from '../lib/exercises'
import { ownerStackHint } from '../lib/owner'
import RankBadge from '../components/RankBadge'
import XpProgressBar from '../components/XpProgressBar'
import SetHistorySheet from '../components/SetHistorySheet'
import RestTimer from '../components/RestTimer'
import ConfirmSheet from '../components/ConfirmSheet'
import { haptic } from '../lib/native'
import { startRest } from '../lib/rest'
import { Gl } from '../components/glyphs'
import { buildReview } from '../lib/sessionReview'
import {
  ClockIcon,
  PlusIcon,
  CheckIcon,
  HistoryIcon,
  ChevronRight,
  TrashIcon,
  FlameIcon,
  MoreIcon,
  LinkIcon,
  SidesIcon,
} from '../components/icons'
import ActionSheet from '../components/ActionSheet'
import { useCountUp } from '../lib/useCountUp'
import { fmtDay } from '../lib/dates'

const emptySet = () => ({ reps: '', weight: '', rir: '', is_warmup: false, done: false })

// Jednoruční cvik: každá série je dvojice levá + pravá. Strany jdou za sebou
// (1L, 1R, 2L, 2R), protože tak se reálně cvičí — obě ruce, pak pauza.
const sidePair = (seed = {}) => [
  { ...emptySet(), ...seed, side: 'L' },
  { ...emptySet(), ...seed, side: 'R' },
]
// Barva partie u názvu cviku, ať se v dlouhém tréninku rychle hledá.
const MUSCLE_COLOR = {
  chest: '#ff6b57',
  back: '#4cc2ff',
  legs: '#f5b50a',
  shoulders: '#b583ff',
  arms: '#34d399',
}
const hasNumbers = (s) => !!(String(s.weight).trim() || String(s.reps).trim() || s.done)

// Odkud trénink přišel, aby šlo změněné pořadí uložit zpátky: den vlastního
// splitu, nebo vestavěná rutina (ta má rozložení jen v telefonu).
function sourceOf(routine) {
  if (!routine) return null
  if (routine.splitId && routine.dayId) {
    // Popisek = název dne: ukládá se do dne („…to Push"), ne do celého splitu.
    return { kind: 'split', splitId: routine.splitId, dayId: routine.dayId, label: routine.name }
  }
  if (routine.builtin && routine.id) return { kind: 'builtin', routineId: routine.id, label: routine.name }
  return null
}

// Kolik pracovních sérií cvik dnes měl — u jednoručního se pár L+R počítá
// jako jedna série, stejně jako v plánu.
function workSetCount(ex) {
  const work = ex.sets.filter((s) => !s.is_warmup)
  const n = ex.unilateral ? work.filter((s) => s.side !== 'R').length : work.length
  return Math.max(1, n)
}

// Dnešní seznam cviků jako plán dne. Cvik, který v plánu už byl, si nechá
// své předepsané série a opáčka (dnešní počet sérií plán nepřepisuje);
// cvik přidaný dnes dostane počet sérií a cíl opáček z tréninku.
// Tlačítko „Save" tak do splitu propíše pořadí, přidané i vyhozené cviky.
// Dřív ukládalo jen pořadí: kdo si každý trénink přidal cvik a jiný vyhodil,
// měl příště zase ten starý seznam (hlášeno u Loweru, prosinec 2026).
function planFromWorkout(exercises, planDays) {
  const byName = new Map((planDays || []).map((e) => [e.name, e]))
  // Cvik přidaný v tréninku nemá cíl opáček — dostane ten, který v dni
  // převládá (u Loweru 5–7), ať příště neukazuje prázdné pole.
  const counts = new Map()
  for (const r of [
    ...(planDays || []).map((e) => e.reps),
    ...exercises.map((ex) => ex.sets.find((s) => s.target)?.target),
  ]) {
    if (r) counts.set(r, (counts.get(r) || 0) + 1)
  }
  const dayReps = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
  return exercises.map((ex) => {
    const base = byName.get(ex.name)
    const entry = base
      ? { ...base }
      : {
          exercise_id: ex.exercise_id,
          name: ex.name,
          muscle_group: ex.muscle_group,
          sets: workSetCount(ex),
          ...((ex.sets.find((s) => s.target)?.target || dayReps)
            ? { reps: ex.sets.find((s) => s.target)?.target || dayReps }
            : {}),
        }
    if (ex.unilateral) entry.unilateral = true
    else delete entry.unilateral
    return entry
  })
}

// U každého cviku jen nejvyšší povýšení z tréninku (Gold → Platinum →
// Diamond v jednom tréninku je v souhrnu jeden řádek „Diamond").
function latestRankUps(list) {
  const best = new Map()
  for (const u of list) if (!best.has(u.exercise) || u.index > best.get(u.exercise).index) best.set(u.exercise, u)
  return [...best.values()]
}
// Stroj / kladka — jde mu nastavit zásobník nebo přepnout na kotouče.
const canEditStack = (ex) => ex?.equipment === 'machine' || ex?.equipment === 'cable'

// Otisk rozložení — které cviky, v jakém pořadí a které jsou jednoruční.
const layoutKey = (list) => list.map((e) => `${e.name}${e.unilateral ? '|u' : ''}`).join('\n')

// Lidský popis, čím se dnešní trénink liší od plánu dne (pro dotaz při
// dokončení): přidané, vyhozené, jinak jen pořadí / jednoruční.
function layoutDiffText(exercises, baseline) {
  const now = exercises.map((e) => e.name)
  const before = (baseline || []).map((e) => e.name)
  const added = now.filter((n) => !before.includes(n))
  const removed = before.filter((n) => !now.includes(n))
  const parts = []
  if (added.length) parts.push(`Added: ${added.join(', ')}.`)
  if (removed.length) parts.push(`Removed: ${removed.join(', ')}.`)
  if (!parts.length) parts.push('You changed the order or which exercises are one side at a time.')
  parts.push('Update the plan so your next session starts like this?')
  return parts.join(' ')
}

const XP_LABELS = {
  workout_completed: 'Workout completed',
  volume: 'Volume (lifted)',
  streak: 'Streak',
  pr: 'Personal records',
}

// Souhrn po tréninku má čtyři kroky. Barvy sedí se štítky v rozboru:
// opakování světle modře, váha červeně.
const SUMMARY_STAGES = 3
const REPS_COLOR = '#60a5fa'
const WEIGHT_COLOR = '#ef4444'

// "mm:ss" z počtu sekund.
// Stopky tréninku jako samostatná komponenta. Dřív žil jejich stav v celé
// obrazovce, takže se KAŽDOU SEKUNDU překreslil celý trénink — všechny cviky,
// série a inputy. Na telefonu to bylo znát jako drobné zadrhávání při psaní.
// Teď tiká jen tenhle <span>. Čas jde z started_at, ne z počtu tiků, takže
// po návratu z pozadí sedí.
function ElapsedClock({ startedAt }) {
  const since = () => Math.max(0, Math.floor((Date.now() - new Date(startedAt)) / 1000))
  const [sec, setSec] = useState(since)
  useEffect(() => {
    const id = setInterval(
      () => setSec(Math.max(0, Math.floor((Date.now() - new Date(startedAt)) / 1000))),
      1000
    )
    return () => clearInterval(id)
  }, [startedAt])
  return clock(sec)
}

function clock(totalSec) {
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0')
  const s = String(totalSec % 60).padStart(2, '0')
  return `${m}:${s}`
}

// Počáteční stav tréninku: buď rutina, se kterou sem uživatel přišel,
// nebo rozdělaný trénink z minula. Dřív to dělal efekt, jenže setState
// v efektu vynutí druhý průchod renderem — obrazovka se postavila prázdná
// a hned znovu s daty. Tady se spočítá jednou, ještě před prvním vykreslením.
function initialWorkout(routine, userId) {
  const draft = userId ? loadDraft(userId) : null
  // Rozdělaný trénink s aspoň jednou vyplněnou sérií má přednost před
  // rutinou. Dřív ho klepnutí na kartu dne (nebo reload webview, který
  // si `state` s rutinou pamatuje) přepsalo prázdnou rutinou — a zapsané
  // série byly pryč.
  const draftHasWork = draft?.exercises?.some((ex) =>
    ex.sets.some((s) => Number(s.reps) > 0 || Number(s.weight) > 0)
  )
  if (routine && !draftHasWork) {
    return {
      name: routine.name || 'Workout',
      exercises: routine.exercises.map((ex) => {
        // Předepsaný počet sérií (min. 1) + cílový rozsah opakování jako nápověda.
        const count = Math.max(1, Number(ex.sets) || 1)
        const seed = { target: ex.reps || '' }
        // Rozsah zvlášť: `target` u sérií přepisuje návrh progrese.
        const sets = ex.unilateral
          ? Array.from({ length: count }, () => sidePair(seed)).flat()
          : Array.from({ length: count }, () => ({ ...emptySet(), ...seed }))
        return {
          exercise_id: ex.exercise_id,
          name: ex.name,
          muscle_group: ex.muscle_group,
          ...(ex.unilateral ? { unilateral: true } : {}),
          ...(ex.reps ? { rep_range: ex.reps } : {}),
          sets,
        }
      }),
      startedAt: null,
      // Barva dne (Upper modrá / Lower červená) — obrazovka se jí obarví.
      accent: routine.accent || null,
      source: sourceOf(routine),
      // Výchozí rozložení — s ním se porovnává, jestli se pořadí změnilo.
      baseline: routine.exercises.map((e) => ({ name: e.name, unilateral: !!e.unilateral })),
    }
  }

  if (draft && draft.exercises?.length) {
    return {
      name: draft.name || 'Workout',
      exercises: draft.exercises,
      startedAt: draft.started_at || null,
      // Rozdělaný trénink si barvu pamatuje, ať po návratu nezčerná.
      accent: draft.accent || null,
      source: draft.source || null,
      baseline: Array.isArray(draft.baseline) ? draft.baseline : null,
      // Povýšení oslavená v tomhle tréninku — reload je nesmí pustit znovu.
      rankUps: Array.isArray(draft.rank_ups) ? draft.rank_ups : [],
      // Přišel s rutinou, ale vyhrál draft → řekneme proč.
      resumed: !!routine,
    }
  }
  return { name: 'Workout', exercises: [], startedAt: null, accent: null, source: null, baseline: null }
}

export default function ActiveWorkout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  // Na tuhle obrazovku pustí jen RequireAuth, takže `user` existuje hned
  // při prvním renderu a nemusíme na něj čekat v efektu.
  const initial = useRef(null)
  if (initial.current === null) {
    initial.current = initialWorkout(location.state?.routine, user?.id)
  }
  const startedAt = useRef(initial.current.startedAt || new Date().toISOString())
  // Barva dne se během tréninku nemění — čteme ji jednou z počátečního stavu.
  const accent = initial.current.accent
  // Obrazovka je černá s neonem tématu (null = barva tématu); `accent` dne
  // se dál jen ukládá s rozdělaným tréninkem.
  const tint = null
  const source = initial.current.source
  // Rozložení, se kterým se srovnává — po uložení do splitu se posune.
  const [baseline, setBaseline] = useState(initial.current.baseline)
  const [layoutSaved, setLayoutSaved] = useState(false)
  const [savingLayout, setSavingLayout] = useState(false)
  // Které cviky už dnes zazářily PR (ať efekt nebliká pořád dokola).
  const prDone = useRef(new Set())

  const [name, setName] = useState(initial.current.name)
  const [exercises, setExercises] = useState(initial.current.exercises)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)
  const [review, setReview] = useState(null) // rozbor tréninku (počítá se po uložení)
  const [profile, setProfile] = useState(null)
  const [prev, setPrev] = useState({}) // mapa název cviku -> minulý výkon
  const [pr, setPr] = useState(null) // název cviku s aktuálním PR efektem
  // Otevřená historie sérií: { name, setIdx } nebo null.
  const [histFor, setHistFor] = useState(null)
  // Form resety (cvik -> ISO datum), aby se u cviku poznalo, odkud se počítá.
  const [resets, setResets] = useState({})
  // Rekordní odhady 1RM na cvik — baseline pro efekt "nový rekord". V refu,
  // protože se čte uvnitř toggleDone a nemá cenu kvůli tomu překreslovat.
  const bestE1 = useRef({})
  const [savedRoutine, setSavedRoutine] = useState(false)
  // Hlášky a potvrzení řešíme VLASTNÍM UI. alert()/confirm() otevřou systémové
  // okno, které v Capacitoru zablokuje celé webview a na telefonu vypadá cize.
  const [notice, setNotice] = useState(
    initial.current.resumed
      ? 'You have an unfinished workout — finish or cancel it before starting another.'
      : ''
  )
  // Rutinu z `state` hned zahodit: HashRouter ji drží v historii a reload
  // webview (iOS ho při nedostatku paměti zabije a znovu načte) by ji
  // jinak použil znovu.
  useEffect(() => {
    if (location.state?.routine) navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate])
  const [askDiscard, setAskDiscard] = useState(false)
  // Dotaz při dokončení: dnešní složení se liší od plánu dne a nikdo ho
  // neuložil → uložit do splitu, nebo jen dokončit?
  // { unticked } = rozhodnutí o neodškrtnutých sériích, ať se neptá dvakrát.
  const [askUpdate, setAskUpdate] = useState(null)
  const [askUnticked, setAskUnticked] = useState(0) // kolik sérií čeká na „uložit?"
  // Série ke smazání ({ i, j }) — vyplněná se maže až po potvrzení.
  const [askDeleteSet, setAskDeleteSet] = useState(null)
  const [setMenu, setSetMenu] = useState(null) // { i, j } — menu série (rozcvička / smazat)
  const [exMenu, setExMenu] = useState(null) // index cviku s otevřeným menu „…"
  // Hotový cvik se sbalí na řádek, jakmile se začne další. Ručně rozbalené
  // (název cviku) zůstávají otevřené.
  const [lastTicked, setLastTicked] = useState(null)
  const [expanded, setExpanded] = useState({})
  // Sbalení nahoře zkrátí stránku — řádek pod prstem musí zůstat na místě.
  const keepRow = useRef(null)
  useLayoutEffect(() => {
    const k = keepRow.current
    keepRow.current = null
    if (!k?.el.isConnected) return
    const delta = k.el.getBoundingClientRect().top - k.top
    if (Math.abs(delta) > 1) window.scrollBy(0, delta)
  }, [exercises, lastTicked])
  // RANKY CVIKŮ: nejlepší váha na cvik (před tréninkem), nastavení strojů
  // (plný zásobník) a cviky z databáze kvůli vybavení (stroj / volná váha).
  const [bestLifts, setBestLifts] = useState({})
  const [exSettings, setExSettings] = useState({})
  const [exLib, setExLib] = useState(() => new Map(EXERCISES.map((e) => [e.name, e])))
  const [stackFor, setStackFor] = useState(null) // cvik, kterému se nastavuje zásobník
  const [ladderOpen, setLadderOpen] = useState(null) // název cviku s rozbaleným žebříčkem
  // Povýšení v tomhle tréninku: [{ exercise, from, to, weight, next }].
  // Poslední se slaví, všechna ukáže souhrn. Drží se v draftu.
  const [rankUps, setRankUps] = useState(() => initial.current.rankUps || [])
  const [celebrate, setCelebrate] = useState(null)
  // Index cviku k odebrání (jen když má vyplněné série) nebo null.
  const [askRemoveEx, setAskRemoveEx] = useState(null)
  // Běžící pauza { endAt, total } nebo null — startuje ji odškrtnutí série.
  const [rest, setRest] = useState(null)
  // Zamčený telefon: konec pauzy ohlásí systém. Zrušená nebo posunutá pauza
  // a odchod z tréninku upozornění zruší/přeplánují.
  const restEnd = result ? null : (rest?.endAt ?? null)
  useEffect(() => {
    syncRestNotification(restEnd)
    return () => {
      syncRestNotification(null)
    }
  }, [restEnd])
  // Kolikátá obrazovka souhrnu je na řadě (odměna → opáčky → váha → rozbor).
  const [stage, setStage] = useState(0)
  // Oslava nového ranku už proběhla → pokračuj souhrnem.
  const [rankSeen, setRankSeen] = useState(false)

  // Profil + minulé výkony (Previous).
  useEffect(() => {
    if (!userId) return
    getProfile(userId).then(({ data }) => setProfile(data))
    getLastPerformance(userId).then(setPrev)
    getBestE1rms(userId).then((m) => {
      bestE1.current = m || {}
    })
    getFormResets(userId).then((m) => setResets(m || {}))
    getBestLifts(userId).then((m) => setBestLifts(m || {}))
    getExerciseSettings(userId).then((m) => setExSettings(m || {}))
    listExercises().then(({ data }) => {
      if (data?.length) setExLib(new Map(data.map((e) => [e.name, e])))
    })
  }, [userId])

  // Perzistence draftu — kdykoli se trénink změní, ulož ho (přežije refresh).
  // Dřív tu byla pojistka `restored.current`: dokud obnova běžela v efektu,
  // hrozilo, že tenhle efekt stihne dřív a prázdným stavem draft smaže.
  // Obnova se teď děje už při prvním renderu, takže závod neexistuje.
  useEffect(() => {
    if (!userId) return
    if (exercises.length === 0) {
      clearDraft(userId)
      return
    }
    saveDraft(userId, { name, exercises, started_at: startedAt.current, accent, source, baseline, rank_ups: rankUps })
  }, [userId, name, exercises, accent, source, baseline, rankUps])

  function readLifts() {
    try {
      return JSON.parse(localStorage.getItem(`gymrat_lifts_${user.id}`)) || {}
    } catch {
      return {}
    }
  }

  // Nejlepší odhad 1RM z minulého tréninku (baseline pro efekt rekordu, když
  // chybí all-time historie — typicky v API režimu při prvním načtení).
  function bestPrevE1rm(name) {
    const sets = prev[name]?.sets || []
    return sets.reduce((m, s) => Math.max(m, epley1RM(s.weight, s.reps)), 0)
  }

  // Form reset u cviku změnil, odkud se počítá → Previous i rekordní baseline
  // se musí načíst znovu, jinak by obrazovka dál nabízela stará čísla.
  function onResetChange(name, iso) {
    setResets((m) => {
      const next = { ...m }
      if (iso) next[name] = iso
      else delete next[name]
      return next
    })
    prDone.current.delete(name)
    getLastPerformance(user.id).then(setPrev)
    getBestE1rms(user.id).then((m) => {
      bestE1.current = m || {}
    })
  }

  function addExercise(ex) {
    setExercises((list) => [
      ...list,
      { exercise_id: ex.id, name: ex.name, muscle_group: ex.muscle_group, sets: [emptySet()] },
    ])
    setPickerOpen(false)
  }
  function removeExercise(i) {
    setExercises((list) => {
      const next = list.filter((_, idx) => idx !== i)
      // Odebraný cvik nesmí nechat viset „superset s dalším" na předchozím,
      // pokud už žádný další není.
      if (next.length && next[next.length - 1]) delete next[next.length - 1].supersetWithNext
      return next
    })
  }
  // Přesune cvik nahoru/dolů (dir = -1 / +1).
  function moveExercise(i, dir) {
    setExercises((list) => {
      const j = i + dir
      if (j < 0 || j >= list.length) return list
      const copy = [...list]
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
      // Poslední cvik nemá s čím superset tvořit.
      const last = copy.length - 1
      if (copy[last].supersetWithNext) copy[last] = { ...copy[last], supersetWithNext: undefined }
      return copy
    })
  }
  // Přepne cvik mezi obouručním a jednoručním. Zapnutí ke každé sérii přidá
  // druhou stranu (váhu převezme, opáčka ne — ty se zapisují zvlášť).
  // Vypnutí nechá levou stranu jako obyčejnou sérii a pravou zahodí, jen
  // když v ní nic není — vyplněná čísla se nikdy tiše neztratí.
  function toggleUnilateral(i) {
    setExercises((list) =>
      list.map((ex, idx) => {
        if (idx !== i) return ex
        if (!ex.unilateral) {
          const sets = ex.sets.flatMap((s) => [
            { ...s, side: 'L' },
            { ...emptySet(), weight: s.weight, target: s.target, side: 'R' },
          ])
          return { ...ex, unilateral: true, sets: sets.length ? sets : sidePair() }
        }
        const sets = ex.sets
          .filter((s) => s.side !== 'R' || hasNumbers(s))
          .map((s) => {
            const copy = { ...s }
            delete copy.side
            return copy
          })
        const copy = { ...ex, sets: sets.length ? sets : [emptySet()] }
        delete copy.unilateral
        return copy
      })
    )
  }

  // Uloží dnešní složení tréninku zpátky tam, odkud přišel: pořadí,
  // jednoruční cviky, přidané i vyhozené cviky. Příště se den otevře takhle.
  async function saveLayout() {
    if (!source) return false
    if (exercises.length === 0) return false
    setSavingLayout(true)
    try {
      if (source.kind === 'split') {
        const { data: split, error } = await getSplit(user.id, source.splitId)
        if (error || !split) throw new Error(error?.message || 'split not found')
        if (!split.days.some((d) => d.id === source.dayId)) throw new Error('day not found in the split')
        const days = split.days.map((d) =>
          d.id !== source.dayId ? d : { ...d, exercises: planFromWorkout(exercises, d.exercises) }
        )
        const { error: e2 } = await saveSplit(user.id, { ...split, days })
        if (e2) throw new Error(e2.message)
      } else {
        // Vestavěná rutina žije v kódu — do telefonu jde celé dnešní složení
        // a seznam cviků, které uživatel vyhodil (viz backend withRoutineLayout).
        const removed = (baseline || [])
          .map((e) => e.name)
          .filter((n) => !exercises.some((e) => e.name === n))
        saveRoutineLayout(user.id, source.routineId, planFromWorkout(exercises, []), removed)
      }
      setBaseline(exercises.map((e) => ({ name: e.name, unilateral: !!e.unilateral })))
      setLayoutSaved(true)
      haptic('success')
      setTimeout(() => setLayoutSaved(false), 1800)
      return true
    } catch (e) {
      setNotice(`Couldn't update ${source.label}: ${e.message || 'try again'}`)
      return false
    } finally {
      setSavingLayout(false)
    }
  }

  function addSet(i) {
    setExercises((list) =>
      list.map((ex, idx) => {
        if (idx !== i) return ex
        if (ex.unilateral) {
          // Nová dvojice podědí čísla z poslední série své strany.
          const seed = (side) => {
            const l = [...ex.sets].reverse().find((s) => s.side === side)
            return l ? { weight: l.weight, reps: l.reps } : {}
          }
          return {
            ...ex,
            sets: [
              ...ex.sets,
              { ...emptySet(), ...seed('L'), side: 'L' },
              { ...emptySet(), ...seed('R'), side: 'R' },
            ],
          }
        }
        // Nová série podědí váhu/opáčka z poslední (rychlejší zadávání).
        const last = ex.sets[ex.sets.length - 1]
        const seed = last
          ? { ...emptySet(), weight: last.weight, reps: last.reps }
          : emptySet()
        return { ...ex, sets: [...ex.sets, seed] }
      })
    )
  }
  function updateSet(i, j, field, value) {
    setExercises((list) =>
      list.map((ex, idx) =>
        idx !== i
          ? ex
          : { ...ex, sets: ex.sets.map((s, k) => (k === j ? { ...s, [field]: value } : s)) }
      )
    )
  }
  function removeSet(i, j) {
    setExercises((list) =>
      list.map((ex, idx) =>
        idx !== i ? ex : { ...ex, sets: ex.sets.filter((_, k) => k !== j) }
      )
    )
  }
  // Rozcvičovací série na začátek (za případné dřívější rozcvičky).
  function addWarmup(i) {
    setExercises((list) =>
      list.map((ex, idx) => {
        if (idx !== i) return ex
        const at = ex.sets.filter((s) => s.is_warmup).length
        const fresh = (ex.unilateral ? sidePair() : [emptySet()]).map((s) => ({ ...s, is_warmup: true }))
        const warm = ex.sets.filter((s) => s.is_warmup)
        return { ...ex, sets: at ? [...warm, ...fresh, ...ex.sets.filter((s) => !s.is_warmup)] : [...fresh, ...ex.sets] }
      })
    )
  }
  function toggleSuperset(i) {
    setExercises((list) =>
      list.map((ex, idx) => (idx !== i ? ex : { ...ex, supersetWithNext: ex.supersetWithNext ? undefined : true }))
    )
  }
  function askRemove(i) {
    if (exercises[i].sets.some(hasNumbers)) setAskRemoveEx(i)
    else removeExercise(i)
  }
  function updateNote(i, value) {
    setExercises((list) => list.map((ex, idx) => (idx === i ? { ...ex, note: value } : ex)))
  }

  // Předvyplní sérii hodnotami z minulého tréninku (tap na "Previous").
  function fillFromPrev(i, j, prevSet) {
    if (!prevSet) return
    setExercises((list) =>
      list.map((ex, idx) =>
        idx !== i
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, k) =>
                k === j ? { ...s, weight: String(prevSet.weight), reps: String(prevSet.reps) } : s
              ),
            }
      )
    )
  }

  // Aplikuje návrh progresivního přetížení — u prázdných pracovních sérií
  // předvyplní zátěž a nastaví cílová opakování (placeholder). Co už uživatel
  // zadal, nechá být.
  function applySuggestion(i, suggestion) {
    if (!suggestion) return
    setExercises((list) =>
      list.map((ex, idx) =>
        idx !== i
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) =>
                s.is_warmup
                  ? s
                  : {
                      ...s,
                      // Horní hranice padla teď → nová váha platí i pro další
                      // série, kam se předvyplnila ta stará.
                      weight:
                        s.weight === '' || (suggestion.hitNow && !s.done && s.reps === '')
                          ? String(suggestion.weight)
                          : s.weight,
                      target: s.reps === '' ? String(suggestion.reps) : s.target,
                    }
              ),
            }
      )
    )
  }

  // Návrh k cviku: padla dnes horní hranice rozsahu → hned řekni „přidej
  // váhu", jinak se vychází z minula. Když už je dnes na tyči víc, než návrh
  // radí, mlčí.
  function suggestionFor(ex) {
    const range =
      ex.rep_range || ex.sets.map((s) => s.target).find((t) => { const r = parseRepRange(t); return r && r.lo < r.hi })
    const today = heaviestSet(ex.sets.filter((s) => s.done))
    const top = parseRepRange(range)
    if (today && top && today.reps >= top.hi) {
      return {
        ...suggestProgression({ sets: [today] }, range),
        hitNow: true,
        nextTime: ex.sets.every((s) => s.done),
      }
    }
    const fromLast = suggestProgression(prev[ex.name], range)
    return fromLast && today && today.weight > fromLast.weight ? null : fromLast
  }

  // ---- Ranky cviků ----
  // Cvik z knihovny (kvůli vybavení); vlastní cvik, který tam není, se bere
  // jako volná váha.
  const libEx = (ex) => exLib.get(ex.name) || { name: ex.name, equipment: 'barbell', muscle_group: ex.muscle_group }
  // Nejtěžší pracovní série dneška (odškrtnutá, s opakováními), kromě
  // série `skip` = [i, j].
  function todayBest(ex, skip) {
    let m = 0
    ex.sets.forEach((s, k) => {
      if (skip && skip[1] === k) return
      if (s.done && !s.is_warmup && Number(s.reps) > 0) m = Math.max(m, Number(s.weight) || 0)
    })
    return m
  }
  const rankFor = (ex, extraBest = 0) =>
    rankInfo(libEx(ex), exSettings[ex.name], Math.max(Number(bestLifts[ex.name]) || 0, todayBest(ex), extraBest))

  // Odškrtnutá série překročila práh dalšího ranku → oslava hned teď, ne
  // až po tréninku. Slaví se jen cviky, které už mají historii — první
  // zápis cviku rank jen tiše přidělí (jinak by první trénink v appce
  // byl jedna oslava za druhou).
  function checkRankUp(i, j, weight) {
    const ex = exercises[i]
    const prior = Math.max(Number(bestLifts[ex.name]) || 0, todayBest(ex, [i, j]))
    if (!(Number(bestLifts[ex.name]) > 0)) return
    const before = rankInfo(libEx(ex), exSettings[ex.name], prior)
    const after = rankInfo(libEx(ex), exSettings[ex.name], Math.max(prior, weight))
    if (!before.progress || !after.progress) return
    if (after.progress.index <= before.progress.index) return
    const already = rankUps.filter((u) => u.exercise === ex.name).reduce((m, u) => Math.max(m, u.index), -1)
    if (after.progress.index <= already) return
    const up = {
      exercise: ex.name,
      index: after.progress.index,
      from: before.progress.rank,
      to: after.progress.rank,
      weight,
      next: after.progress.next,
      at: Date.now(),
    }
    setRankUps((list) => [...list, up])
    setCelebrate(up)
  }

  async function saveStack(ex, setting) {
    setExSettings((m) => ({ ...m, [ex.name]: setting }))
    setStackFor(null)
    await saveExerciseSetting(user.id, ex.name, setting)
  }

  // "The Check Moment" — odškrtnutí série.
  // p = minulý výkon téhle série, row = řádek na obrazovce.
  function toggleDone(i, j, p, row) {
    if (exercises[i].sets[j].done) {
      updateSet(i, j, 'done', false)
      return
    }
    const set = commitSet(exercises[i].sets[j], p)
    if (!set) {
      // Bez opakování není co uložit: místo falešné zelené fajfky rovnou
      // klávesnice v políčku opakování.
      haptic('tap')
      row?.querySelector('[data-reps]')?.focus()
      return
    }
    setExercises((list) =>
      list.map((ex, idx) => (idx !== i ? ex : { ...ex, sets: ex.sets.map((s, k) => (k === j ? set : s)) }))
    )

    // Poslední neodškrtnutá série cviku = cvik hotový → výraznější „hotovo".
    // Jinak střední cuknutí, které je cítit i přes rukavici.
    const exerciseDone = exercises[i].sets.every((s, k) => k === j || s.done)
    haptic(exerciseDone ? 'success' : 'medium')
    if (row) keepRow.current = { el: row, top: row.getBoundingClientRect().top }
    setLastTicked(i)
    if (restAfter(exercises, i, j)) setRest(startRest())

    // Nový rank u cviku? (pracovní série s opakováními)
    if (!set.is_warmup && Number(set.reps) > 0 && Number(set.weight) > 0) {
      checkRankUp(i, j, Number(set.weight))
    }

    // Osobní rekord? Měří se ODHADEM 1RM (Epley), ne holou zátěží — stejně
    // jako rekordy při ukládání tréninku. Dřív se tu porovnávala jen váha,
    // takže přidané opakování při stejné zátěži rekord neudělalo, i když jde
    // o silnější výkon (60 × 8 je víc než 60 × 7) a do uložených PR se počítal.
    // Blikne jen když známe baseline (> 0) — ne u prvního zápisu cviku.
    const w = Number(set.weight)
    const reps = Number(set.reps)
    if (!set.is_warmup && w > 0 && reps > 0) {
      const name = exercises[i].name
      const e1rm = epley1RM(w, reps)
      const base =
        Number(bestE1.current[name]) ||
        epley1RM(Number(readLifts()[name]) || 0, 1) ||
        bestPrevE1rm(name)
      if (base > 0 && e1rm > base && !prDone.current.has(name)) {
        prDone.current.add(name)
        setPr(name)
        haptic('success')
        setTimeout(() => setPr(null), 1300)
      }
    }
  }

  async function saveAsRoutine() {
    const exs = exercises
      .filter((ex) => ex.exercise_id)
      .map((ex) => ({
        exercise_id: ex.exercise_id,
        name: ex.name,
        muscle_group: ex.muscle_group,
        sets: workSetCount(ex),
        // Rozsah a L/R s sebou, jinak by rutina příště neuměla poradit přidání váhy.
        ...(ex.rep_range ? { reps: ex.rep_range } : {}),
        ...(ex.unilateral ? { unilateral: true } : {}),
      }))
    if (exs.length === 0) return
    await saveRoutine(user.id, { name, exercises: exs })
    setSavedRoutine(true)
    setTimeout(() => setSavedRoutine(false), 1800)
  }

  // layoutDecided: dotaz na uložení dne už padl (nebo se uložil) — neptat znovu.
  // unticked: 'save' | 'drop' = co se sériemi s čísly, ale bez fajfky.
  async function finish({ layoutDecided = false, unticked = null } = {}) {
    const open = openSets(exercises)
    if (open.blank) {
      setNotice(`${open.blank.name}, set ${open.blank.set} is ticked but has no reps. Add them or untick it.`)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (open.unticked > 0 && !unticked) {
      setAskUnticked(open.unticked)
      return
    }
    const payload = exercises
      .map((ex) => ({
        exercise_id: ex.exercise_id,
        name: ex.name,
        note: (ex.note || '').trim() || undefined,
        // Série bez opakování se neodcvičila — jen v ní zůstala předvyplněná
        // váha z návrhu progrese. Dřív se ukládala a počítala jako rekord
        // váhy (milník splněný vahou, která se nikdy nezvedla).
        sets: ex.sets
          .filter((s) => hasReps(s) && (s.done || unticked !== 'drop'))
          .map((s) => ({
            reps: Math.round(Number(s.reps)) || 0,
            weight: Number(s.weight) || 0,
            rir: s.rir === '' ? null : Number(s.rir),
            is_warmup: s.is_warmup,
            ...(s.side ? { side: s.side } : {}),
          })),
      }))
      .filter((ex) => ex.sets.length > 0)

    if (payload.length === 0) {
      setNotice('Add at least one set with reps before you finish.')
      return
    }

    // Přidal/vyhodil/přeskládal cviky a neuložil to do splitu → zeptat se.
    // Dřív se změna bez ručního ťuknutí na „Save…" tiše zahodila a příští
    // trénink začal se starým seznamem.
    if (!layoutDecided && layoutChanged) {
      setAskUpdate({ unticked })
      return
    }

    setNotice('')
    setSaving(true)
    let data, error
    try {
      ;({ data, error } = await saveWorkout(user.id, {
        name,
        started_at: startedAt.current,
        exercises: payload,
      }))
    } catch (e) {
      // Bez try/finally zůstalo tlačítko navždy na „Saving…" (třeba plné
      // úložiště při zápisu do fronty). Draft je pořád uložený.
      error = { message: e?.message || 'unexpected error' }
    } finally {
      setSaving(false)
    }
    if (error) {
      setNotice(`Couldn't save: ${error.message}`)
      return
    }
    clearDraft(user.id)
    setResult(data)

    // Rozbor: porovná právě odcvičený trénink se starší historií.
    // Načítáme až tady, ať to nezdržuje samotné uložení; kdyby to selhalo,
    // odměnová obrazovka se prostě ukáže bez rozboru.
    try {
      const { data: all } = await listWorkouts(user.id)
      const savedId = data?.workout?.id
      const past = (all || []).filter((w) => w.id !== savedId)
      setReview(buildReview({ id: savedId, name, exercises: payload }, past))
    } catch {
      /* rozbor je bonus, ne nutnost */
    }
  }

  function cancel() {
    // Rozdělaný trénink nezahazujeme bez zeptání — ale ptáme se v appce.
    if (exercises.length > 0) {
      setAskDiscard(true)
      return
    }
    discard()
  }

  function discard() {
    clearDraft(user.id)
    navigate('/dashboard')
  }

  // Narolování získaného XP na odměnové obrazovce (hook volán vždy).
  const xpShown = useCountUp(result?.xp?.total ?? 0, 1100)

  // ---- Rank-up oslava ----
  // Jde PŘED souhrn, ne MÍSTO něj: dřív se po postupu na nový rank rovnou
  // odcházelo na rozcestník, takže zrovna po nejlepším tréninku člověk
  // neviděl, kde přidal ani rozbor. Zavřením oslavy se pokračuje dál.
  // Celá ceremonie jen při změně TIERU (6× za hru). Posun o divizi ukáže
  // souhrn jedním řádkem — jinak by oslava zevšedněla.
  const tierUp =
    result && result.rankedUp && result.rankBefore && result.rankAfter.tier !== result.rankBefore.tier
  if (tierUp && !rankSeen) {
    return (
      <RankUpOverlay
        rank={result.rankAfter}
        from={result.rankBefore}
        xp={result.xp?.total ?? 0}
        totalXp={profile ? (profile.total_xp ?? 0) + (result.xp?.total ?? 0) : null}
        closeLabel="See your session"
        onClose={() => setRankSeen(true)}
      />
    )
  }

  // ---- Souhrn po dokončení ----
  // Ne jedna dlouhá stránka, ale tři obrazovky za sebou, každá o jedné věci:
  // odměna → opakování → váha. Celý rozbor je v historii tréninku. Ťuknutím se jde dál. Všechno je to
  // na jedné hromadě nečitelné a to hlavní (kolik jsi přidal) zapadne.
  if (result) {
    const xpTotal = result.xp?.total ?? 0
    const rankAfterInfo = profile ? getRank((profile.total_xp ?? 0) + xpTotal) : null
    const last = SUMMARY_STAGES - 1
    const next = () => setStage((n) => Math.min(last, n + 1))

    return (
      <div
        onClick={stage < last ? next : undefined}
        /* min-h-full je jen výška rodiče — krátké kroky (samotný nadpis
           a dva řádky) by se tím lepily nahoru. Výška displeje je to,
           proti čemu se má centrovat. */
        className={`relative mx-auto flex min-h-[85vh] max-w-md flex-col justify-center p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center ${
          stage < last ? 'cursor-pointer' : ''
        }`}
      >
        {/* Barva dne drží i na souhrnu — trénink končí tam, kde začal. */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[60vh]"
          style={{
            background: `radial-gradient(120% 100% at 50% 0%, ${routineTint(tint, 0.1)}, transparent 72%)`,
          }}
        />

        {/* key = při každém kroku se obsah přehraje znovu (jinak by jen skočil) */}
        <div key={stage} className="animate-fade-up">
          {stage === 0 && (
            <>
              <div className="flex justify-center">
                <Gl name="celebrate" size={72} motion="burst" />
              </div>
              {rankAfterInfo && (
                /* Název ranku si RankBadge ve velikosti "lg" vypisuje sám. */
                <div className="mt-4 flex flex-col items-center animate-rise" style={{ animationDelay: '0.1s' }}>
                  <RankBadge rank={rankAfterInfo.current} size="lg" />
                </div>
              )}

              <p
                className="mt-5 text-5xl font-black text-gold tabular-nums animate-rise"
                style={{ animationDelay: '0.2s' }}
              >
                +{xpShown} XP
              </p>

              {/* Nová divize v rámci tieru — krátké oznámení, ne ceremonie */}
              {result.rankedUp && result.rankBefore && result.rankAfter.tier === result.rankBefore.tier && (
                <p
                  className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold animate-rise"
                  style={{
                    animationDelay: '0.35s',
                    color: result.rankAfter.color,
                    borderColor: `${result.rankAfter.color}66`,
                    background: `${result.rankAfter.color}14`,
                  }}
                >
                  <RankBadge rank={result.rankAfter} size={22} emblemOnly glow={false} />
                  Division up · {result.rankBefore.name} → {result.rankAfter.name}
                </p>
              )}

              {/* Povýšení ranků u cviků v tomhle tréninku (nejvýš tři řádky). */}
              {rankUps.length > 0 && (
                <div className="mt-4 space-y-2 text-left animate-rise" style={{ animationDelay: '0.45s' }}>
                  {latestRankUps(rankUps)
                    .slice(0, 3)
                    .map((u) => (
                      <div
                        key={u.exercise}
                        className="flex items-center gap-3 rounded-xl border px-3 py-2"
                        style={{ borderColor: `${u.to.color}44`, background: `${u.to.color}10` }}
                      >
                        <ExRankBadge rank={u.to} size={34} />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Rank up</p>
                          <p className="truncate text-sm font-bold text-white">
                            {u.exercise} · <span style={{ color: u.to.color }}>{u.to.name}</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  {latestRankUps(rankUps).length > 3 && (
                    <p className="text-center text-xs text-gray-500">
                      +{latestRankUps(rankUps).length - 3} more rank ups
                    </p>
                  )}
                </div>
              )}

              {rankAfterInfo && (
                <div className="mt-4 animate-fade-up" style={{ animationDelay: '0.3s' }}>
                  <XpProgressBar rankInfo={rankAfterInfo} />
                </div>
              )}

              <ul className="stagger mt-5 space-y-1.5 text-left">
                {result.xp.breakdown.map((e) => (
                  <li key={e.reason} className="flex justify-between text-sm">
                    <span className="text-gray-400">{XP_LABELS[e.reason] || e.reason}</span>
                    <span className="font-semibold text-white tabular-nums">+{e.amount}</span>
                  </li>
                ))}
              </ul>

              {result.queued && (
                /* Server nejel — trénink čeká v telefonu. XP je zatím odhad,
                   skutečné spočítá server po odeslání (série, rekordy). */
                <p className="mt-4 rounded-xl border border-line bg-card px-3 py-2 text-left text-xs text-gray-400">
                  Saved on your phone. The server is offline right now — this
                  workout uploads by itself once it's back, and XP gets confirmed then.
                </p>
              )}

              {result.prCount > 0 && (
                <p className="mt-4 text-sm text-pr animate-pop" style={{ animationDelay: '0.6s' }}>
                  <Gl name="trophy" size={16} /> Personal record: {result.prCount}×
                </p>
              )}
            </>
          )}

          {stage === 1 && (
            <GainStage
              title="Reps"
              subtitle="Where you got more out of the same weight"
              color={REPS_COLOR}
              items={review?.added?.reps || []}
              unit=""
              empty="No extra reps this time — the weights held."
            />
          )}

          {stage === 2 && (
            <GainStage
              title="Weight"
              subtitle="Where the bar got heavier"
              color={WEIGHT_COLOR}
              items={review?.added?.weight || []}
              unit=" kg"
              empty="No heavier lifts this time — reps first, load later."
            />
          )}

          {stage === last && (
            <>
              <div className="mt-8 space-y-3">
                <button onClick={() => navigate('/dashboard')} className="btn-primary w-full">
                  Back to overview
                </button>
                <button
                  onClick={() => navigate('/history')}
                  className="tap w-full rounded-xl border border-line py-3 text-gray-300 transition-colors hover:border-accent/40 hover:text-white"
                >
                  View history
                </button>
              </div>
            </>
          )}
        </div>

        {/* Kolikátá obrazovka ze tří + pobídka ťuknout dál. */}
        <div className="mt-8 flex flex-col items-center gap-3">
          <div className="flex gap-1.5">
            {Array.from({ length: SUMMARY_STAGES }, (_, i) => (
              <span
                key={i}
                className="h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: i === stage ? 18 : 6,
                  background: i === stage ? routineTint(tint, 0.95) : 'rgb(255 255 255 / 0.2)',
                }}
              />
            ))}
          </div>
          {stage < last && <p className="text-xs text-gray-500">tap to continue</p>}
        </div>
      </div>
    )
  }

  const totalSets = exercises.reduce((n, ex) => n + ex.sets.length, 0)
  const doneSets = exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.done).length, 0)
  // Liší se dnešní trénink od plánu (pořadí, jednoruční, přidané nebo
  // vyhozené cviky)? Jen pak nabídneme uložení do splitu.
  const layoutChanged = !!source && !!baseline && exercises.length > 0 && layoutKey(exercises) !== layoutKey(baseline)
  // Série, do kterých už někdo něco napsal (i bez odškrtnutí) — o ty se
  // při zahození přijde taky.
  const filledSets = exercises.reduce(
    (n, ex) =>
      n + ex.sets.filter((s) => s.done || String(s.reps).trim() || String(s.weight).trim()).length,
    0
  )

  // Supersety: souvislé běhy cviků spojených `supersetWithNext`. Pro každý
  // index spočítáme, jestli je ve skupině, písmeno skupiny (A/B/…) a pozici.
  const ssInfo = []
  {
    let group = 0
    let i = 0
    while (i < exercises.length) {
      let j = i
      while (exercises[j]?.supersetWithNext && j + 1 < exercises.length) j++
      if (j > i) {
        group++
        const letter = String.fromCharCode(64 + group)
        for (let k = i; k <= j; k++) {
          ssInfo[k] = { inGroup: true, letter, pos: k - i + 1, first: k === i, last: k === j }
        }
      } else {
        ssInfo[i] = { inGroup: false }
      }
      i = j + 1
    }
  }

  const onNow = nextOpenSet(exercises) // série na řadě (superset střídá cviky)

  // ---- Hlavní obrazovka tréninku ----
  return (
    <div
      // Pod lištou pauzy musí zůstat vidět „Finish workout" — proto víc místa dole.
      // Bez spodní lišty: odsazení nad proužek iPhonu si obrazovka dělá sama.
      className={`relative mx-auto max-w-md p-5 ${
        rest ? 'pb-[calc(8rem+env(safe-area-inset-bottom))]' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]'
      }`}
      style={{
        // Barvu dne rozešleme jednou; karty cviků si ji vezmou přes .card-day.
        '--day-line': routineTint(tint, 0.3),
        '--day-wash': routineTint(tint, 0.05),
        '--day-edge': routineTint(tint, 0.55),
      }}
    >
      {/* Barva dne. Obrazovka tréninku byla jinak úplně černá a nedalo se
          poznat, jestli zrovna válíš Upper nebo Lower. Je to jen záře shora
          přes celý displej — fixed, ať nesjíždí s dlouhým seznamem cviků —
          a pár tenkých linek níž. Záměrně slabé: má to obrazovku naladit,
          ne ji přebarvit. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[60vh]"
        style={{
          background: `radial-gradient(120% 100% at 50% 0%, ${routineTint(tint, 0.1)}, transparent 72%)`,
        }}
      />
      {/* PERSONAL RECORD efekt */}
      {pr && (
        <div className="pointer-events-none fixed inset-x-0 top-1/3 z-50 flex justify-center">
          <div className="animate-pr text-center">
            <p
              className="text-3xl font-black text-white"
              style={{ textShadow: '0 0 20px rgb(var(--color-pr)), 0 0 40px rgb(var(--color-pr) / 0.67)' }}
            >
              PERSONAL RECORD
            </p>
            <p className="text-sm font-semibold text-pr">
              {pr} <Gl name="trophy" size={18} motion="breathe" />
            </p>
          </div>
        </div>
      )}

      {/* Herní HUD — rank, XP postup, streak a živý časovač */}
      {/* Lišta při tréninku: jen čas. Rank a XP sem nepatří — při sérii
          nezajímají a odměna má větší váhu, když přijde až na konci. */}
      {/* Horní lišta: Cancel · čas · Finish. Finish byl jen pod posledním
          cvikem — u dlouhého tréninku se k němu muselo dlouho rolovat.
          Nahoře je vždy po ruce (jako v Hevy/Strong) a lišta je sticky,
          ne fixed, takže nemá vlastní transform a modály pod ní sedí. */}
      <div
        className="sticky top-[env(safe-area-inset-top)] z-10 -mx-5 mb-4 border-b bg-bg/95 px-5 pt-2 backdrop-blur"
        style={{
          borderColor: routineTint(tint, 0.35),
          backgroundImage: `linear-gradient(180deg, ${routineTint(tint, 0.16)}, transparent)`,
        }}
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pb-2">
          <button
            onClick={cancel}
            disabled={saving}
            className="tap justify-self-start rounded-full px-1 py-2 text-sm font-medium text-gray-400"
          >
            Cancel
          </button>
          <span
            className="flex items-center gap-1.5 font-mono text-lg font-bold tabular-nums"
            style={{ color: routineTint(tint, 0.95) }}
          >
            <ClockIcon size={16} /> <ElapsedClock startedAt={startedAt.current} />
          </span>
          {exercises.length > 0 ? (
            <button
              onClick={() => finish()}
              disabled={saving}
              className="tap justify-self-end rounded-full px-4 py-2 text-sm font-bold text-bg disabled:opacity-60"
              style={{ background: 'rgb(var(--color-success))' }}
            >
              {saving ? 'Saving…' : 'Finish'}
            </button>
          ) : (
            <span />
          )}
        </div>
        {/* Postup sérií — celý trénink jedním pohledem. */}
        {totalSets > 0 && (
          <div className="-mx-5 h-0.5 bg-white/5">
            <div
              className="h-full transition-[width] duration-500 ease-out"
              style={{
                width: `${(doneSets / totalSets) * 100}%`,
                background: 'rgb(var(--color-success))',
                boxShadow: '0 0 8px rgb(var(--color-success) / 0.6)',
              }}
            />
          </div>
        )}
      </div>

      <header className="mb-1 flex items-center gap-3">
        {/* Svislý proužek v barvě dne — drobnost, ale hned je vidět,
            že tenhle trénink je „ten modrý" nebo „ten červený". */}
        <span
          aria-hidden
          className="h-9 w-1 shrink-0 rounded-full"
          style={{ background: routineTint(tint, 0.9), boxShadow: `0 0 12px ${routineTint(tint, 0.6)}` }}
        />
        <input
          className="w-full bg-transparent text-[1.75rem] font-black leading-tight tracking-tight text-white outline-none"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Workout name"
        />
      </header>

      {/* Hláška místo systémového alertu */}
      {notice && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-line bg-card p-3 animate-fade-up">
          <p className="flex-1 text-sm text-accent">{notice}</p>
          <button
            onClick={() => setNotice('')}
            className="shrink-0 text-xs text-gray-500 active:scale-95"
          >
            dismiss
          </button>
        </div>
      )}

      {/* Během ukládání nejde nic měnit. Odesílá se snímek z okamžiku
          kliknutí a po uložení se draft maže — série dopsané mezitím (uložení
          může při cold startu serveru trvat i minutu) by tiše zmizely. */}
      {saving && <div className="fixed inset-0 z-40" aria-hidden="true" />}

      {stackFor && (
        <StackSheet
          exercise={stackFor}
          setting={exSettings[stackFor.name]}
          suggested={ownerStackHint(user, stackFor.name)}
          onSave={(setting) => saveStack(stackFor, setting)}
          onClose={() => setStackFor(null)}
        />
      )}
      {celebrate && (
        <RankSafe key={celebrate.at}>
          <RankUpCelebration up={celebrate} onDone={() => setCelebrate(null)} />
        </RankSafe>
      )}

      {/* Vyplněné série bez fajfky — neukládat ani nezahazovat potichu. */}
      {askUnticked > 0 && (
        <ConfirmSheet
          title={askUnticked === 1 ? '1 set isn’t ticked' : `${askUnticked} sets aren’t ticked`}
          note="They have reps filled in. Did you do them?"
          confirmLabel="Save them"
          cancelLabel="Leave out"
          danger={false}
          onConfirm={() => {
            setAskUnticked(0)
            finish({ unticked: 'save' })
          }}
          onCancel={() => {
            setAskUnticked(0)
            finish({ unticked: 'drop' })
          }}
          onDismiss={() => setAskUnticked(0)}
        />
      )}

      {/* Dokončení se změněným složením dne — uložit do splitu? */}
      {askUpdate && (
        <ConfirmSheet
          title={`Update ${name} for next time?`}
          note={layoutDiffText(exercises, baseline)}
          confirmLabel={savingLayout ? 'Saving…' : 'Update & finish'}
          cancelLabel="Just finish"
          danger={false}
          onConfirm={async () => {
            if (savingLayout) return
            const ok = await saveLayout()
            setAskUpdate(null)
            if (ok) finish({ layoutDecided: true, unticked: askUpdate.unticked })
          }}
          onCancel={() => {
            setAskUpdate(null)
            finish({ layoutDecided: true, unticked: askUpdate.unticked })
          }}
          onDismiss={() => setAskUpdate(null)}
        />
      )}

      {/* Potvrzení zahození — vlastní list místo confirm() */}
      {askDiscard && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up">
          <div className="card w-full max-w-md p-5">
            <p className="font-bold text-white">Discard this workout?</p>
            <p className="mt-1 text-sm text-gray-400">
              {/* Počítáme i série, které má uživatel jen vyplněné a ještě
                  neodškrtnuté — přijde o ně stejně, takže mlčet o nich by
                  u nevratné akce byla lež. */}
              {filledSets > 0
                ? `${filledSets} ${filledSets === 1 ? 'set' : 'sets'} with numbers in them will be lost.`
                : 'Nothing has been filled in yet.'}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={discard}
                className="flex-1 rounded-2xl py-3 font-bold text-bg"
                style={{ background: 'rgb(var(--color-danger))' }}
              >
                Discard
              </button>
              <button
                onClick={() => setAskDiscard(false)}
                className="flex-1 rounded-2xl border border-line py-3 font-semibold text-gray-200 active:scale-[0.97]"
              >
                Keep training
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Souhrn postupu */}
      {exercises.length > 0 && (
        <p className="mb-4 pl-4 text-sm text-gray-400">
          {exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'} ·{' '}
          <span className="font-semibold text-white tabular-nums">{doneSets}</span>
          <span className="tabular-nums">/{totalSets}</span> sets
        </p>
      )}

      <div className="space-y-4">
        {/* Cviky */}
        {exercises.map((ex, i) => {
          const prevSets = prev[ex.name]?.sets || []
          const suggestion = suggestionFor(ex)
          const gi = ssInfo[i] || {}
          const exDone = ex.sets.filter((s) => s.done).length
          // Hotový cvik se na první pohled odliší — zelený okraj a jemná záře.
          // Při rychlém pohledu mezi sériemi je hned jasné, co ještě zbývá.
          const complete = ex.sets.length > 0 && exDone === ex.sets.length
          // Série „na řadě" (v supersetu se cviky střídají).
          const nowSet = onNow?.i === i ? onNow.j : -1
          const collapsed = complete && lastTicked !== i && !expanded[ex.name]
          if (collapsed) {
            const top = heaviestSet(ex.sets)
            return (
              <button
                key={i}
                type="button"
                onClick={() => setExpanded((m) => ({ ...m, [ex.name]: true }))}
                aria-expanded="false"
                className="card tap flex w-full items-center gap-3 py-3 text-left"
                style={{ borderColor: 'rgb(var(--color-success) / 0.35)' }}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                  <CheckIcon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-white">{ex.name}</span>
                  <span className="block truncate text-xs text-gray-400 tabular-nums">
                    {ex.sets.length} {ex.sets.length === 1 ? 'set' : 'sets'}
                    {top ? ` · ${top.weight ? `${top.weight} kg` : 'Bodyweight'} × ${top.reps}` : ''}
                    {suggestion?.nextTime ? ` · next time ${suggestion.weight} kg` : ''}
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 rotate-90 text-gray-500" />
              </button>
            )
          }
          return (
            <section
              key={i}
              className="card card-day space-y-3 transition-[border-color,box-shadow] duration-300"
              style={{
                ...(gi.inGroup
                  ? {
                      // Superset drží pohromadě silnější linkou — taky v barvě dne.
                      borderColor: routineTint(tint, 0.55),
                      borderLeftWidth: 3,
                      borderLeftColor: routineTint(tint, 0.9),
                      marginTop: gi.first ? undefined : -8, // spojit karty ve skupině
                    }
                  : null),
                ...(complete
                  ? {
                      borderColor: 'rgb(var(--color-success) / 0.45)',
                      boxShadow:
                        '0 0 0 1px rgb(var(--color-success) / 0.12), 0 12px 32px -18px rgb(var(--color-success) / 0.55)',
                    }
                  : null),
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  {gi.inGroup && (
                    <span className="mt-0.5 flex h-6 shrink-0 items-center rounded-md bg-accent/15 px-1.5 text-[0.7rem] font-black text-accent">
                      {gi.letter}
                      {gi.pos}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="mt-1 h-9 w-1 shrink-0 rounded-full"
                    style={{ background: MUSCLE_COLOR[ex.muscle_group] || routineTint(tint, 0.9) }}
                  />
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold leading-snug tracking-tight text-white">
                      {ex.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                      <span className={complete ? 'font-semibold text-success' : ''}>
                        {complete ? 'Done' : `${exDone}/${ex.sets.length} sets`}
                      </span>
                      {ex.unilateral && <span className="ml-1.5 font-semibold text-accent">· L / R</span>}
                      {resets[ex.name] && (
                        <span className="ml-1.5 text-accent">
                          · from {fmtDay(resets[ex.name])}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="-mr-1.5 flex shrink-0 items-center text-gray-500">
                  {/* Historie sérií u cviku (datum / váha / opáčka) + form reset */}
                  <button
                    onClick={() => setHistFor({ name: ex.name, setIdx: 0 })}
                    className="tap flex h-11 w-11 items-center justify-center rounded-lg"
                    aria-label="Set history"
                    title="History of each set — date, weight, reps"
                  >
                    <HistoryIcon size={18} />
                  </button>
                  {/* Přesun, rozcvička, superset, L/R a odebrání jsou v menu:
                      čtyři malé ikony vedle názvu se pletly a braly místo. */}
                  <button
                    onClick={() => setExMenu(i)}
                    className="tap flex h-11 w-11 items-center justify-center rounded-lg"
                    aria-label={`More for ${ex.name}`}
                  >
                    <MoreIcon size={20} />
                  </button>
                </div>
              </div>

              {/* Rank cviku — postup k dalšímu ranku. Ťuk rozbalí žebříček,
                  u stroje bez zásobníku otevře jeho nastavení. */}
              {(() => {
                const info = rankFor(ex)
                if (!info || info.kind === 'none') return null
                const open = ladderOpen === ex.name && info.ladder
                return (
                  <RankSafe>
                    <RankStrip
                      info={info}
                      onSetup={() => setStackFor(libEx(ex))}
                      onOpen={() => setLadderOpen((n) => (n === ex.name ? null : ex.name))}
                    />
                    {open && (
                      <div className="mt-1 rounded-xl border border-line px-1 pb-2 animate-fade-up">
                        <RankLadder ladder={info.ladder} best={Math.max(Number(bestLifts[ex.name]) || 0, todayBest(ex))} />
                        {info.kind === 'stack' || canEditStack(libEx(ex)) ? (
                          <button
                            type="button"
                            onClick={() => setStackFor(libEx(ex))}
                            className="mt-1 w-full py-1.5 text-center text-[11px] font-semibold text-gray-400"
                          >
                            {info.kind === 'stack' ? `Full stack ${fmtKg(info.fullStack)} kg · edit` : 'Machine setup'}
                          </button>
                        ) : null}
                      </div>
                    )}
                  </RankSafe>
                )
              })()}

              {/* Návrh progresivního přetížení — tapem předvyplní prázdné série */}
              {suggestion && (
                <button
                  type="button"
                  onClick={() => applySuggestion(i, suggestion)}
                  className="flex w-full items-center gap-2 rounded-lg border py-2 pl-2.5 pr-3 text-left text-xs active:scale-[0.98]"
                  style={{
                    borderColor: 'rgb(var(--color-accent) / 0.4)',
                    background: 'rgb(var(--color-accent) / 0.08)',
                  }}
                  title="Tap to prefill empty sets"
                >
                  <span className="text-sm"><Gl name="target" size={15} tone="cyan" /></span>
                  <span className="flex-1">
                    <span className="font-bold text-accent">
                      {suggestion.nextTime ? 'Next time' : suggestion.addWeight ? 'Add weight' : 'Target'}:{' '}
                      {suggestion.weight} kg × {suggestion.reps}
                    </span>
                    <span className="ml-1 text-gray-500">({suggestion.reason})</span>
                  </span>
                  <span className="font-semibold text-accent">↑</span>
                </button>
              )}

              {/* Hlavička sloupců */}
              {/* Fajfka má 44 px (doporučené minimum pro palec) — je to nejčastěji
                  mačkané tlačítko v appce. Malé X na mazání vedle ní svádělo
                  k omylu; série se teď maže ťuknutím na své číslo. */}
              <div className="grid grid-cols-[1.5rem_3rem_1fr_1fr_2rem_2.75rem] items-center gap-1.5 px-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-gray-500">
                <span className="text-center">Set</span>
                <span>Prev</span>
                <span className="text-center">kg</span>
                <span className="text-center">Reps</span>
                <span className="text-center" title="RIR — reps left in reserve before failure (0 = to failure)">
                  RIR
                </span>
                <span className="flex justify-center"><CheckIcon size={12} /></span>
              </div>

              {ex.sets.map((s, j) => {
                const p = prevFor(ex.sets, j, prevSets)
                return (
                  // Hotová série: zelený podklad celého řádku místo tenkého
                  // proužku vlevo — pod ostrým světlem posilovny byl proužek
                  // skoro neviditelný. Mřížka i šířky sloupců se nemění, ať
                  // řádek při odškrtnutí neposkočí.
                  <div
                    key={j}
                    className={`set-row grid grid-cols-[1.5rem_3rem_1fr_1fr_2rem_2.75rem] items-center gap-1.5 rounded-xl px-1 py-0.5 ${
                      s.done ? 'set-row-done flash-success' : j === nowSet ? 'set-row-now' : ''
                    }`}
                  >
                    {/* Číslo série otevře její menu: rozcvička, nebo smazat. */}
                    <button
                      type="button"
                      onClick={() => setSetMenu({ i, j })}
                      className={`h-11 text-center font-bold tabular-nums active:scale-90 ${s.side ? 'text-xs' : 'text-sm'} ${
                        s.done ? 'text-success' : s.is_warmup ? 'text-gold' : 'text-gray-400'
                      }`}
                      aria-label={`Options for set ${setLabel(ex.sets, j)}`}
                    >
                      {setLabel(ex.sets, j)}
                    </button>

                    {/* Previous — minulý výkon. Tap předvyplní, dlouhý stisk
                        otevře historii TÉHLE série. Když minulý výkon není,
                        tap vede rovnou do historie — jinak by tu bylo mrtvé
                        tlačítko, které nic nedělá. */}
                    <button
                      type="button"
                      onClick={() => (p ? fillFromPrev(i, j, p) : setHistFor({ name: ex.name, setIdx: j }))}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        setHistFor({ name: ex.name, setIdx: j })
                      }}
                      className="truncate text-left text-[0.7rem] leading-tight text-gray-500 active:scale-95"
                      title={p ? 'Tap to prefill · hold for history' : 'Show history of this set'}
                    >
                      {p ? `${p.weight}×${p.reps}` : '–'}
                    </button>

                    <input
                      className="set-input"
                      // Text, ne number: česká klávesnice na iPhonu dává
                      // „82,5" a type=number takovou hodnotu vrátí prázdnou —
                      // série by se uložila s 0 kg. Čárku převedeme na tečku.
                      type="text"
                      inputMode="decimal"
                      placeholder={p ? String(p.weight) : '0'}
                      value={s.weight}
                      onChange={(e) =>
                        updateSet(i, j, 'weight', e.target.value.replace(',', '.').replace(/[^\d.-]/g, ''))
                      }
                    />
                    <input
                      className="set-input"
                      type="number"
                      inputMode="numeric"
                      data-reps
                      placeholder={s.target || (p ? String(p.reps) : '0')}
                      value={s.reps}
                      onChange={(e) => updateSet(i, j, 'reps', e.target.value)}
                    />
                    <input
                      className="set-input set-input-sm"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="5"
                      placeholder="–"
                      value={s.rir}
                      onChange={(e) => updateSet(i, j, 'rir', e.target.value)}
                      title="RIR — reps in reserve (0 = to failure)"
                    />
                    <button
                      onClick={(e) => toggleDone(i, j, p, e.currentTarget.closest('.set-row'))}
                      className={`tap flex h-11 items-center justify-center rounded-xl text-sm font-black ${
                        s.done ? 'animate-pop text-black' : 'border border-line bg-white/[0.03] text-gray-500'
                      }`}
                      style={
                        s.done
                          ? {
                              background: 'rgb(var(--color-success))',
                              boxShadow: '0 6px 18px -6px rgb(var(--color-success) / 0.7)',
                            }
                          : undefined
                      }
                      aria-label={s.done ? 'Mark set as not done' : 'Mark set as done'}
                      aria-pressed={!!s.done}
                    >
                      <CheckIcon size={20} />
                    </button>
                  </div>
                )
              })}

              <button
                onClick={() => addSet(i)}
                className="tap flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] text-sm font-semibold text-gray-300"
              >
                <PlusIcon size={15} /> Add set
              </button>

              {/* Poznámka ke cviku (technika, pocit…). Ta z minula visí nad
                  polem, ať se k ní člověk dostane přesně tam, kde ji psal. */}
              {prev[ex.name]?.note && (
                <p className="rounded-lg bg-white/5 px-3 py-2 text-xs leading-snug text-gray-400">
                  <span className="font-semibold text-gray-300">Last note: </span>
                  {prev[ex.name].note}
                </p>
              )}
              <input
                className="input py-2 text-sm"
                placeholder="Note (form, how it felt…)"
                value={ex.note || ''}
                onChange={(e) => updateNote(i, e.target.value)}
              />
            </section>
          )
        })}

        {/* Přidat cvik */}
        <button
          onClick={() => setPickerOpen(true)}
          className="tap flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed font-semibold"
          style={{ borderColor: routineTint(tint, 0.45), color: routineTint(tint, 0.95) }}
        >
          <PlusIcon size={18} /> Add exercise
        </button>

        {/* Akce dole */}
        {exercises.length > 0 && (
          <div className="space-y-2">
            <button
              onClick={() => finish()}
              disabled={saving}
              className="btn-primary flex w-full items-center justify-center gap-2 text-lg"
            >
              <CheckIcon size={20} />
              {saving ? 'Saving…' : 'Finish workout'}
            </button>
            {/* Změny z tréninku (pořadí, přidané/vyhozené cviky) jde uložit
                do splitu, ať se příště otevře rovnou takhle. Bez změny tu
                tlačítko nepřekáží. */}
            {source && (layoutChanged || layoutSaved) && (
              <button
                onClick={saveLayout}
                disabled={savingLayout || layoutSaved}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-semibold active:scale-95 disabled:opacity-80"
                style={{ borderColor: routineTint(tint, 0.6), color: routineTint(tint, 1) }}
              >
                {layoutSaved ? (
                  <>
                    <Gl name="check" size={15} /> Saved to {source.label}
                  </>
                ) : (
                  <>
                    <Gl name="save" size={15} />{' '}
                    {/* Jeden text pro všechno — tlačítko ukládá cviky i pořadí
                        najednou, ať nikoho nemate, že „order" uloží jen pořadí. */}
                    {savingLayout ? 'Saving…' : `Save these exercises and order to ${source.label}`}
                  </>
                )}
              </button>
            )}
            <button
              onClick={saveAsRoutine}
              className="w-full rounded-xl border border-line py-2.5 text-sm text-gray-300 active:scale-95"
            >
              {savedRoutine ? (
                <>
                  <Gl name="check" size={15} /> Saved as routine
                </>
              ) : (
                <>
                  <Gl name="save" size={15} /> Save as routine
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Během potvrzení mazání lišta ustoupí — jinak prosvítá přes tlačítka
          listu. Pauza tím neztrácí čas, počítá se z endAt. */}
      {rest && !askDeleteSet && !setMenu && exMenu === null && <RestTimer rest={rest} onChange={setRest} />}

      {askRemoveEx !== null && exercises[askRemoveEx] && (
        <ConfirmSheet
          title={`Remove ${exercises[askRemoveEx].name}?`}
          note={(() => {
            const n = exercises[askRemoveEx].sets.filter(
              (s) => s.done || String(s.reps).trim() || String(s.weight).trim()
            ).length
            return `${n} ${n === 1 ? 'set' : 'sets'} with numbers in them will be lost from this workout.`
          })()}
          confirmLabel="Remove exercise"
          onConfirm={() => {
            removeExercise(askRemoveEx)
            setAskRemoveEx(null)
          }}
          onCancel={() => setAskRemoveEx(null)}
        />
      )}

      {setMenu && exercises[setMenu.i]?.sets[setMenu.j] && (
        <ActionSheet
          title={`${exercises[setMenu.i].name} · set ${setLabel(exercises[setMenu.i].sets, setMenu.j)}`}
          onClose={() => setSetMenu(null)}
          actions={[
            {
              label: exercises[setMenu.i].sets[setMenu.j].is_warmup ? 'Make it a working set' : 'Mark as warm-up',
              Icon: FlameIcon,
              onClick: () =>
                updateSet(setMenu.i, setMenu.j, 'is_warmup', !exercises[setMenu.i].sets[setMenu.j].is_warmup),
            },
            {
              label: 'Delete set',
              Icon: TrashIcon,
              danger: true,
              onClick: () =>
                hasNumbers(exercises[setMenu.i].sets[setMenu.j]) ? setAskDeleteSet(setMenu) : removeSet(setMenu.i, setMenu.j),
            },
          ]}
        />
      )}

      {exMenu !== null && exercises[exMenu] && (
        <ActionSheet
          title={exercises[exMenu].name}
          onClose={() => setExMenu(null)}
          actions={[
            { label: 'Add warm-up set', Icon: FlameIcon, onClick: () => addWarmup(exMenu) },
            {
              label: exercises[exMenu].supersetWithNext
                ? 'Undo superset'
                : `Superset with ${exercises[exMenu + 1]?.name || 'next exercise'}`,
              Icon: LinkIcon,
              disabled: exMenu === exercises.length - 1,
              onClick: () => toggleSuperset(exMenu),
            },
            {
              label: exercises[exMenu].unilateral ? 'Log both sides together' : 'Log left and right separately',
              Icon: SidesIcon,
              onClick: () => toggleUnilateral(exMenu),
            },
            {
              label: 'Move up',
              Icon: ChevronRight,
              iconClass: '-rotate-90',
              disabled: exMenu === 0,
              onClick: () => moveExercise(exMenu, -1),
            },
            {
              label: 'Move down',
              Icon: ChevronRight,
              iconClass: 'rotate-90',
              disabled: exMenu === exercises.length - 1,
              onClick: () => moveExercise(exMenu, 1),
            },
            { label: 'Remove exercise', Icon: TrashIcon, danger: true, onClick: () => askRemove(exMenu) },
          ]}
        />
      )}

      {askDeleteSet && (
        <ConfirmSheet
          title={`Delete set ${setLabel(exercises[askDeleteSet.i].sets, askDeleteSet.j)}?`}
          note={(() => {
            const s = exercises[askDeleteSet.i]?.sets[askDeleteSet.j]
            const what = s ? `${s.weight || 0} kg × ${s.reps || 0}` : 'This set'
            return `${what} in ${exercises[askDeleteSet.i]?.name ?? 'this exercise'} will be removed from this workout.`
          })()}
          confirmLabel="Delete set"
          cancelLabel="Keep"
          onConfirm={() => {
            removeSet(askDeleteSet.i, askDeleteSet.j)
            setAskDeleteSet(null)
          }}
          onCancel={() => setAskDeleteSet(null)}
        />
      )}

      {pickerOpen && (
        <ExercisePicker userId={user.id} onPick={addExercise} onClose={() => setPickerOpen(false)} />
      )}

      {histFor && (
        <SetHistorySheet
          userId={user.id}
          exerciseName={histFor.name}
          initialSet={histFor.setIdx}
          formResetAt={resets[histFor.name] || null}
          onClose={() => setHistFor(null)}
          onResetChange={onResetChange}
        />
      )}

    </div>
  )
}

// Jedna obrazovka přírůstku (opakování / váha). Když se nepřidalo nic,
// neschováváme to — prázdný krok je taky odpověď.
function GainStage({ title, subtitle, color, items, unit, empty }) {
  return (
    <>
      <p className="text-5xl font-black tracking-tight" style={{ color }}>
        {title}
      </p>
      <p className="mt-2 text-sm text-gray-400">{subtitle}</p>

      {items.length === 0 ? (
        <p className="mt-8 text-sm text-gray-500">{empty}</p>
      ) : (
        <ul className="stagger mt-7 space-y-2 text-left">
          {items.map((a) => (
            <li
              key={a.name}
              className="flex items-center justify-between gap-3 rounded-xl border p-3"
              style={{ borderColor: `${color}40`, background: `${color}12` }}
            >
              <span className="min-w-0 flex-1 truncate font-semibold text-white">{a.name}</span>
              <span className="shrink-0 text-lg font-black tabular-nums" style={{ color }}>
                +{a.delta}
                {unit}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
