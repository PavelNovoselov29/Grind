// Nastavení — vzhled (téma), nápověda a export dat.
// Vypadá jako systémové nastavení: oddíly s nadpisem a řádky. Dřív zabíralo
// osm velkých karet témat dvě obrazovky a export s průvodcem ležely až pod
// nimi; teď jsou tři hlavní témata řádky a starší barevná jsou v kompaktní
// skupině, takže se všechno vejde skoro na jednu obrazovku.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { THEMES, applyTheme, getSavedTheme } from '../lib/theme'
import { useAuth } from '../context/AuthContext'
import { listWorkouts, getBodyweightLog, getMeasurements, listSplits, listRoutines, loadDraft, pendingWorkouts, rejectedWorkouts } from '../lib/backend'
import { downloadFile, workoutsToCSV, stamp } from '../lib/exportData'
import { ChevronLeft, ChevronRight, CheckIcon } from '../components/icons'
import { replayTutorial } from '../lib/tutorial'

// Tři témata systému „Iron" jdou první; zbytek jsou barevná témata
// z dřívějška, která zůstávají kvůli lidem, co si je vybrali.
const MAIN_IDS = ['auto', 'black', 'chalk']
const MAIN_NOTES = {
  auto: 'Dark or light, follows your phone',
  black: 'Dark',
  chalk: 'Light',
}

