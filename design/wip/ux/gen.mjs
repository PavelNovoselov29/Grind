// UX review: generates scenario specs for scripts/night/shots.mjs
import { writeFileSync } from 'node:fs'
const UID = 'u_nightseed0001'
const click = (text, scope = 'button,a') =>
  `(()=>{const all=[...document.querySelectorAll(${JSON.stringify(scope)})].filter(e=>e.offsetParent!==null||e.getClientRects().length);const t=${JSON.stringify(text)};const b=all.find(e=>e.innerText.trim()===t)||all.find(e=>e.innerText.includes(t))||all.find(e=>(e.getAttribute('aria-label')||'').includes(t));if(!b)throw new Error('NOT FOUND: '+t);b.click()})()`
const sel = (s) => `(()=>{const b=document.querySelector(${JSON.stringify(s)});if(!b)throw new Error('NO SEL: '+${JSON.stringify(s)});b.click()})()`
const type = (s, v) =>
  `(()=>{const i=document.querySelector(${JSON.stringify(s)});if(!i)throw new Error('NO INPUT '+${JSON.stringify(s)});i.focus();const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}));})()`
const dump = (extra = "''") =>
  `console.error('DUMP '+JSON.stringify({hash:location.hash,dock:(document.querySelector('.dock')||{}).innerText,dialog:[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map(d=>d.getAttribute('aria-label')),editor:(document.getElementById('set-editor')||{}).innerText,extra:${extra}}))`
const draft = `(()=>{try{const d=JSON.parse(localStorage.getItem('gymrat_draft_${UID}'));return d?d.exercises.map(e=>e.name+': '+e.sets.map(s=>(s.weight||'_')+'x'+(s.reps||'_')+(s.done?'✓':'')).join(' ')):null}catch(e){return String(e)}})()`
const lastW = `(()=>{try{const w=JSON.parse(localStorage.getItem('gymrat_workouts'));const x=w[0];return {n:w.length,name:x.name,ex:x.exercises.map(e=>e.name+': '+e.sets.map(s=>s.weight+'x'+s.reps).join(' '))}}catch(e){return String(e)}})()`
const bw = `(()=>{try{const w=JSON.parse(localStorage.getItem('gymrat_bodyweight_${UID}'));return w.slice(-2)}catch(e){return String(e)}})()`
const text = `document.body.innerText.slice(0,700)`

const shots = []
// cumulative steps -> one shot per step
function scenario(name, opts, steps) {
  steps.forEach((st, i) => {
    const acts = steps.slice(0, i + 1).map((s) => s[1]).filter(Boolean)
    shots.push({ name: `${name}-${String(i).padStart(2, '0')}-${st[0]}`, actionWait: 700, ...opts, actions: [...acts, dump(st[2] || "''")] })
  })
}

