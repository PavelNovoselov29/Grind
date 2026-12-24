// Nastavení — přepínání barevného tématu (vzhledu) + export dat.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { THEMES, applyTheme, getSavedTheme } from '../lib/theme'
import { useAuth } from '../context/AuthContext'
import { listWorkouts, getBodyweightLog, getMeasurements } from '../lib/backend'
import { downloadFile, workoutsToCSV, stamp } from '../lib/exportData'
import { ChevronRight, CheckIcon } from '../components/icons'
import { useI18n } from '../lib/i18n'
import { Gl } from '../components/glyphs'
import { replayTutorial } from '../lib/tutorial'
import { getUnit, setUnit } from '../lib/units'
import UnitToggle from '../components/UnitToggle'

export default function Settings() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t } = useI18n()
  const [theme, setTheme] = useState(getSavedTheme())
  const [exporting, setExporting] = useState(false)
  const [unit, setUnitState] = useState(getUnit)

  function choose(id) {
    applyTheme(id) // hned se projeví v celé appce
    setTheme(id)
  }

  // Export všech dat jako JSON (tréninky + váha + míry).
  async function exportJSON() {
    setExporting(true)
    const [w, bw, m] = await Promise.all([
      listWorkouts(user.id),
      getBodyweightLog(user.id),
      getMeasurements(user.id),
    ])
    const data = {
      exported_at: new Date().toISOString(),
      workouts: w.data || [],
      bodyweight: bw.data || [],
      measurements: m.data || [],
    }
    downloadFile(stamp('grind-export', 'json'), JSON.stringify(data, null, 2), 'application/json')
    setExporting(false)
  }

  // Export tréninků jako CSV (řádek na sérii).
  async function exportCSV() {
    setExporting(true)
    const { data } = await listWorkouts(user.id)
    downloadFile(stamp('grind-workouts', 'csv'), workoutsToCSV(data || []), 'text/csv')
    setExporting(false)
  }

  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
      <header className="animate-fade-up">
        <button
          onClick={() => navigate(-1)}
          className="mb-3 flex items-center gap-1 text-sm text-gray-400 active:scale-95"
        >
          <ChevronRight size={16} className="rotate-180" /> {t('common.back')}
        </button>
        <h1 className="text-3xl font-extrabold tracking-tight">
          <span className="text-gradient">{t('settings.title')}</span>
        </h1>
      </header>

      {/* Jednotky — jen zobrazení, data zůstávají v kilech */}
      <section className="space-y-3 animate-fade-up" style={{ animationDelay: '75ms' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Units</h2>
        <UnitToggle
          unit={unit}
          onChange={(u) => {
            setUnit(u)
            setUnitState(u)
          }}
        />
        <p className="text-xs text-gray-500">Your history converts automatically. Exports stay in kilograms.</p>
      </section>

      <section className="space-y-3 animate-fade-up" style={{ animationDelay: '60ms' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
          {t('settings.appearance')}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {THEMES.map((t) => {
            const active = t.id === theme
            return (
              <button
                key={t.id}
                onClick={() => choose(t.id)}
                className="card relative flex flex-col gap-3 text-left transition active:scale-[0.97]"
                style={
                  active
                    ? { borderColor: t.accent, boxShadow: `0 0 0 1px ${t.accent}, 0 10px 30px -12px ${t.accent}80` }
                    : { opacity: 0.92 }
                }
              >
                {/* Náhled barev tématu */}
                <div
                  className="flex h-16 items-center gap-2 overflow-hidden rounded-xl border border-line p-2"
                  style={{ backgroundColor: t.bg }}
                >
                  <span
                    className="h-9 w-9 rounded-lg border border-white/10"
                    style={{ backgroundColor: t.card }}
                  />
                  <span
                    className="h-6 w-6 rounded-full"
                    style={{ backgroundColor: t.accent, boxShadow: `0 0 12px ${t.accent}` }}
                  />
                  <span className="h-2 flex-1 rounded-full" style={{ backgroundColor: t.accent, opacity: 0.4 }} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">{t.name}</span>
                  {active && (
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-full text-bg"
                      style={{ backgroundColor: t.accent }}
                    >
                      <CheckIcon size={13} />
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
        <p className="text-xs text-gray-500">{t('settings.theme.note')}</p>
      </section>

      {/* Průvodce appkou — kdo ho přeskočil, najde ho tady */}
      <section className="space-y-3 animate-fade-up" style={{ animationDelay: '90ms' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Help</h2>
        <button
          onClick={() => user && replayTutorial(user.id)}
          className="card flex w-full items-center gap-3 text-left active:scale-[0.97]"
        >
          <Gl name="doc" size={20} />
          <span className="flex-1 text-sm font-semibold text-white">Show how Grind works</span>
          <ChevronRight size={16} className="text-gray-500" />
        </button>
      </section>

      {/* Export dat */}
      <section className="space-y-3 animate-fade-up" style={{ animationDelay: '120ms' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
          {t('settings.export')}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={exportJSON}
            disabled={exporting}
            className="card text-center text-sm font-semibold text-white active:scale-[0.97] disabled:opacity-60"
          >
            <Gl name="doc" size={16} /> {t('settings.export.all')}
          </button>
          <button
            onClick={exportCSV}
            disabled={exporting}
            className="card text-center text-sm font-semibold text-white active:scale-[0.97] disabled:opacity-60"
          >
            <Gl name="chart" size={16} /> {t('settings.export.workouts')}
          </button>
        </div>
        <p className="text-xs text-gray-500">{t('settings.export.note')}</p>
      </section>
    </div>
  )
}
