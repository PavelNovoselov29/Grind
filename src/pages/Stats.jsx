// Statistiky — přepínání mezi grafy progresu a ranky síly u cviků.
import { useState } from 'react'
import ProgressCharts from '../components/ProgressCharts'
import ExerciseRanks from '../components/ExerciseRanks'
import { RankSafe } from '../components/ExerciseRank'
import BodyweightTracker from '../components/BodyweightTracker'
import MeasurementsTracker from '../components/MeasurementsTracker'
import { ChartIcon, DumbbellIcon, UserIcon } from '../components/icons'

const TABS = [
  { id: 'progres', label: 'Progress', Icon: ChartIcon },
  { id: 'sila', label: 'Strength', Icon: DumbbellIcon },
  { id: 'telo', label: 'Body', Icon: UserIcon },
]

export default function Stats() {
  const [tab, setTab] = useState('progres')

  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
      <h1 className="text-3xl font-extrabold tracking-tight animate-fade-up">
        <span className="text-gradient">Stats</span>
      </h1>

      {/* Přepínač karet */}
      <div
        className="flex gap-1 rounded-2xl border border-line bg-card p-1 animate-fade-up"
        style={{ animationDelay: '60ms' }}
      >
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition-all duration-300 active:scale-95 ${
                active ? 'text-bg' : 'text-gray-400 hover:text-gray-200'
              }`}
              style={
                active
                  ? {
                      backgroundImage:
                        'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
                      boxShadow: '0 6px 16px -8px rgb(var(--color-accent) / 0.7)',
                      transitionTimingFunction: 'var(--ease-spring)',
                    }
                  : undefined
              }
            >
              <t.Icon size={16} />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Klíč = aktivní záložka → obsah se při přepnutí plynule přehraje. */}
      <div key={tab} className="animate-fade-up">
        {tab === 'progres' && <ProgressCharts />}
        {tab === 'sila' && (
          <RankSafe>
            <ExerciseRanks />
          </RankSafe>
        )}
        {tab === 'telo' && (
          <div className="space-y-6">
            <BodyweightTracker />
            <MeasurementsTracker />
          </div>
        )}
      </div>
    </div>
  )
}