export default function Settings() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [theme, setTheme] = useState(getSavedTheme())
  const [exporting, setExporting] = useState('') // '' | 'json' | 'csv'
  const [exportMsg, setExportMsg] = useState(null) // { ok, text }

  const main = MAIN_IDS.map((id) => THEMES.find((t) => t.id === id)).filter(Boolean)
  const classic = THEMES.filter((t) => !MAIN_IDS.includes(t.id))

  function choose(id) {
    applyTheme(id) // hned se projeví v celé appce
    setTheme(id)
  }

  // Export všech dat jako JSON (tréninky + váha + míry).
  async function exportJSON() {
    setExporting('json')
    setExportMsg(null)
    try {
      // Záloha má obsahovat všechno, co si člověk v appce vytvořil — dřív
      // v ní chyběly splity, rutiny i rozdělaný trénink.
      const [w, bw, m, sp, ro] = await Promise.all([
        listWorkouts(user.id),
        getBodyweightLog(user.id),
        getMeasurements(user.id),
        listSplits(user.id),
        listRoutines(user.id),
      ])
      const data = {
        exported_at: new Date().toISOString(),
        workouts: w.data || [],
        bodyweight: bw.data || [],
        measurements: m.data || [],
        splits: sp.data || [],
        routines: ro.data?.custom || [],
        workout_in_progress: loadDraft(user.id),
        waiting_to_upload: pendingWorkouts(user.id),
        not_accepted_by_server: rejectedWorkouts(user.id),
      }
      const name = stamp('grind-export', 'json')
      downloadFile(name, JSON.stringify(data, null, 2), 'application/json')
      setExportMsg({ ok: true, text: `Download started: ${name} · ${data.workouts.length} workouts.` })
    } catch {
      // Dřív pád exportu nechal tlačítka navždy vypnutá a nic neřekl.
      setExportMsg({ ok: false, text: 'The export failed and no file was saved. Try again.' })
    }
    setExporting('')
  }

  // Export tréninků jako CSV (řádek na sérii).
  async function exportCSV() {
    setExporting('csv')
    setExportMsg(null)
    try {
      const { data } = await listWorkouts(user.id)
      const name = stamp('grind-workouts', 'csv')
      downloadFile(name, workoutsToCSV(data || []), 'text/csv')
      setExportMsg({ ok: true, text: `Download started: ${name} · ${(data || []).length} workouts.` })
    } catch {
      setExportMsg({ ok: false, text: 'The export failed and no file was saved. Try again.' })
    }
    setExporting('')
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-2">
      <header>
        <button onClick={() => navigate(-1)} className="btn-icon -ml-3" aria-label="Back">
          <ChevronLeft size={24} />
        </button>
        <h1 className="screen-title mt-2">Settings</h1>
      </header>

      <section className="mt-6" aria-labelledby="set-appearance">
        <h2 id="set-appearance" className="sec-title">
          Appearance
        </h2>
        <div className="mt-2">
          {main.map((t) => {
            const active = t.id === theme
            return (
              <button key={t.id} onClick={() => choose(t.id)} aria-pressed={active} className="row">
                <Swatch theme={t} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-ink ${active ? 'font-bold' : 'font-semibold'}`}>{t.name}</span>
                  <span className="block text-sm text-ink2">{MAIN_NOTES[t.id]}</span>
                </span>
                {/* Výběr se pozná fajfkou a tučným názvem, ne barvou rámečku. */}
                {active && <CheckIcon size={20} className="shrink-0 text-ink" />}
              </button>
            )
          })}
        </div>

        <h3 className="mt-4 text-sm font-semibold text-ink2">Classic colours</h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {classic.map((t) => {
            const active = t.id === theme
            return (
              <button
                key={t.id}
                onClick={() => choose(t.id)}
                aria-pressed={active}
                className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-2 py-1 text-left text-sm ${
                  active ? 'border-ink bg-raised font-bold text-ink' : 'border-line font-semibold text-ink2'
                }`}
              >
                <Swatch theme={t} small />
                <span className="min-w-0 flex-1 break-words">{t.name}</span>
                {active && <CheckIcon size={16} className="shrink-0" />}
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-sm text-ink2">Rank colours stay the same in every theme.</p>
      </section>

      {/* Průvodce appkou — kdo ho přeskočil, najde ho tady. */}
      <section className="mt-8" aria-labelledby="set-help">
        <h2 id="set-help" className="sec-title">
          Help
        </h2>
        <div className="mt-2">
          <button onClick={() => user && replayTutorial(user.id)} className="row">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">Show how Grind works</span>
              <span className="block text-sm text-ink2">A short guide to the main screens</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink3" />
          </button>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="set-data">
        <h2 id="set-data" className="sec-title">
          Your data
        </h2>
        <div className="mt-2">
          <button onClick={exportJSON} disabled={!!exporting} className="row disabled:opacity-45">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">
                {exporting === 'json' ? 'Exporting…' : 'Export all data (JSON)'}
              </span>
              <span className="block text-sm text-ink2">Full backup: workouts, plans, body weight, measurements</span>
            </span>
          </button>
          <button onClick={exportCSV} disabled={!!exporting} className="row disabled:opacity-45">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">
                {exporting === 'csv' ? 'Exporting…' : 'Export workouts (CSV)'}
              </span>
              <span className="block text-sm text-ink2">One row per set, opens in Excel or Numbers</span>
            </span>
          </button>
        </div>
        {exportMsg && (
          <p className={`mt-2 text-sm ${exportMsg.ok ? 'text-ink2' : 'text-danger'}`} role={exportMsg.ok ? 'status' : 'alert'}>
            {exportMsg.text}
          </p>
        )}
        {/* Nebezpečné akce tu nejsou schválně: odhlášení a zrušení účtu patří
            k účtu a jsou na konci Profilu. */}
        <p className="mt-3 text-sm text-ink2">
          Exports are saved to a file on this device. Nothing is sent anywhere.
        </p>
      </section>
    </div>
  )
}

// Vzorek tématu: podklad a tečka akcentu. Barvy jsou náhledové hodnoty
// z lib/theme.js (data o tématu), ne styl téhle obrazovky. „Match phone"
// nemá vlastní barvy, proto je vzorek půlený: tmavá a světlá polovina.
function Swatch({ theme, small }) {
  const box = small ? 'h-8 w-8' : 'h-10 w-10'
  const dot = small ? 'h-3 w-3' : 'h-4 w-4'
  return (
    <span
      className={`relative flex ${box} shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line`}
      style={{ backgroundColor: theme.bg }}
      aria-hidden="true"
    >
      {theme.id === 'auto' && (
        <span className="absolute inset-y-0 right-0 w-1/2" style={{ backgroundColor: theme.card }} />
      )}
      <span className={`relative ${dot} rounded-full`} style={{ backgroundColor: theme.accent }} />
    </span>
  )
}
