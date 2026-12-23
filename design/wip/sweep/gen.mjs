// Генератор спецификации для обхода экранов (только для design/wip/sweep).
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from '../../../scripts/night/seed.mjs'

const UID = 'u_nightseed0001'
const old = (f) => JSON.parse(readFileSync(new URL(`../../../scripts/night/spec-${f}.json`, import.meta.url), 'utf8')).shots
const acc = old('account'), wgt = old('weight'), pln = old('plans'), his = old('history')
const from = (arr, n) => arr.find((x) => x.name === n)
const FOOD = from(acc, 'nutrition-dark').storage
const FEW = from(wgt, 'w-few').storage
const W999 = from(wgt, 'w-999-all').storage
const MEAS = from(his, 'stats-body-light-small').storage

const btn = (t) => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(t)}).click()`
const btnS = (t) => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)})).click()`
const setVal = (sel, v) => `(()=>{const i=document.querySelector(${JSON.stringify(sel)});const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;i.focus();set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}));i.blur()})()`
const typeVal = (sel, v) => `(()=>{const i=document.querySelector(${JSON.stringify(sel)});const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}))})()`
const openPicker = "document.querySelector('.dock .btn-primary').click()"
const pick = (n) => `[...document.querySelectorAll('[role=dialog] .row button')].find(b=>b.textContent.includes('${n}')).click()`
const addMore = "[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Add exercise')&&!b.closest('.dock')).click()"
const openDay = "document.querySelectorAll('button.row[aria-expanded]:not([aria-controls])')[0].click()"
const reps7 = setVal('#set-editor input[aria-label="Repetitions"]', '7')
const bottom = 'document.scrollingElement.scrollTo(0,99999)'

// ---- длинные названия ----
const LONG_EX = 'Single-Arm Incline Dumbbell Bench Press With Pause'
const LONG_SPLIT = 'Hypertrophy Upper Lower Strength Block 4X' // 40
const LONG_DAY = 'Heavy Posterior Chain And Upper Back Day' // 40
const year = build('year'), mid = build('mid')
const splits = JSON.parse(year['gymrat_splits_' + UID])
splits[0].name = LONG_SPLIT
splits[0].days.forEach((d) => { d.name = LONG_DAY; d.exercises[0].name = LONG_EX })
const workouts = JSON.parse(year.gymrat_workouts)
for (const w of workouts.slice(0, 6)) {
  w.name = LONG_DAY
  w.exercises[0].name = LONG_EX
  w.exercises[0].sets.forEach((s) => { s.weight = 999.5; s.reps = 12 })
  w.total_volume = 999.5 * 36 + 20000
}
const draft = JSON.parse(mid['gymrat_draft_' + UID])
draft.name = LONG_DAY
draft.exercises[0].name = LONG_EX
draft.exercises[0].sets.forEach((s) => { s.weight = 999.5; s.reps = 12 })
draft.exercises[1].name = LONG_EX
draft.exercises[1].sets.forEach((s) => { s.weight = 999.5 })
draft.exercises[1].sets[0].reps = 12
const profiles = JSON.parse(year.gymrat_profiles); profiles[UID].bodyweight = 999.5
const lifts = JSON.parse(year['gymrat_lifts_' + UID]); lifts[LONG_EX] = 999.5
const e1 = JSON.parse(year['gymrat_e1rm_' + UID]); e1[LONG_EX] = 1399
const LONG = {
  ['gymrat_splits_' + UID]: JSON.stringify(splits),
  gymrat_workouts: JSON.stringify(workouts),
  gymrat_profiles: JSON.stringify(profiles),
  ['gymrat_lifts_' + UID]: JSON.stringify(lifts),
  ['gymrat_e1rm_' + UID]: JSON.stringify(e1),
}
const LONGDRAFT = { ...LONG, ['gymrat_draft_' + UID]: JSON.stringify(draft) }
const NOPLAN = { ['gymrat_splits_' + UID]: '[]', ['gymrat_split_prefs_' + UID]: JSON.stringify({ activeId: null, builtinHidden: true, convertedId: null }) }

