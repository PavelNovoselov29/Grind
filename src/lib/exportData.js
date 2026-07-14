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
