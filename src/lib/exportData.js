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
export async function collectExport(be, userId) {
  const parts = {
    profile: () => be.getProfile(userId),
    workouts: () => be.listWorkouts(userId),
    bodyweight: () => be.getBodyweightLog(userId),
    measurements: () => be.getMeasurements(userId),
    splits: () => be.listSplits(userId),
    routines: () => be.listRoutines(userId),
    nutrition_goal: () => be.getNutritionGoal(userId),
    food_log: () => be.getFoodLog(userId),
    exercise_settings: () => be.getExerciseSettings(userId),
    form_resets: () => be.getFormResets(userId),
  }
  const names = Object.keys(parts)
  const results = await Promise.all(names.map((n) => parts[n]()))
  const out = { exported_at: new Date().toISOString() }
  for (let i = 0; i < names.length; i++) {
    const r = results[i]
    if (r?.error) return { error: `Could not load ${names[i].replace('_', ' ')}.` }
    // Funkce backendu vracejí buď { data }, nebo rovnou hodnotu.
    out[names[i]] = r && typeof r === 'object' && 'data' in r ? r.data : r
  }
  if (!Array.isArray(out.workouts)) return { error: 'Could not load workouts.' }
  out.routines = out.routines?.custom || []
  out.weight_goal = be.getWeightGoal(userId)
  out.workout_in_progress = be.loadDraft(userId)
  out.waiting_to_upload = be.pendingWorkouts(userId)
  out.not_accepted_by_server = be.rejectedWorkouts(userId)
  return { data: out }
}
