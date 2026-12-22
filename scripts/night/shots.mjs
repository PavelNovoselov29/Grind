// Snímky obrazovek přes headless Chrome (DevTools protokol), bez závislostí.
// Na tomhle stroji není Mac ani iOS simulátor, takže appku fotíme jako web
// ve velikosti iPhonu. Je to stejný kód, který v telefonu běží ve webview —
// liší se jen systémové věci (klávesnice, haptika, safe-area).
//
//   node scripts/night/shots.mjs <spec.json> <výstupní složka> [filtr názvu]
//
// spec = { base, shots: [{ name, path, seed, w, h, theme, scheme, fontScale,
//          wait, actions: ["js…"], full }] }
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from './seed.mjs'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const [specPath, outDir, filter] = process.argv.slice(2)
const spec = JSON.parse(readFileSync(specPath, 'utf8'))
mkdirSync(outDir, { recursive: true })

const port = 9300 + Math.floor(Math.random() * 400)
const profile = join(tmpdir(), 'grind-shots-' + port)
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--hide-scrollbars',
    '--disable-gpu',
    '--force-color-profile=srgb',
    'about:blank',
  ],
  { stdio: 'ignore' }
)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
      const page = list.find((t) => t.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {
      /* Chrome ještě nenaběhl */
    }
    await sleep(200)
  }
  throw new Error('Chrome se nespustil')
}

const ws = new WebSocket(await connect())
await new Promise((r) => (ws.onopen = r))
let nextId = 1
const pending = new Map()
const errors = []
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id)
    pending.delete(msg.id)
    msg.error ? rej(new Error(msg.error.message)) : res(msg.result)
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text)
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '))
  }
}
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = nextId++
    pending.set(id, { res, rej })
    ws.send(JSON.stringify({ id, method, params }))
  })

await send('Page.enable')
await send('Runtime.enable')

const report = []
let scriptId = null
for (const shot of spec.shots) {
  if (filter && !shot.name.includes(filter)) continue
  const w = shot.w || 390
  const h = shot.h || 844
  errors.length = 0
  await send('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    deviceScaleFactor: shot.dpr || 2,
    mobile: true,
  })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: shot.scheme || 'dark' },
      { name: 'prefers-reduced-motion', value: shot.motion ? 'no-preference' : 'reduce' },
    ],
  })
  const storage = { ...build(shot.seed || 'year') }
  if (shot.theme) storage['gymrat-theme'] = shot.theme
  Object.assign(storage, shot.storage || {})
  if (scriptId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId })
  // Úložiště se plní před prvním skriptem stránky, takže appka nastartuje
  // rovnou „se starými daty" — stejně jako po aktualizaci v telefonu.
  const inject = `(() => { try { if (location.protocol.startsWith('http')) { localStorage.clear(); const s = ${JSON.stringify(
    storage
  )}; for (const k in s) localStorage.setItem(k, s[k]); ${
    shot.fontScale ? `document.documentElement.style.fontSize='${shot.fontScale * 100}%';` : ''
  } } } catch (e) {} })()`
  scriptId = (await send('Page.addScriptToEvaluateOnNewDocument', { source: inject })).identifier
  await send('Page.navigate', { url: 'about:blank' })
  await sleep(100)
  await send('Page.navigate', { url: spec.base + '/#' + shot.path })
  await sleep(shot.wait || 1500)
  // Velké písmo až po startu: typeScale.js si kořenovou velikost při
  // načtení nastaví sám, takže dřívější zásah přepsal.
  if (shot.fontScale) {
    await send('Runtime.evaluate', {
      expression: `document.documentElement.style.fontSize='${Math.round(17 * shot.fontScale)}px'`,
    })
    await sleep(300)
  }
  for (const js of shot.actions || []) {
    const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, userGesture: true })
    if (r.exceptionDetails) errors.push('action: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text))
    await sleep(shot.actionWait || 600)
  }
  let clip
  if (shot.full) {
    const m = await send('Page.getLayoutMetrics')
    const fullH = Math.min(Math.ceil(m.cssContentSize.height), shot.maxH || 5000)
    clip = { x: 0, y: 0, width: w, height: fullH, scale: 1 }
  }
  const png = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: !!shot.full,
    ...(clip ? { clip } : {}),
  })
  const file = resolve(outDir, shot.name + '.png')
  writeFileSync(file, Buffer.from(png.data, 'base64'))
  // Přetečení do šířky je nejčastější rozbití na malém telefonu — hlásíme ho.
  const overflow = await send('Runtime.evaluate', {
    expression: 'document.documentElement.scrollWidth - document.documentElement.clientWidth',
    returnByValue: true,
  })
  report.push({ name: shot.name, overflowX: overflow.result.value, errors: [...new Set(errors)].slice(0, 5) })
  console.log(shot.name, overflow.result.value ? `PŘETEČENÍ ${overflow.result.value}px` : 'ok', errors.length ? `chyby: ${errors[0]}` : '')
}

writeFileSync(resolve(outDir, '_report.json'), JSON.stringify(report, null, 1))
ws.close()
chrome.kill()
await sleep(300)
try {
  rmSync(profile, { recursive: true, force: true })
} catch {
  /* profil Chrome se smaže příště */
}
