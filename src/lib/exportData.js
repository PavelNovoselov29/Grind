// Export dat — stažení tréninků (a váhy/měr) jako JSON nebo CSV přímo
// v prohlížeči (bez serveru).

// Spustí stažení textového souboru.
export function downloadFile(filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// Název souboru s dnešním datem.
export function stamp(prefix, ext) {
  return `${prefix}-${new Date().toISOString().slice(0, 10)}.${ext}`
}

// CSV z tréninků — jeden řádek na sérii.
export function workoutsToCSV(workouts) {
  const esc = (v) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = [
    ['date', 'workout', 'exercise', 'set', 'weight_kg', 'reps', 'rir', 'warmup', 'note'],
  ]
  for (const w of workouts) {
    const date = new Date(w.finished_at).toISOString().slice(0, 10)
    for (const ex of w.exercises || []) {
      ;(ex.sets || []).forEach((s, i) => {
        rows.push([
          date,
          w.name,
          ex.name,
          i + 1,
          s.weight ?? '',
          s.reps ?? '',
          s.rir ?? '',
          s.is_warmup ? 'yes' : '',
          ex.note ?? '',
        ])
      })
    }
  }
  return rows.map((r) => r.map(esc).join(',')).join('\n')
}

// Posbírá všechno, co si člověk v appce vytvořil, do jednoho objektu.
// `be` = modul backendu (předává se zvenku kvůli testům).
// Vrací { data } nebo { error }: když se některá část nenačte, záloha se
// NEVYTVOŘÍ. Dřív výpadek sítě vyrobil soubor s nula tréninky a hlášku
// o úspěchu — člověk si odnesl prázdnou „zálohu".
// Části, které mají být seznam, resp. mapa; null je v pořádku jen u cíle
// výživy (nemusí být nastavený).
const LISTS = ['workouts', 'bodyweight', 'measurements', 'splits', 'food_log', 'exercises']
const MAPS = ['profile', 'exercise_settings', 'form_resets']

export async function collectExport(be, userId) {
  const { names, results, local } = await be.readForExport(userId)
  const out = { exported_at: new Date().toISOString() }
  for (let i = 0; i < names.length; i++) {
    const name = names[i]
    const r = results[i]
    const label = name.replace(/_/g, ' ')
    if (!r || r.error) return { error: `Could not load ${label}.` }
    let v = r.data
    if (name === 'routines') v = v?.custom
    if (name === 'exercises') v = Array.isArray(v) ? v.filter((x) => x?.is_custom || x?.custom) : v
    const okShape =
      name === 'routines' || LISTS.includes(name)
        ? Array.isArray(v)
        : MAPS.includes(name)
          ? v !== null && typeof v === 'object' && !Array.isArray(v)
          : true
    if (!okShape) return { error: `Could not load ${label}.` }
    out[name === 'exercises' ? 'custom_exercises' : name] = v
  }
  return { data: { ...out, ...local } }
}
