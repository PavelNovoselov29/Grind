// Statistiky — přepínání mezi grafy progresu a ranky síly u cviků.
import { useState } from 'react'
import ProgressCharts from '../components/ProgressCharts'
import StrengthRanks from '../components/StrengthRanks'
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
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition active:scale-95 ${
                active ? 'text-bg' : 'text-gray-400'
              }`}
              style={
                active
                  ? {
                      backgroundImage:
                        'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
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

      <div className="animate-fade-up" style={{ animationDelay: '120ms' }}>
        {tab === 'progres' && <ProgressCharts />}
        {tab === 'sila' && <StrengthRanks />}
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
