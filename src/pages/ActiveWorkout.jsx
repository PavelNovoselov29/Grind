// Aktivní trénink — logování sérií s "dopaminovým" zážitkem:
// odškrtnutí série probleskne + zavibruje + auto-spustí odpočinek,
// osobní rekord (PR) zazáří a postup na nový rank spustí oslavu.
// Navíc: živý časovač tréninku, "Previous" hodnoty z minula (progresivní
// přetížení), RIR u série, start z rutiny a perzistence rozdělaného
// tréninku (refresh nic neztratí).
import { useEffect, useRef, useState } from 'react'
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
import { suggestProgression } from '../lib/progression'
import { routineTint } from '../lib/routines'
import ExercisePicker from '../components/ExercisePicker'
import RankUpOverlay from '../components/RankUpOverlay'
import { RankStrip, RankLadder, RankBadge as ExRankBadge, StackSheet, RankUpCelebration, RankSafe } from '../components/ExerciseRank'
import { rankInfo, fmtKg } from '../lib/exerciseRanks'
import { EXERCISES } from '../lib/exercises'
import { ownerStackHint } from '../lib/owner'
import RankBadge from '../components/RankBadge'
import XpProgressBar from '../components/XpProgressBar'
import SessionReview from '../components/SessionReview'
import SetHistorySheet from '../components/SetHistorySheet'
import RestTimer from '../components/RestTimer'
import ExerciseCard from '../components/workout/ExerciseCard'
import { effectiveSet, canLog, nextOpenSet, firstOpenSet, finishPayload, adoptOldDraft, DRAFT_VERSION, logAllFilled, initialSetCount } from '../lib/setPrefill'
import { useKeyboardInset } from '../lib/useKeyboardInset'
import ConfirmSheet from '../components/ConfirmSheet'
import { haptic } from '../lib/native'
import { startRest, loadRest, saveRest } from '../lib/rest'
import { Gl } from '../components/glyphs'
import { buildReview } from '../lib/sessionReview'
import { ClockIcon, PlusIcon, CheckIcon, TrophyIcon } from '../components/icons'
import { useCountUp } from '../lib/useCountUp'

const emptySet = () => ({ reps: '', weight: '', rir: '', is_warmup: false, done: false })

// Jednoruční cvik: každá série je dvojice levá + pravá. Strany jdou za sebou
// (1L, 1R, 2L, 2R), protože tak se reálně cvičí — obě ruce, pak pauza.
const sidePair = (seed = {}) => [
  { ...emptySet(), ...seed, side: 'L' },
  { ...emptySet(), ...seed, side: 'R' },
]
const hasNumbers = (s) => !!(String(s.weight).trim() || String(s.reps).trim() || s.done)

// Číslo série u jednoručního cviku: kolikátá je to série své strany („2L").
function setLabel(sets, j) {
  const side = sets[j].side
  if (!side) return String(j + 1)
  let n = 0
  for (let k = 0; k <= j; k++) if (sets[k].side === side) n++
  return `${n}${side}`
}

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
  streak: 'Day streak',
  pr: 'Personal records',
}