// cond: какие условия (по умолчанию ABC)
const S = [
  // главный
  { k: 'home', path: '/', full: true },
  { k: 'home-fold', path: '/' },
  { k: 'home-empty', path: '/', seed: 'empty', full: true },
  { k: 'home-noplan', path: '/', storage: NOPLAN, full: true },
  { k: 'home-draft', path: '/', seed: 'mid', full: true },
  { k: 'home-huge', path: '/', seed: 'huge', full: true, cond: 'AC' },
  { k: 'home-long', path: '/', storage: LONG, full: true, cond: 'AB' },
  { k: 'home-longdraft', path: '/', seed: 'mid', storage: LONGDRAFT, cond: 'A' },
  // активная тренировка
  { k: 'aw-fold', path: '/workout/active', seed: 'mid' },
  { k: 'aw-full', path: '/workout/active', seed: 'mid', full: true },
  { k: 'aw-rest', path: '/workout/active', seed: 'mid', actionWait: 1000, actions: [reps7, "[...document.querySelectorAll('.dock button')].pop().click()"] },
  { k: 'aw-menu', path: '/workout/active', seed: 'mid', actions: ["document.querySelector('#set-editor').closest('section').querySelector('button[aria-label^=\"More actions\"]').click()"] },
  { k: 'aw-editlogged', path: '/workout/active', seed: 'mid', actions: ["document.querySelector('#set-editor').closest('section').querySelector('button[aria-label*=\", logged\"]').click()"] },
  { k: 'aw-unlogged', path: '/workout/active', seed: 'mid', actionWait: 900, actions: [reps7, btn('Finish')] },
  { k: 'aw-sethistory', path: '/workout/active', seed: 'mid', actions: ["document.querySelector('button[aria-label*=\"istory\"]').click()"] },
  { k: 'aw-long-fold', path: '/workout/active', seed: 'mid', storage: LONGDRAFT, cond: 'ABC' },
  { k: 'aw-long-full', path: '/workout/active', seed: 'mid', storage: LONGDRAFT, full: true, cond: 'A' },
  { k: 'aw-long-rest', path: '/workout/active', seed: 'mid', storage: LONGDRAFT, actionWait: 1000, cond: 'A', actions: [reps7, "[...document.querySelectorAll('.dock button')].pop().click()"] },
  { k: 'finish', path: '/workout/active', seed: 'mid', full: true, wait: 1500, actionWait: 1200, actions: [btn('Finish'), "(()=>{const b=[...document.querySelectorAll('.sheet button')].pop(); if(b) b.click()})()", '1'] },
  { k: 'finish-fold', path: '/workout/active', seed: 'mid', wait: 1500, actionWait: 1200, actions: [btn('Finish'), "(()=>{const b=[...document.querySelectorAll('.sheet button')].pop(); if(b) b.click()})()", '1'] },
  { k: 'finish-long', path: '/workout/active', seed: 'mid', storage: LONGDRAFT, full: true, wait: 1500, actionWait: 1200, cond: 'A', actions: [btn('Finish'), "(()=>{const b=[...document.querySelectorAll('.sheet button')].pop(); if(b) b.click()})()", '1'] },
  // планы
  { k: 'plans', path: '/dashboard', full: true },
  { k: 'plans-empty', path: '/dashboard', seed: 'empty', full: true },
  { k: 'plans-menu', path: '/dashboard', actions: ["document.querySelector('[aria-label^=\"More actions\"]').click()"] },
  { k: 'plans-long', path: '/dashboard', storage: LONG, full: true, cond: 'AB' },
  { k: 'split-presets', path: '/split/new', full: true },
  { k: 'split-open', path: '/split/s_seed1', full: true, actions: [openDay] },
  { k: 'split-fold', path: '/split/s_seed1' },
  { k: 'split-color', path: '/split/s_seed1', full: true, actions: ["document.querySelector('[aria-controls=split-color-grid]').click()"] },
  { k: 'split-icon', path: '/split/s_seed1', full: true, actions: ["document.querySelector('[aria-controls=split-icon-grid]').click()"] },
  { k: 'split-exmenu', path: '/split/s_seed1', actions: [openDay, "document.querySelector('[aria-label^=\"More actions for\"]').click()"] },
  { k: 'split-long', path: '/split/s_seed1', storage: LONG, full: true, actions: [openDay], cond: 'AB' },
  // сборка и выбор упражнения
  { k: 'build-empty', path: '/workout/new' },
  { k: 'build-list', path: '/workout/new', full: true, actionWait: 500, actions: [openPicker, pick('Bench Press'), addMore, pick('Incline Dumbbell'), addMore, pick('Squat')] },
  { k: 'picker', path: '/workout/new', actions: [openPicker] },
  { k: 'picker-search', path: '/workout/new', actions: [openPicker, typeVal('input[type=search]', 'press')] },
  { k: 'picker-notfound', path: '/workout/new', actions: [openPicker, typeVal('input[type=search]', 'Zercher carry')] },
  { k: 'picker-filter', path: '/workout/new', actions: [openPicker, "[...document.querySelectorAll('.chip')].find(b=>b.textContent==='Legs').click()", "[...document.querySelectorAll('.chip')].find(b=>b.textContent==='Machine').click()"] },
  { k: 'picker-create', path: '/workout/new', actions: [openPicker, "[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.includes('Create custom')).click()"] },
  { k: 'picker-create-btm', path: '/workout/new', actions: [openPicker, "[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.includes('Create custom')).click()", "document.querySelectorAll('[role=dialog] *').forEach(e=>{if(e.scrollHeight>e.clientHeight+4)e.scrollTop=99999})"], cond: 'AB' },
  // история
  { k: 'history', path: '/history', full: true, maxH: 2800 },
  { k: 'history-day', path: '/history', actions: ["[...document.querySelectorAll('button[aria-pressed]')].find(b => /workout/.test(b.getAttribute('aria-label')||'')).click()", bottom] },
  { k: 'history-empty', path: '/history', seed: 'empty' },
  { k: 'history-huge', path: '/history', seed: 'huge', full: true, maxH: 2800, cond: 'AC' },
  { k: 'history-long', path: '/history', storage: LONG, full: true, maxH: 2800, cond: 'AB' },
  { k: 'detail', path: '/history/w_seed0000', full: true },
  { k: 'detail-delete', path: '/history/w_seed0000', actions: [btn('Delete workout')] },
  { k: 'detail-long', path: '/history/w_seed0000', storage: LONG, full: true, cond: 'AB' },
  // статистика
  { k: 'stats', path: '/stats', full: true, wait: 2500 },
  { k: 'stats-strength', path: '/stats', full: true, wait: 2000, actionWait: 1500, actions: [btn('Strength'), '1'] },
  { k: 'stats-body', path: '/stats', full: true, wait: 2000, actionWait: 1500, storage: MEAS, actions: [btn('Body'), '1'] },
  { k: 'stats-empty', path: '/stats', seed: 'empty', full: true },
  { k: 'stats-huge', path: '/stats', seed: 'huge', full: true, wait: 3000, cond: 'AC' },
  { k: 'exercise', path: '/exercise/Bench%20Press', full: true, maxH: 4200, wait: 2500 },
  { k: 'exercise-empty', path: '/exercise/Bench%20Press', seed: 'empty', full: true },
  { k: 'exercise-huge', path: '/exercise/Squat', seed: 'huge', full: true, maxH: 4200, wait: 3000, cond: 'AC' },
  { k: 'exercise-long', path: '/exercise/' + encodeURIComponent(LONG_EX), storage: LONG, full: true, maxH: 2800, wait: 2500, cond: 'AB' },
  { k: 'ranks', path: '/ranks', full: true, maxH: 4200 },
  // профиль и настройки
  { k: 'profile', path: '/profile', full: true },
  { k: 'profile-empty', path: '/profile', seed: 'empty', full: true },
  { k: 'profile-long', path: '/profile', storage: LONG, full: true, cond: 'A' },
  { k: 'settings', path: '/settings', full: true },
  { k: 'settings-themes', path: '/settings', full: true, actions: [btnS('More themes')] },
  { k: 'settings-bottom', path: '/settings', actions: [bottom] },
  { k: 'settings-delete', path: '/settings', actions: [bottom, btnS('Delete account')] },
  // питание
  { k: 'nutrition', path: '/nutrition', full: true, storage: FOOD, wait: 2800 },
  { k: 'nutrition-empty', path: '/nutrition', seed: 'empty', full: true, wait: 2800 },
  { k: 'nutrition-add', path: '/nutrition', storage: FOOD, actions: [btnS('Add food')] },
  { k: 'nutrition-add-search', path: '/nutrition', storage: FOOD, actionWait: 1500, actions: [btnS('Add food'), typeVal('input[type=search]', 'chick')] },
  { k: 'nutrition-add-selected', path: '/nutrition', storage: FOOD, actions: [btnS('Add food'), "document.querySelector('[role=dialog] ul button').click()"] },
  { k: 'nutrition-add-custom', path: '/nutrition', storage: FOOD, actions: [btnS('Add food'), btnS('Custom food'), btnS('Add to log')] },
  { k: 'nutrition-goal', path: '/nutrition', storage: FOOD, actions: [btnS('Edit daily goal')] },
  { k: 'nutrition-goal-btm', path: '/nutrition', storage: FOOD, actions: [btnS('Edit daily goal'), "document.querySelectorAll('[role=dialog] *, [role=dialog]').forEach(e=>{if(e.scrollHeight>e.clientHeight+4)e.scrollTop=99999})"], cond: 'AB' },
  // вес
  { k: 'weight', path: '/weight', full: true, wait: 3000 },
  { k: 'weight-fold', path: '/weight', wait: 3000 },
  { k: 'weight-few', path: '/weight', storage: FEW, full: true, wait: 3000 },
  { k: 'weight-empty', path: '/weight', seed: 'empty', full: true, wait: 2500 },
  { k: 'weight-999', path: '/weight', storage: W999, full: true, maxH: 2800, wait: 3000, cond: 'AB' },
  { k: 'weight-sheet-add', path: '/weight', wait: 2500, actionWait: 900, actions: [openPicker] },
  { k: 'weight-sheet-edit', path: '/weight', wait: 2500, actionWait: 900, actions: ["document.querySelector('ul .row').click()"] },
  // первый запуск, вход
  { k: 'onboarding', path: '/', seed: 'empty', storage: { ['grind_onboarded_' + UID]: '' } },
  { k: 'onboarding-full', path: '/', seed: 'empty', storage: { ['grind_onboarded_' + UID]: '' }, full: true, cond: 'AB' },
  { k: 'onboarding-error', path: '/', seed: 'empty', storage: { ['grind_onboarded_' + UID]: '' }, actions: [btnS('Save and start')] },
  { k: 'onboarding-error-btm', path: '/', seed: 'empty', storage: { ['grind_onboarded_' + UID]: '' }, actions: [btnS('Save and start'), "document.querySelectorAll('[role=dialog] *, [role=dialog]').forEach(e=>{if(e.scrollHeight>e.clientHeight+4)e.scrollTop=99999})"], cond: 'AB' },
  { k: 'tutorial', path: '/', seed: 'empty', storage: { ['grind_tutorial_' + UID]: '' } },
  { k: 'tutorial-year', path: '/', storage: { ['grind_tutorial_' + UID]: '' } },
  { k: 'first-launch', path: '/', seed: 'fresh' },
  { k: 'login', path: '/login', seed: 'fresh', full: true },
  { k: 'login-filled', path: '/login', seed: 'fresh', actions: [typeVal('#login-password', 'hunter22'), btnS('Show')] },
  { k: 'register', path: '/register', seed: 'fresh', full: true },
]

const COND = {
  A: { w: 375, h: 667, theme: 'chalk', fontScale: 1.35 },
  B: { w: 375, h: 667, fontScale: 1.35 },
  C: { w: 430, h: 932 },
}
const shots = []
for (const s of S) {
  const { k, cond = 'ABC', ...rest } = s
  for (const c of cond) shots.push({ name: `${k}__${c}`, dpr: 1, ...rest, ...COND[c] })
}
writeFileSync(new URL('./spec-sweep.json', import.meta.url), JSON.stringify({ base: 'http://localhost:5174', shots }))
console.log(shots.length, 'shots')
