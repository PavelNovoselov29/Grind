import { writeFileSync, readFileSync } from 'node:fs'
const UID = 'u_nightseed0001'
const click = (text, scope = 'button,a') =>
  `(()=>{const all=[...document.querySelectorAll(${JSON.stringify(scope)})].filter(e=>e.getClientRects().length);const t=${JSON.stringify(text)};const b=all.find(e=>e.innerText.trim()===t)||all.find(e=>e.innerText.includes(t))||all.find(e=>(e.getAttribute('aria-label')||'').includes(t));if(!b)throw new Error('NOT FOUND: '+t);b.click()})()`
const sel = (s) => `(()=>{const b=document.querySelector(${JSON.stringify(s)});if(!b)throw new Error('NO SEL: '+${JSON.stringify(s)});b.click()})()`
const dump = (extra = "''") =>
  `console.error('DUMP '+JSON.stringify({hash:location.hash,dock:(document.querySelector('.dock')||{}).innerText,dialog:[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map(d=>d.getAttribute('aria-label')),extra:${extra}}))`
const draft = `(()=>{try{const d=JSON.parse(localStorage.getItem('gymrat_draft_${UID}'));return d?d.exercises.map(e=>e.name+': '+e.sets.map(s=>(s.weight||'_')+'x'+(s.reps||'_')+(s.done?'✓':'')).join(' ')):null}catch(e){return String(e)}})()`
const newest = `(()=>{const w=JSON.parse(localStorage.getItem('gymrat_workouts'));const x=[...w].sort((a,b)=>String(b.finished_at).localeCompare(String(a.finished_at)))[0];return {n:w.length,name:x.name,at:x.finished_at,ex:x.exercises.map(e=>e.name+': '+e.sets.map(s=>s.weight+'x'+s.reps).join(' '))}})()`
const text = `document.body.innerText.slice(0,500)`
const inputs = `[...document.querySelectorAll('#set-editor input')].map(i=>i.value)`
const shots = [
  { name: 'x-uncheck-finish', seed: 'mid', path: '/workout/active', actionWait: 800, actions: [click('Set 3, 60 kg × 7', 'button'), click('Mark as not done'), click('Finish'), dump(newest)] },
  { name: 'x-empty-first', seed: 'empty', path: '/', actionWait: 800, actions: [dump(text)] },
  { name: 'x-empty-first-set', seed: 'empty', path: '/', actionWait: 800, actions: [sel('nav[aria-label=Main] button'), click('Add first exercise'), click('Bench Press', '[role=dialog] .row button'), dump(inputs)] },
  { name: 'x-delete-prefilled', seed: 'year', path: '/', actionWait: 800, actions: [sel('section[aria-label=Today] .btn-primary'), click('Delete set'), dump(draft)] },
  { name: 'x-picker-midworkout', seed: 'mid', path: '/workout/active', actionWait: 800, actions: [click('Add exercise'), dump(`document.activeElement.tagName+' '+(document.activeElement.getAttribute('aria-label')||'')`)] },
  { name: 'x-confirm-focus', seed: 'mid', path: '/workout/active', actionWait: 800, actions: [click('Cancel'), dump(`document.activeElement.tagName+' '+document.activeElement.innerText`)] },
  { name: 'x-finish-alldone', seed: 'mid', path: '/workout/active', actionWait: 700, actions: [sel('.dock .btn-primary'), sel('.dock .btn-primary'), sel('.dock .btn-primary'), sel('.dock .btn-primary'), dump("''")] },
  { name: 'x-home-draft', seed: 'mid', path: '/', actions: [dump(text)] },
  { name: 'x-plans', seed: 'year', path: '/dashboard', actions: [dump("''")] },
  { name: 'x-history-day', seed: 'year', path: '/history', actionWait: 700, actions: [sel('section[aria-label="Training calendar"] button[aria-pressed]'), dump("''")] },
  { name: 'x-settings', seed: 'year', path: '/settings', full: true, actions: [dump("''")] },
  { name: 'x-profile', seed: 'year', path: '/profile', full: true, actions: [dump("''")] },
  { name: 'x-aw-menu', seed: 'mid', path: '/workout/active', actionWait: 700, actions: [sel('button[aria-label^="More actions"]'), dump("''")] },
]
writeFileSync(new URL('./spec-ux2.json', import.meta.url), JSON.stringify({ base: 'http://localhost:5174', shots }, null, 1))
