// Kontrola kontrastu barevných tokenů (WCAG 2.x) přímo z src/index.css.
// Text musí mít aspoň 4.5:1, velký text a ovládací prvky aspoň 3:1.
//   node scripts/night/contrast.mjs        → tabulka + návratový kód 1 při chybě
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8')
const blocks = {}
for (const m of css.matchAll(/((?::root,\s*)?\[data-theme='(\w+)'\])\s*\{([^}]*)\}/g)) {
  const vars = {}
  for (const v of m[3].matchAll(/--color-([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g)) vars[v[1]] = [+v[2], +v[3], +v[4]]
  blocks[m[2]] = vars
}
const lum = ([r, g, b]) => {
  const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const mix = (fg, bg, alpha) => fg.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha)))

// [popředí, pozadí, minimum, k čemu to je]
const PAIRS = [
  ['ink', 'bg', 4.5, 'text na pozadí'],
  ['ink', 'card', 4.5, 'text na kartě'],
  ['ink', 'raised', 4.5, 'text na ovládacím prvku'],
  ['ink2', 'bg', 4.5, 'vedlejší text na pozadí'],
  ['ink2', 'card', 4.5, 'vedlejší text na kartě'],
  ['ink2', 'raised', 4.5, 'vedlejší text na prvku'],
  ['ink3', 'card', 3, 'neaktivní ikona / zástupný text'],
  ['ink3', 'bg', 3, 'neaktivní ikona na pozadí'],
  ['on-accent', 'accent', 4.5, 'text hlavního tlačítka'],
  ['on-accent', 'accent-dim', 4.5, 'text stisknutého tlačítka'],
  ['accent', 'bg', 3, 'akcent jako prvek na pozadí'],
  ['accent', 'card', 3, 'akcent jako prvek na kartě'],
  ['success', 'card', 4.5, 'text úspěchu'],
  ['success', 'bg', 4.5, 'text úspěchu na pozadí'],
  ['warn', 'card', 4.5, 'text varování'],
  ['danger', 'card', 4.5, 'text chyby'],
  ['danger', 'bg', 4.5, 'text chyby na pozadí'],
  ['pr', 'card', 4.5, 'text rekordu'],
  ['gold', 'card', 4.5, 'text XP'],
  ['bg', 'ink', 4.5, 'vybraný chip (obrácené barvy)'],
]

let failed = 0
const base = blocks.black
for (const [name, own] of Object.entries(blocks)) {
  const t = { ...base, ...own }
  console.log(`\n${name}`)
  for (const [fg, bg, min, what] of PAIRS) {
    const r = ratio(t[fg], t[bg])
    const ok = r >= min
    if (!ok) failed++
    console.log(`  ${ok ? 'ok ' : 'NE '} ${r.toFixed(2).padStart(5)} (min ${min})  ${fg} / ${bg} — ${what}`)
  }
  // Hotová série: text úspěchu na kartě s 10% zeleným nádechem.
  const doneBg = mix(t.success, t.card, 0.1)
  const r = ratio(t.success, doneBg)
  if (r < 4.5) failed++
  console.log(`  ${r >= 4.5 ? 'ok ' : 'NE '} ${r.toFixed(2).padStart(5)} (min 4.5)  success / hotová série`)
}
console.log(failed ? `\n${failed} dvojic pod limitem` : '\nvšechny dvojice v limitu')
process.exit(failed ? 1 : 0)
