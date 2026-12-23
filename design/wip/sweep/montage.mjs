// Склейка снимков в контактные листы (A|B|C рядом, длинные страницы — плитками).
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const dir = resolve('.')
const out = resolve('sheets')
const filter = process.argv[2]
mkdirSync(out, { recursive: true })
const TILE = 1400, MAXW = 1560, GAP = 10, CAP = 22
const files = readdirSync(dir).filter((f) => /__[ABC]\.png$/.test(f))
const groups = {}
for (const f of files) {
  const [k, c] = f.replace('.png', '').split('__')
  if (filter && !k.includes(filter)) continue
  const b = readFileSync(join(dir, f))
  ;(groups[k] ||= []).push({ f, c, w: b.readUInt32BE(16), h: b.readUInt32BE(20) })
}
const jobs = []
for (const k of Object.keys(groups).sort()) {
  const tiles = []
  for (const im of groups[k].sort((a, b) => a.c.localeCompare(b.c)))
    for (let y = 0; y < im.h; y += TILE) tiles.push({ ...im, y, th: Math.min(TILE, im.h - y) })
  const sheets = [[]]
  let x = GAP
  for (const t of tiles) {
    if (x + t.w + GAP > MAXW && sheets.at(-1).length) { sheets.push([]); x = GAP }
    sheets.at(-1).push(t); x += t.w + GAP
  }
  sheets.forEach((sh, i) => {
    const W = sh.reduce((s, t) => s + t.w + GAP, GAP)
    const H = Math.max(...sh.map((t) => t.th)) + CAP + GAP
    const html = `<!doctype html><body style="margin:0;background:#f0f;font:14px/22px monospace;color:#fff;display:flex;gap:${GAP}px;padding:0 ${GAP}px;align-items:flex-start">` +
      sh.map((t) => `<div><div style="height:${CAP}px;background:#000;white-space:nowrap;overflow:hidden;width:${t.w}px">${t.c} ${k} y=${t.y}</div><div style="width:${t.w}px;height:${t.th}px;background:url('${pathToFileURL(join(dir, t.f)).href}') 0 -${t.y}px no-repeat"></div></div>`).join('') + '</body>'
    const name = `${k}${sheets.length > 1 ? '_' + (i + 1) : ''}`
    const hp = join(out, name + '.html')
    writeFileSync(hp, html)
    jobs.push({ name, hp, W, H })
  })
}
let idx = 0
async function worker(n) {
  while (idx < jobs.length) {
    const j = jobs[idx++]
    const prof = join(tmpdir(), 'sweep-montage-' + n + '-' + Date.now())
    await new Promise((res) => {
      const p = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${prof}`, `--window-size=${j.W},${j.H}`, `--screenshot=${join(out, j.name + '.png')}`, pathToFileURL(j.hp).href], { stdio: 'ignore' })
      p.on('exit', res)
    })
    try { rmSync(prof, { recursive: true, force: true }) } catch {}
    try { rmSync(j.hp) } catch {}
  }
}
await Promise.all([0, 1, 2, 3].map(worker))
console.log(jobs.map((j) => `${j.name} ${j.W}x${j.H}`).join('\n'))
