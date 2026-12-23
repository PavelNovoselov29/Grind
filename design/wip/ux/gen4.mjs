import { writeFileSync } from 'node:fs'
const click = (text, scope = 'button,a') =>
  `(()=>{const all=[...document.querySelectorAll(${JSON.stringify(scope)})].filter(e=>e.getClientRects().length);const t=${JSON.stringify(text)};const b=all.find(e=>e.innerText.trim()===t)||all.find(e=>e.innerText.includes(t))||all.find(e=>(e.getAttribute('aria-label')||'').includes(t));if(!b)throw new Error('NOT FOUND: '+t);b.click()})()`
const sel = (s) => `(()=>{const b=document.querySelector(${JSON.stringify(s)});if(!b)throw new Error('NO SEL: '+${JSON.stringify(s)});b.click()})()`
const dump = (extra = "''") => `console.error('DUMP '+JSON.stringify({hash:location.hash,dock:(document.querySelector('.dock')||{}).innerText,dialog:[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map(d=>d.getAttribute('aria-label')+' :: '+d.innerText.slice(0,300)),extra:${extra}}))`
const text = `document.body.innerText.slice(0,600)`
const shots = [
  { name: 'y-nutrition-cold-back', seed: 'year', path: '/nutrition', actionWait: 800, actions: [click('Back'), dump(text)] },
  { name: 'y-ranks-cold-back', seed: 'year', path: '/ranks', actionWait: 800, actions: [click('Back'), dump("''")] },
  { name: 'y-delete-logged-set', seed: 'mid', path: '/workout/active', actionWait: 800, actions: [click('Set 3, 60 kg × 7', 'button'), sel('section[aria-label="Bench Press"] button[aria-label^="More actions"]'), dump("''")] },
  { name: 'y-empty-first-set', seed: 'empty', path: '/', actionWait: 800, actions: [sel('nav[aria-label=Main] button'), click('Add first exercise'), click('Bench Press', '[role=dialog] .row button'), dump(`[...document.querySelectorAll('#set-editor input')].map(i=>i.value+'|'+i.placeholder)`)] },
  { name: 'y-more-themes', seed: 'year', path: '/settings', actionWait: 800, actions: [click('More themes'), dump(text)] },
  { name: 'y-stats-body', seed: 'year', path: '/stats', full: true, actionWait: 800, actions: [click('Body'), dump(`document.body.innerText.slice(0,900)`)] },
  { name: 'y-profile', seed: 'year', path: '/profile', full: true, actions: [dump(text)] },
  { name: 'y-first-launch', seed: 'fresh', path: '/', actions: [dump(text)] },
  { name: 'y-detail-from-home-back', seed: 'year', path: '/', actionWait: 800, actions: [click('Last workout'), click('Back'), dump("''")] },
  { name: 'y-unlogged-sheet', seed: 'mid', path: '/workout/active', actionWait: 800, actions: [click('Set 3, 60 kg × 7', 'button'), click('Mark as not done'), click('Finish'), dump("''")] },
]
writeFileSync(new URL('./spec-ux4.json', import.meta.url), JSON.stringify({ base: 'http://localhost:5174', shots }, null, 1))
