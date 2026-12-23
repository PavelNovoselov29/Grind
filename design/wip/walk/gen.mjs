import { writeFileSync } from 'node:fs'
const click = (text, scope = 'button,a') =>
  `(()=>{const all=[...document.querySelectorAll(${JSON.stringify(scope)})].filter(e=>e.getClientRects().length);const t=${JSON.stringify(text)};const b=all.find(e=>e.innerText.trim()===t)||all.find(e=>e.innerText.includes(t))||all.find(e=>(e.getAttribute('aria-label')||'').includes(t));if(!b)throw new Error('NOT FOUND: '+t);b.click()})()`
const times = (js, n) => Array(n).fill(js)
const plusW = click('Weight in kilograms: plus', '#set-editor button')
const plusR = click('Repetitions: plus', '#set-editor button')
const log = `(()=>{const b=document.querySelector('.dock .btn-primary');if(!b||b.disabled)throw new Error('LOG DISABLED: '+(b&&b.innerText));b.click()})()`
const skip = `(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.innerText.trim()==='Skip');if(b)b.click()})()`
const pick = (name) => [click(name, '[role=dialog] .row button')]
const first = [`document.querySelector('nav[aria-label=Main] button').click()`, click('Add first exercise'), ...pick('Bench Press'), ...times(plusW, 8), ...times(plusR, 8)]
const ex1 = [...first, log, skip, log, skip, log, skip]
const ex2 = [...ex1, click('Add exercise'), ...pick('Overhead Press'), ...times(plusW, 4), ...times(plusR, 8), log, skip, log, skip]
const ex3 = [...ex2, click('Add exercise'), ...pick('Pull-up'), ...times(plusR, 6), log, skip]
const fin = [...ex3, click('Finish')]
const shots = [
  { name: 'w01-first-launch', actions: [] },
  { name: 'w02-first-set-filled', actions: first },
  { name: 'w03-after-ex1', actions: ex1 },
  { name: 'w04-after-ex3', actions: ex3, full: true },
  { name: 'w05-finish', actions: fin, full: true },
  { name: 'w06-home-after', actions: [...fin, click('Back to Home')] },
  { name: 'w07-history', actions: [...fin, click('Open history')] },
  { name: 'w08-stats', actions: [...fin, click('Back to Home'), click('Stats', 'nav button, nav a')] },
].map((s) => ({ seed: 'empty', path: '/', wait: 1200, actionWait: 350, ...s }))
writeFileSync(new URL('./spec-walk.json', import.meta.url), JSON.stringify({ base: 'http://localhost:5174', shots }, null, 1))