// Souhrn po tréninku má čtyři kroky. Barvy sedí se štítky v rozboru:
// opakování světle modře, váha červeně.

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
        const sets = ex.unilateral
          ? Array.from({ length: count }, () => sidePair(seed)).flat()
          : Array.from({ length: count }, () => ({ ...emptySet(), ...seed }))
        return {
          exercise_id: ex.exercise_id,
          name: ex.name,
          muscle_group: ex.muscle_group,
          ...(ex.unilateral ? { unilateral: true } : {}),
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
      exercises: adoptOldDraft(draft.exercises, draft.v),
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
  // Čas a počet sérií právě dokončeného tréninku (pro souhrn).
  const [done, setDone] = useState(null)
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
  const [askUpdate, setAskUpdate] = useState(false)
  // Počet rozepsaných nezapsaných sérií, na které se ptáme před dokončením.
  const [askUnlogged, setAskUnlogged] = useState(0)
  // Série ke smazání ({ i, j }) — vyplněná se maže až po potvrzení.
  const [askDeleteSet, setAskDeleteSet] = useState(null)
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
  const [rest, setRest] = useState(() => loadRest())
  // Pauza přežije zavření appky stejně jako trénink (viz lib/rest.js).
  useEffect(() => {
    saveRest(rest)
  }, [rest])
  // Aktuální série { i, j }: ta velká s kroky − / +. null = vybere se první
  // nedodělaná. Ťuknutí na jinou sérii ji sem přepne (i hotovou, k opravě).
  const [focus, setFocus] = useState(null)
  const keyboard = useKeyboardInset()
  // Po zápisu série (a při otevření obrazovky) dojede aktuální série do
  // středu displeje — po návratu z jiné appky je hned vidět, kde člověk je.
  const [scrollTick, setScrollTick] = useState(0)
  const prevReady = Object.keys(prev).length > 0
  // Kam stránku naposledy posunulo zarovnání a pro který zápis. Když mezitím
  // člověk posunul sám, dodatečné zarovnání (po načtení minulých výkonů)
  // mu stránku pod prstem nepřetáhne.
  const aligned = useRef({ tick: -1, top: 0 })
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = document.getElementById('set-editor')
      if (!el) {
        // Žádná otevřená série: zapamatuj si polohu, ať pozdější přepočet
        // pozná, že mezitím posunul člověk sám.
        if (aligned.current.tick !== scrollTick) aligned.current = { tick: scrollTick, top: window.scrollY }
        return
      }
      const again = aligned.current.tick === scrollTick
      if (again && Math.abs(window.scrollY - aligned.current.top) > 4) return
      const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const behavior = calm || scrollTick === 0 ? 'auto' : 'smooth'
      // Nahoře má být začátek karty (název cviku). Když by ale spodek
      // aktuální série zajel pod spodní lištu, posune se stránka právě o
      // tolik, aby byla série vidět celá — váha i opakování. Nikdy ne dál
      // než na začátek série: malý telefon s velkým písmem ukáže aspoň
      // její horní část. (Dřív šla série „do středu" a opakování zůstala
      // pod lištou.)
      const card = el.closest('section')
      const dock = document.querySelector('.dock')?.offsetHeight || 96
      const r = el.getBoundingClientRect()
      const y = window.scrollY
      const cardTop = (card ? card.getBoundingClientRect().top : r.top) + y - 72
      const showAll = r.bottom + y - (window.innerHeight - dock) + 8
      const top = Math.min(r.top + y - 72, Math.max(cardTop, showAll))
      window.scrollTo({ top, behavior })
      const max = document.documentElement.scrollHeight - window.innerHeight
      aligned.current = { tick: scrollTick, top: Math.max(0, Math.min(top, max)) }
    })
    return () => cancelAnimationFrame(id)
    // prevReady: minulé výkony dorazí až po prvním vykreslení a kartu
    // zvětší (návrh váhy, „Last time") — zarovnání se pak přepočítá.
  }, [scrollTick, prevReady])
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
    saveDraft(userId, { v: DRAFT_VERSION, name, exercises, started_at: startedAt.current, accent, source, baseline, rank_ups: rankUps })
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
    // Tolik sérií jako minule, jinak tři. S jedinou sérií se po jejím zápisu
    // hlavní tlačítko změnilo na „Finish workout" přesně pod palcem a další
    // sérii bylo nutné nejdřív přidat. Nezapsané série se neukládají.
    const n = initialSetCount(prev[ex.name]?.sets)
    setExercises((list) => [
      ...list,
      { exercise_id: ex.id, name: ex.name, muscle_group: ex.muscle_group, sets: Array.from({ length: n }, () => emptySet()) },
    ])
    // Kdo přidá cvik uprostřed tréninku, jde ho dělat teď — zápis se přesune
    // na jeho první sérii, i když dřívější cvik má ještě otevřenou sérii.
    setFocus({ i: exercises.length, j: 0 })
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
        // Nová série je prázdná: čísla jí ukáže předvyplnění (dnešní poslední
        // zapsaná série). Dřív je zdědila natvrdo a při dokončení se pak
        // uložila, i když ji nikdo neodcvičil.
        const last = ex.sets[ex.sets.length - 1]
        const seed = last?.target ? { ...emptySet(), target: last.target } : emptySet()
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
  function updateNote(i, value) {
    setExercises((list) => list.map((ex, idx) => (idx === i ? { ...ex, note: value } : ex)))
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
                      weight: s.weight === '' ? String(suggestion.weight) : s.weight,
                      target: s.reps === '' ? String(suggestion.reps) : s.target,
                    }
              ),
            }
      )
    )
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

  // Zápis série hlavním tlačítkem. Zapíše do série ČÍSLA, která jsou vidět
  // (předvyplněná z minula nebo upravená), a označí ji za hotovou. Dřív
  // šlo sérii odškrtnout s prázdnými poli — zezelenala, ale při dokončení
  // se série bez opakování zahodila.
  const lastLogAt = useRef(0)
  function logSet(i, j) {
    lastLogAt.current = Date.now()
    const ex = exercises[i]
    const set = ex?.sets[j]
    if (!set) return
    const eff = effectiveSet(ex.sets, j, prev[ex.name]?.sets || [])
    if (!canLog(eff)) return
    const weight = eff.weight === '' ? '0' : eff.weight
    const next = exercises.map((e, idx) =>
      idx !== i
        ? e
        : { ...e, sets: e.sets.map((x, k) => (k === j ? { ...x, weight, reps: eff.reps, done: true } : x)) }
    )
    setExercises(next)
    setFocus(nextOpenSet(next, i, j))
    setScrollTick((n) => n + 1)

    // Poslední nezapsaná série cviku = cvik hotový → výraznější „hotovo".
    // Jinak střední cuknutí, které je cítit i přes rukavici.
    const exerciseDone = next[i].sets.every((x) => x.done)
    haptic(exerciseDone ? 'success' : 'medium')
    setRest(startRest())

    const w = Number(weight)
    const reps = Number(eff.reps)
    // Nový rank u cviku? (pracovní série s opakováními)
    if (!set.is_warmup && reps > 0 && w > 0) checkRankUp(i, j, w)

    // Osobní rekord? Měří se ODHADEM 1RM (Epley), ne holou zátěží — stejně
    // jako rekordy při ukládání tréninku: přidané opakování při stejné
    // zátěži je taky silnější výkon (60 × 8 je víc než 60 × 7).
    // Blikne jen když známe baseline (> 0) — ne u prvního zápisu cviku.
    if (!set.is_warmup && w > 0 && reps > 0) {
      const name = ex.name
      const e1rm = epley1RM(w, reps)
      const base =
        Number(bestE1.current[name]) ||
        epley1RM(Number(readLifts()[name]) || 0, 1) ||
        bestPrevE1rm(name)
      if (base > 0 && e1rm > base && !prDone.current.has(name)) {
        prDone.current.add(name)
        setPr(name)
        haptic('record')
        setTimeout(() => setPr(null), 1300)
      }
    }
  }

  // Zapsaná série zpátky mezi nezapsané (omyl). Čísla v ní zůstávají.
  function uncheckSet(i, j) {
    updateSet(i, j, 'done', false)
    setFocus({ i, j })
  }

  async function saveAsRoutine() {
    const exs = exercises
      .filter((ex) => ex.exercise_id)
      .map((ex) => ({
        exercise_id: ex.exercise_id,
        name: ex.name,
        muscle_group: ex.muscle_group,
        sets: ex.sets.filter((s) => !s.is_warmup).length || 1, // zapamatuj počet sérií
      }))
    if (exs.length === 0) return
    await saveRoutine(user.id, { name, exercises: exs })
    setSavedRoutine(true)
    setTimeout(() => setSavedRoutine(false), 1800)
  }

  // layoutDecided: dotaz na uložení dne už padl (nebo se uložil) — neptat znovu.
  // unloggedDecided: dotaz na rozepsané nezapsané série už padl.
  // list: seznam cviků k uložení, když se liší od stavu (právě dozapsané série).
  async function finish({ layoutDecided = false, unloggedDecided = false, list = null } = {}) {
    const source = list || exercises
    // Co se uloží, počítá čistá funkce (tests/workoutLogic.test.js): jen
    // zapsané série, s čísly, která ukazuje obrazovka.
    const { payload, unlogged } = finishPayload(source, (n) => prev[n]?.sets || [])

    // Série s vyplněnými opakováními, které nikdo nezapsal: nezahazovat
    // mlčky a neukládat mlčky — zeptat se.
    if (!unloggedDecided && unlogged > 0) {
      setAskUnlogged(unlogged)
      return
    }

    if (payload.length === 0) {
      setNotice('Log at least one set before you finish.')
      return
    }

    // Přidal/vyhodil/přeskládal cviky a neuložil to do splitu → zeptat se.
    // Dřív se změna bez ručního ťuknutí na „Save…" tiše zahodila a příští
    // trénink začal se starým seznamem.
    if (!layoutDecided && layoutChanged) {
      setAskUpdate({ list })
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
      setNotice(`Couldn't save: ${error.message} Your workout is kept on this phone. Tap Finish to try again.`)
      return
    }
    clearDraft(user.id)
    setRest(null)
    setDone({
      minutes: Math.max(1, Math.round((Date.now() - new Date(startedAt.current).getTime()) / 60000)),
      sets: payload.reduce((n, ex) => n + ex.sets.length, 0),
    })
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
    setRest(null)
    navigate('/')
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
  // Jedna obrazovka. Dřív to byly čtyři za sebou a každou bylo nutné
  // odťukat (pět až sedm ťuknutí od „Finish" k normální obrazovce); kdo
  // spěchal ze šatny, proklikal je naslepo. Teď je nahoře to hlavní — čas,
  // objem, série a srovnání s minulem — a zbytek je pod tím k dočtení.
  // Nic se nevymýšlí: bez rekordu se o rekordu nemluví.
  if (result) {
    const xpTotal = result.xp?.total ?? 0
    const rankAfterInfo = profile ? getRank((profile.total_xp ?? 0) + xpTotal) : null
    const volume = Math.round(result.workout?.total_volume ?? review?.volumeNow ?? 0)
    const gainsWeight = review?.added?.weight || []
    const gainsReps = review?.added?.reps || []
    const ups = latestRankUps(rankUps)
    const divisionUp = result.rankedUp && result.rankBefore && result.rankAfter.tier === result.rankBefore.tier
    // Srovnává se jen s tréninkem téhož jména. Bez něj se netvrdí nic
    // o „minule" (dřív se první Upper porovnal se včerejším Lower) a když
    // se historie nenačetla, věta se neukáže vůbec.
    let compare = null
    if (review?.comparedSameName && review.volumePrev > 0) {
      const d = review.volumeDeltaPct
      compare =
        Math.abs(d) < 1
          ? `Same volume as your last ${name}.`
          : `${Math.abs(Math.round(d))}% ${d > 0 ? 'more' : 'less'} volume than your last ${name}.`
    } else if (review && !review.comparedSameName) {
      // Výchozí název „Workout" uprostřed věty s velkým W vypadal jako chyba.
      compare = `First ${name === 'Workout' ? 'workout' : name} on record. These are the numbers to beat.`
    }

    return (
      <div className="mx-auto max-w-md px-4 pt-8" style={{ paddingBottom: 'calc(160px + env(safe-area-inset-bottom))' }}>
        <p className="text-sm font-semibold text-ink2">{result.queued ? 'Saved on your phone' : 'Workout saved'}</p>
        <h1 className="mt-1 break-words text-5xl uppercase text-ink">{name}</h1>

        {/* Ne pevná mřížka 3×: s velkým písmem se „1,660" do třetiny šířky
            nevešlo a čísla přes sebe přelézala. Řada se teď zalomí. */}
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-y border-line py-4">
          {[
            [done?.minutes != null ? String(done.minutes) : '–', done?.minutes === 1 ? 'minute' : 'minutes'],
            [volume.toLocaleString('en'), 'kg lifted'],
            [done?.sets != null ? String(done.sets) : '–', done?.sets === 1 ? 'set' : 'sets'],
          ].map(([value, label]) => (
            <div key={label}>
              <dd className="whitespace-nowrap t-num text-4xl text-ink">{value}</dd>
              <dt className="mt-1 text-xs text-ink2">{label}</dt>
            </div>
          ))}
        </dl>
        {compare && <p className="mt-4 text-base text-ink">{compare}</p>}

        {result.queued && (
          /* Server nejel — trénink čeká v telefonu. XP je zatím odhad,
             skutečné spočítá server po odeslání (série, rekordy). */
          <p className="mt-4 rounded-xl border border-line bg-card p-3 text-sm text-ink2">
            The server is offline right now. This workout uploads by itself once it is back, and XP gets confirmed then.
          </p>
        )}

        {/* Rekordy a povýšení — jen když opravdu jsou. */}
        {(result.prCount > 0 || ups.length > 0) && (
          <section className="mt-8">
            <h2 className="sec-title">Records</h2>
            <div className="mt-2">
              {result.prCount > 0 && (
                <p className="row font-semibold text-pr">
                  <TrophyIcon size={20} className="shrink-0" />
                  <span>
                    {result.prCount} personal {result.prCount === 1 ? 'record' : 'records'} today
                    {/* Rekord se měří proti historickému maximu, řádky níž
                        proti minulému tréninku — bez téhle věty si „record"
                        a „Same" vedle sebe odporovaly. */}
                    <span className="block text-sm font-normal text-ink2">Measured against your all-time best, not only last time.</span>
                  </span>
                </p>
              )}
              {ups.map((u) => (
                <div key={u.exercise} className="row">
                  <ExRankBadge rank={u.to} size={34} />
                  <p className="min-w-0 flex-1 break-words text-ink">
                    <span className="font-semibold">{u.exercise}</span> reached {u.to.name}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Bez přírůstků a s rekordem by oddíl tvrdil opak toho nad ním. */}
        {/* První trénink toho jména: větu „není s čím srovnat" už říká řádek nahoře. */}
        {(gainsWeight.length + gainsReps.length > 0 || (result.prCount === 0 && review?.comparedSameName)) && (
        <section className="mt-8">
          <h2 className="sec-title">What went up</h2>
          {gainsWeight.length + gainsReps.length === 0 ? (
            <p className="mt-2 text-base text-ink2">
              {review?.comparedSameName
                ? 'Nothing went up compared with last time. Holding the same numbers counts too.'
                : 'Nothing to compare against yet.'}
            </p>
          ) : (
            <ul className="mt-2">
              {gainsWeight.map((g, gi) => (
                <li key={`w-${g.name}-${gi}`} className="row">
                  <span className="min-w-0 flex-1 break-words text-ink">{g.name}</span>
                  <span className="shrink-0 font-semibold text-ink tabular-nums">+{g.delta} kg</span>
                </li>
              ))}
              {gainsReps.map((g, gi) => (
                <li key={`r-${g.name}-${gi}`} className="row">
                  <span className="min-w-0 flex-1 break-words text-ink">{g.name}</span>
                  <span className="shrink-0 font-semibold text-ink tabular-nums">
                    +{g.delta} {g.delta === 1 ? 'rep' : 'reps'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}

        {review && (
          <section className="mt-8">
            {/* Přírůstky jsou vypsané výš — tady by se jen opakovaly. */}
            <SessionReview review={review} showAdded={false} summary />
          </section>
        )}

        {/* XP a rank až dole: je to odměna za trénink, ne jeho výsledek. */}
        <section className="mt-8">
          <h2 className="sec-title">XP</h2>
          <div className="mt-2 flex items-center gap-3">
            {rankAfterInfo && <RankBadge rank={rankAfterInfo.current} size={40} emblemOnly glow={false} />}
            <p className="min-w-0 flex-1">
              <span className="text-lg font-bold tabular-nums text-ink">+{xpShown} XP</span>
              {rankAfterInfo && <span className="block text-sm text-ink2">{rankAfterInfo.current.name}</span>}
            </p>
          </div>
          {divisionUp && (
            <p className="mt-2 text-sm font-semibold text-ink">
              Division up: {result.rankBefore.name} → {result.rankAfter.name}
            </p>
          )}
          {rankAfterInfo && (
            <div className="mt-3">
              <XpProgressBar rankInfo={rankAfterInfo} />
            </div>
          )}
          <ul className="mt-3">
            {(result.xp?.breakdown || []).map((e) => (
              <li key={e.reason} className="flex justify-between py-1 text-sm">
                <span className="text-ink2">{XP_LABELS[e.reason] || e.reason}</span>
                <span className="font-semibold text-ink tabular-nums">+{e.amount}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="dock">
          <div className="mx-auto max-w-md">
            <button onClick={() => navigate('/')} className="btn-primary w-full">
              Back to Home
            </button>
            <button onClick={() => navigate('/history')} className="btn-text mt-1 w-full">
              Open history
            </button>
          </div>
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

  // Aktuální série: zvolená ťuknutím, jinak první nedodělaná. Neplatný
  // odkaz (smazaná série, přeskládané cviky) spadne na první nedodělanou.
  // { i: -1 } = uživatel dokončil opravu a nic dalšího otevřeného není.
  const focusValid = focus && exercises[focus.i]?.sets[focus.j]
  const cur = focusValid ? focus : focus && focus.i === -1 ? null : firstOpenSet(exercises)
  const curSet = cur ? exercises[cur.i].sets[cur.j] : null
  const curEff = cur
    ? effectiveSet(exercises[cur.i].sets, cur.j, prev[exercises[cur.i].name]?.sets || [])
    : { weight: '', reps: '' }

  // ---- Hlavní obrazovka tréninku ----
  return (
    <div
      // Dole je přilepená lišta s hlavním tlačítkem (a pauzou) — obsah pod
      // ní musí jít odrolovat celý.
      className="relative mx-auto max-w-md px-4 pt-4"
      style={{
        paddingBottom: `calc(${rest ? 220 : 112}px + env(safe-area-inset-bottom))`,
        // Barva dne jen jako obrys karet cviků (.card-day).
        '--day-line': accent ? routineTint(accent, 0.45) : 'rgb(var(--color-line))',
      }}
    >
      {/* PERSONAL RECORD efekt */}
      {pr && (
        <div className="pointer-events-none fixed inset-x-0 top-1/3 z-50 flex justify-center">
          <div className="animate-pr text-center">
            <p role="status" className="rounded-xl bg-card px-4 py-2 font-num text-4xl font-extrabold text-pr shadow-e3">New record</p>
            <p className="text-sm font-semibold text-pr">
              {pr} <Gl name="trophy" size={18} motion="breathe" />
            </p>
          </div>
        </div>
      )}

      {/* Horní lišta: Cancel · čas · Finish. Lišta je sticky, ne fixed, takže
          nemá vlastní transform a modály pod ní sedí. „Finish" tu není
          akcentem: jediné akcentové tlačítko obrazovky je zápis série dole. */}
      <div className="sticky top-[env(safe-area-inset-top)] z-10 -mx-4 mb-4 border-b border-line bg-bg px-2">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1">
          <button onClick={cancel} disabled={saving} className="btn-text justify-self-start">
            Discard
          </button>
          <span className="flex items-center gap-2 t-num text-2xl text-ink" role="timer" aria-label="Workout time">
            <ClockIcon size={18} className="text-ink2" /> <ElapsedClock startedAt={startedAt.current} />
          </span>
          {exercises.length > 0 ? (
            <button onClick={() => finish()} disabled={saving} className="btn-text justify-self-end font-bold text-ink">
              {saving ? 'Saving…' : 'Finish'}
            </button>
          ) : (
            <span />
          )}
        </div>
        {/* Postup sérií — celý trénink jedním pohledem. */}
        {totalSets > 0 && (
          <div
            className="-mx-2 h-1 bg-line"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={totalSets}
            aria-valuenow={doneSets}
            aria-label="Sets done"
          >
            <div
              className="h-full bg-success transition-[width] duration-300 ease-out"
              style={{ width: `${(doneSets / totalSets) * 100}%` }}
            />
          </div>
        )}
      </div>

      <header className="mb-4">
        <div className="flex items-center gap-2">
          {/* Barva dne: malá tečka u názvu. Dřív barvila celou obrazovku
              a prala se s akcentem. */}
          {accent && (
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: routineTint(accent, 1) }} />
          )}
          <input
            className="screen-title min-h-[44px] w-full min-w-0 bg-transparent outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Workout name"
          />
        </div>
        {exercises.length > 0 && (
          <p className="mt-1 text-sm text-ink2 tabular-nums">
            {exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'} · {doneSets} of {totalSets} sets done
          </p>
        )}
      </header>

      {/* Hláška místo systémového alertu */}
      {notice && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-card p-3" role="status">
          <p className="flex-1 text-sm text-ink">{notice}</p>
          <button onClick={() => setNotice('')} className="btn-text -my-2 -mr-2 text-sm">
            Dismiss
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
            const list = askUpdate.list || null
            const ok = await saveLayout()
            setAskUpdate(false)
            if (ok) finish({ layoutDecided: true, unloggedDecided: true, list })
          }}
          onCancel={() => {
            const list = askUpdate.list || null
            setAskUpdate(false)
            finish({ layoutDecided: true, unloggedDecided: true, list })
          }}
          onDismiss={() => setAskUpdate(false)}
        />
      )}

      {/* Rozepsané, ale nezapsané série: uložit je, nebo dokončit bez nich. */}
      {askUnlogged > 0 && (
        <ConfirmSheet
          title={`${askUnlogged} ${askUnlogged === 1 ? 'set has' : 'sets have'} reps but ${askUnlogged === 1 ? 'is' : 'are'} not logged`}
          note={askUnlogged === 1 ? 'Only logged sets are saved. Log it now, or finish without it.' : 'Only logged sets are saved. Log them now, or finish without them.'}
          confirmLabel={askUnlogged === 1 ? 'Log it and finish' : 'Log them and finish'}
          cancelLabel={askUnlogged === 1 ? 'Finish without it' : 'Finish without them'}
          danger={false}
          onConfirm={() => {
            // Uloží se čísla, která obrazovka u těch sérií ukazuje.
            const list = logAllFilled(exercises)
            setExercises(list)
            setAskUnlogged(0)
            finish({ unloggedDecided: true, list })
          }}
          onCancel={() => {
            setAskUnlogged(0)
            finish({ unloggedDecided: true })
          }}
          onDismiss={() => setAskUnlogged(0)}
        />
      )}

      {/* Potvrzení zahození — vlastní list místo confirm() */}
      {askDiscard && (
        <ConfirmSheet
          title="Discard this workout?"
          // Počítáme i série, které má uživatel jen vyplněné a ještě
          // nezapsané — přijde o ně stejně, takže mlčet o nich by
          // u nevratné akce byla lež.
          note={
            filledSets > 0
              ? `${filledSets} ${filledSets === 1 ? 'set' : 'sets'} with numbers in them will be lost.`
              : 'Nothing has been filled in yet.'
          }
          confirmLabel="Discard workout"
          cancelLabel="Keep training"
          onConfirm={discard}
          onCancel={() => setAskDiscard(false)}
        />
      )}

      <div className="space-y-4">
        {exercises.map((ex, i) => {
          const info = rankFor(ex)
          const showRank = info && info.kind !== 'none'
          const ladderShown = ladderOpen === ex.name && info?.ladder
          return (
            <ExerciseCard
              key={i}
              ex={ex}
              index={i}
              count={exercises.length}
              prevSets={prev[ex.name]?.sets || []}
              lastNote={prev[ex.name]?.note}
              suggestion={suggestProgression(prev[ex.name])}
              focusJ={cur && cur.i === i ? cur.j : null}
              isBarbell={libEx(ex).equipment === 'barbell'}
              setting={exSettings[ex.name]}
              resetDate={resets[ex.name]}
              group={ssInfo[i]}
              labelOf={(j) => setLabel(ex.sets, j)}
              onFocus={(j) => setFocus({ i, j })}
              onChange={(j, field, value) => updateSet(i, j, field, value)}
              onUncheck={(j) => uncheckSet(i, j)}
              onDeleteSet={(j) => {
                const x = ex.sets[j]
                // Prázdná série zmizí hned, vyplněná až po potvrzení.
                if (String(x.weight).trim() || String(x.reps).trim() || x.done) setAskDeleteSet({ i, j })
                else removeSet(i, j)
              }}
              onAddSet={() => {
                addSet(i)
                // Přidaná série je nejspíš ta, kterou chce člověk hned zapsat.
                if (!ex.sets.some((x) => !x.done)) setFocus({ i, j: ex.sets.length })
              }}
              onNote={(v) => updateNote(i, v)}
              onHistory={(j) => setHistFor({ name: ex.name, setIdx: j })}
              onApplySuggestion={() => applySuggestion(i, suggestProgression(prev[ex.name]))}
              onMove={(dir) => {
                moveExercise(i, dir)
                setFocus(null)
              }}
              onRemove={() => {
                // Cvik s čísly se maže až po potvrzení.
                if (ex.sets.some((x) => x.done || String(x.reps).trim() || String(x.weight).trim())) setAskRemoveEx(i)
                else removeExercise(i)
                setFocus(null)
              }}
              onToggleUnilateral={() => {
                toggleUnilateral(i)
                setFocus(null)
              }}
              rankSlot={
                // Rank cviku — postup k dalšímu ranku. Leží POD sériemi: při
                // zápisu série nezajímá a dřív odsouval pole pod ohyb.
                showRank ? (
                  <RankSafe>
                    <RankStrip
                      info={info}
                      onSetup={() => setStackFor(libEx(ex))}
                      onOpen={() => setLadderOpen((n) => (n === ex.name ? null : ex.name))}
                    />
                    {ladderShown && (
                      <div className="mt-2 rounded-xl border border-line px-1 pb-2">
                        <RankLadder ladder={info.ladder} best={Math.max(Number(bestLifts[ex.name]) || 0, todayBest(ex))} />
                        {info.kind === 'stack' || canEditStack(libEx(ex)) ? (
                          <button type="button" onClick={() => setStackFor(libEx(ex))} className="btn-text w-full text-sm">
                            {info.kind === 'stack' ? `Full stack ${fmtKg(info.fullStack)} kg · edit` : 'Machine setup'}
                          </button>
                        ) : null}
                      </div>
                    )}
                  </RankSafe>
                ) : null
              }
            />
          )
        })}

        <button onClick={() => setPickerOpen(true)} className="btn-secondary w-full">
          <PlusIcon size={18} /> Add exercise
        </button>

        {exercises.length > 0 && (
          <div className="space-y-2">
            {/* Změny z tréninku (pořadí, přidané/vyhozené cviky) jde uložit
                do splitu, ať se příště otevře rovnou takhle. Bez změny tu
                tlačítko nepřekáží. */}
            {source && (layoutChanged || layoutSaved) && (
              <button onClick={saveLayout} disabled={savingLayout || layoutSaved} className="btn-secondary w-full py-2 text-sm">
                {layoutSaved ? (
                  <>
                    <CheckIcon size={16} /> Saved to {source.label}
                  </>
                ) : savingLayout ? (
                  'Saving…'
                ) : (
                  // Jeden text pro všechno — tlačítko ukládá cviky i pořadí
                  // najednou, ať nikoho nemate, že „order" uloží jen pořadí.
                  `Save these exercises and order to ${source.label}`
                )}
              </button>
            )}
            <button onClick={saveAsRoutine} className="btn-text w-full text-sm">
              {savedRoutine ? (
                <>
                  <CheckIcon size={16} /> Saved as routine
                </>
              ) : (
                'Save as routine'
              )}
            </button>
          </div>
        )}
      </div>

      {/* Spodní lišta: pauza a JEDNO hlavní tlačítko. Během potvrzení mazání
          ustoupí — jinak prosvítá přes tlačítka listu. Pauza tím neztrácí
          čas, počítá se z endAt. Nad klávesnicí se lišta zvedne (webview
          na iPhonu stránku nezmenší, viz useKeyboardInset). */}
      {!askDeleteSet && !askDiscard && !askUpdate && !askUnlogged && askRemoveEx === null && !pickerOpen && !histFor && !stackFor && (
        <div className="dock" style={keyboard ? { bottom: keyboard, paddingBottom: 12 } : undefined}>
          <div className="mx-auto max-w-md">
            {rest && !keyboard && <RestTimer rest={rest} onChange={setRest} />}
            {exercises.length === 0 ? (
              <button onClick={() => setPickerOpen(true)} className="btn-primary w-full">
                Add first exercise
              </button>
            ) : !cur ? (
              <button
                onClick={() => {
                  // Druhé klepnutí těsně po zápisu poslední série patřilo
                  // tlačítku „Log set", které tu ještě před chvílí bylo.
                  if (Date.now() - lastLogAt.current < 1200) return
                  finish()
                }}
                disabled={saving}
                className="btn-primary w-full"
              >
                {saving ? 'Saving…' : 'Finish workout'}
              </button>
            ) : curSet.done ? (
              <button
                onClick={() => {
                  // Na stejném místě se hned objeví „Finish workout" — stejná ochrana jako po zápisu série.
                  lastLogAt.current = Date.now()
                  setFocus(firstOpenSet(exercises) ? null : { i: -1, j: -1 })
                }}
                className="btn-primary w-full"
              >
                Done editing
              </button>
            ) : (
              <button
                onClick={() => logSet(cur.i, cur.j)}
                disabled={!canLog(curEff)}
                className="btn-primary w-full tabular-nums"
              >
                {canLog(curEff) ? `Log set · ${Number(curEff.weight) > 0 ? `${curEff.weight} kg × ${curEff.reps}` : `${curEff.reps} reps`}` : 'Enter reps to log this set'}
              </button>
            )}
          </div>
        </div>
      )}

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

      {askDeleteSet && (
        <ConfirmSheet
          title="Delete this set?"
          note={(() => {
            const s = exercises[askDeleteSet.i]?.sets[askDeleteSet.j]
            const what = s ? (Number(s.weight) > 0 ? `${s.weight} kg × ${s.reps || 0}` : `${s.reps || 0} reps`) : 'This set'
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