// 1 first launch -> first logged set (guest)
scenario('s01-first', { seed: 'fresh', path: '/' }, [
  ['launch', null, text],
  ['guest', click('Continue without an account'), text],
  ['closeguide', click('Close guide'), text],
  ['plus', sel('nav[aria-label=Main] button'), text],
  ['addfirst', click('Add first exercise')],
  ['pick', click('Bench Press', '[role=dialog] .row button'), text],
  ['reps', type('input[aria-label=Repetitions]', '8')],
  ['weight', type('input[aria-label="Weight in kilograms"]', '40')],
  ['log', sel('.dock .btn-primary'), `localStorage.getItem('gymrat_draft_guest')`],
])
// 1b first launch via Home's main path (create split)
scenario('s01b-first-home', { seed: 'fresh', path: '/' }, [
  ['guest', click('Continue without an account')],
  ['closeguide', click('Close guide')],
  ['empty', click('Start an empty workout instead'), text],
  ['add', sel('.dock .btn-primary')],
  ['pick', click('Bench Press', '[role=dialog] .row button'), text],
  ['start', sel('.dock .btn-primary'), text],
])
// 2-5 start planned, log prefilled, change weight, repeat
scenario('s02-start', { seed: 'year', path: '/' }, [
  ['home', null, text],
  ['start', sel('section[aria-label=Today] .btn-primary'), draft],
  ['log1', sel('.dock .btn-primary'), draft],
  ['plus', sel('button[aria-label^="Weight in kilograms: plus"]'), draft],
  ['log2', sel('.dock .btn-primary'), draft],
  ['log3-repeat', sel('.dock .btn-primary'), draft],
  ['skip', click('Skip'), draft],
])
// rest: +15, -15
scenario('s08-rest', { seed: 'mid', path: '/workout/active' }, [
  ['log', sel('.dock .btn-primary'), `localStorage.getItem('grind.rest')+' '+localStorage.getItem('grind.restSeconds')`],
  ['plus15', sel('button[aria-label="15 seconds more rest"]'), `localStorage.getItem('grind.rest')+' '+localStorage.getItem('grind.restSeconds')`],
  ['skip', click('Skip'), `String(localStorage.getItem('grind.rest'))`],
])
// 6 correct a wrongly logged set
scenario('s06-correct', { seed: 'mid', path: '/workout/active' }, [
  ['open', null, draft],
  ['taprow', click('Set 2, 60 kg × 8', 'button'), draft],
  ['minus', sel('button[aria-label^="Repetitions: minus"]'), draft],
  ['save', sel('.dock .btn-primary'), draft],
])
// 6b mark as not done then finish -> is it saved?
scenario('s06b-uncheck-finish', { seed: 'mid', path: '/workout/active' }, [
  ['taprow', click('Set 3, 60 kg × 7', 'button'), draft],
  ['uncheck', click('Mark as not done'), draft],
  ['finish', click('Finish'), lastW],
])
// 7 add exercise mid-workout
scenario('s07-addex', { seed: 'mid', path: '/workout/active' }, [
  ['add', click('Add exercise'), text],
  ['pick', click('Squat', '[role=dialog] .row button'), draft],
])
// 9 finish -> home
scenario('s09-finish', { seed: 'mid', path: '/workout/active' }, [
  ['finish', click('Finish'), text],
  ['done', click('Done'), text],
])
// 9b finish from planned workout with layout changed (remove exercise)
scenario('s09b-finish-plan', { seed: 'year', path: '/' }, [
  ['start', sel('section[aria-label=Today] .btn-primary')],
  ['log1', sel('.dock .btn-primary')],
  ['finish', click('Finish'), text],
  ['done', click('Done'), text],
])
// 10 find a workout from a past day
scenario('s10-history', { seed: 'year', path: '/' }, [
  ['tab', click('History', 'nav[aria-label=Main] a'), text],
  ['prev', sel('button[aria-label="Previous month"]')],
  ['day', sel('section[aria-label="Training calendar"] button[aria-pressed]'), text],
  ['open', sel('button.row'), text],
])
// 11 last result for an exercise (outside workout)
scenario('s11-lastresult', { seed: 'year', path: '/' }, [
  ['stats', click('Stats', 'nav[aria-label=Main] a')],
  ['strength', click('Strength'), text],
  ['exercise', click('Bench Press', 'button.row'), text],
])
// 11b in workout: history sheet
scenario('s11b-inworkout', { seed: 'mid', path: '/workout/active' }, [
  ['lasttime', click('Last time'), text],
])
// 12 body weight from Home
scenario('s12-weight', { seed: 'year', path: '/' }, [
  ['log', click('Log weight'), bw],
  ['save', sel('[role=dialog] button[type=submit]'), bw],
])
// 13 theme
scenario('s13-theme', { seed: 'year', path: '/' }, [
  ['profile', click('Profile', 'nav[aria-label=Main] a')],
  ['settings', click('Settings', 'button.row'), text],
  ['chalk', click('Chalk'), `localStorage.getItem('gymrat-theme')+' '+document.documentElement.className+' '+document.documentElement.dataset.theme`],
])
// 14 export
scenario('s14-export', { seed: 'year', path: '/' }, [
  ['profile', click('Profile', 'nav[aria-label=Main] a')],
  ['settings', click('Settings', 'button.row')],
  ['export', click('Export all data (JSON)'), `document.querySelector('[role=status],[role=alert]')?.innerText`],
])
// range target bug probe: split with reps '8–12'
const rangeSplit = JSON.stringify([{ id: 's_seed1', name: 'Push Pull Legs', accent: 'orange', icon: 'barbell', days: [
  { id: 'd1', name: 'Push', exercises: [{ exercise_id: 'bench-press', name: 'Bench Press', muscle_group: 'chest', sets: 3, reps: '8–12' }] },
  { id: 'd2', name: 'Pull', exercises: [{ exercise_id: 'deadlift', name: 'Deadlift', muscle_group: 'back', sets: 3, reps: '5-7' }] },
  { id: 'd3', name: 'Legs', exercises: [{ exercise_id: 'squat', name: 'Squat', muscle_group: 'legs', sets: 3, reps: '6–8' }] } ] }])
scenario('s15-range', { seed: 'year', path: '/', storage: { ['gymrat_splits_' + UID]: rangeSplit } }, [
  ['start', sel('section[aria-label=Today] .btn-primary'), draft],
  ['plusreps', sel('button[aria-label^="Repetitions: plus"]'), draft],
])
// misc screens for reading
shots.push({ name: 'm-home-year', path: '/', seed: 'year', actions: [dump(text)] })
shots.push({ name: 'm-home-small', path: '/', seed: 'year', w: 375, h: 667, actions: [dump("''")] })
shots.push({ name: 'm-plus-with-plan', path: '/', seed: 'year', actionWait: 700, actions: [sel('nav[aria-label=Main] button'), dump(text)] })
shots.push({ name: 'm-aw-menu', path: '/workout/active', seed: 'mid', actionWait: 700, actions: [sel('button[aria-label^="More actions"]'), dump(text)] })
shots.push({ name: 'm-aw-cancel', path: '/workout/active', seed: 'mid', actionWait: 700, actions: [click('Cancel'), dump("''")] })
shots.push({ name: 'm-register', path: '/register', seed: 'fresh', actions: [dump(text)] })
shots.push({ name: 'm-stats-body', path: '/stats', seed: 'year', full: true, actionWait: 700, actions: [click('Body'), dump("''")] })
shots.push({ name: 'm-weight', path: '/weight', seed: 'year', actions: [dump("''")] })
shots.push({ name: 'm-settings-full', path: '/settings', seed: 'year', full: true, actions: [dump("''")] })
shots.push({ name: 'm-profile-full', path: '/profile', seed: 'year', full: true, actions: [dump("''")] })
shots.push({ name: 'm-nutrition', path: '/nutrition', seed: 'year', actions: [dump("''")] })
shots.push({ name: 'm-exercise-full', path: '/exercise/Bench%20Press', seed: 'year', full: true, actions: [dump("''")] })

writeFileSync(new URL('./spec-ux.json', import.meta.url), JSON.stringify({ base: 'http://localhost:5174', shots }, null, 1))
console.log(shots.length, 'shots')
