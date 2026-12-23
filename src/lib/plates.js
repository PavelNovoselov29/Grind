// =============================================================
//  KOTOUČE NA OSE — co naložit na JEDNU stranu, aby vyšla váha série.
//  Ušetří počítání mezi sériemi (90 s pauzy, hlava po těžké sérii).
//  Čistá funkce bez Reactu, ať jde testovat (tests/workoutLogic.test.js).
// =============================================================

// Olympijská osa. Kdo má jinou (ženská 15 kg, EZ osa), uvidí vedle obrázku
// i text s váhou na stranu a snadno si rozdíl dopočítá.
export const BAR_KG = 20
// Běžná sada v posilovně, od nejtěžšího. Barvy podle soutěžních kotoučů.
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
// Výška kotouče v obrázku (podíl plné výšky) a šířka v px.
export const PLATE_LOOK = {
  25: { color: '#d6362b', h: 1, w: 16, label: '25' },
  20: { color: '#2e62c9', h: 1, w: 20, label: '20' },
  15: { color: '#e5b62a', h: 0.9, w: 16, label: '15' },
  10: { color: '#2f9a55', h: 0.78, w: 16, label: '10' },
  5: { color: '#f2f2f2', h: 0.6, w: 14, label: '5' },
  2.5: { color: '#5b6068', h: 0.48, w: 12, label: '2.5' },
  1.25: { color: '#b9bcc1', h: 0.38, w: 10, label: '1.25' },
}

// total = celková váha série v kg (osa + kotouče).
// Vrací { plates: [25, 5, …], perSide, exact } nebo null, když se váha na
// osu naložit nedá (lehčí než osa, nesmysl).
//   exact = false → sadou kotoučů to přesně nevyjde; `plates` je nejbližší
//   nižší naložení a `perSide` skutečně požadovaná váha na stranu.
export function platesPerSide(total, bar = BAR_KG) {
  const t = Number(total)
  if (!Number.isFinite(t) || t < bar || t > 600) return null
  const perSide = (t - bar) / 2
  // Počítáme v gramech, ať 1.25 + 2.5 nedá 3.7499999.
  let left = Math.round(perSide * 1000)
  const plates = []
  for (const p of PLATES) {
    const g = p * 1000
    while (left >= g) {
      plates.push(p)
      left -= g
    }
  }
  return { plates, perSide, exact: left === 0 }
}

// „20 + 2.5" — text vedle obrázku (barva nesmí být jediný nositel informace).
export function platesText(plates) {
  if (!plates.length) return 'empty bar'
  const groups = []
  for (const p of plates) {
    const last = groups[groups.length - 1]
    if (last && last.p === p) last.n++
    else groups.push({ p, n: 1 })
  }
  return groups.map((g) => (g.n > 1 ? `${g.n}×${g.p}` : String(g.p))).join(' + ')
}
