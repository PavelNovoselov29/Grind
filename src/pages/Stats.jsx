// Statistiky — tři pohledy: pokrok (objem, frekvence), síla (ranky cviků)
// a tělo (váha, míry).
import { useLocation, useNavigate } from 'react-router-dom'
import ProgressCharts from '../components/ProgressCharts'
import ExerciseRanks from '../components/ExerciseRanks'
import { RankSafe } from '../components/ExerciseRank'
import BodyweightTracker from '../components/BodyweightTracker'
import MeasurementsTracker from '../components/MeasurementsTracker'

const TABS = [
  { id: 'progres', label: 'Progress' },
  { id: 'sila', label: 'Strength' },
  { id: 'telo', label: 'Body' },
]

export default function Stats() {
  // Vybraná záložka žije ve stavu položky historie, ne v useState: z Body
  // se odchází do trackeru váhy a „zpět" má vrátit na Body, ne na Progress.
  const location = useLocation()
  const navigate = useNavigate()
  const wanted = location.state?.tab
  const tab = TABS.some((t) => t.id === wanted) ? wanted : 'progres'
  const setTab = (id) => navigate(location.pathname, { replace: true, state: { tab: id } })

  return (
    <div className="mx-auto max-w-md px-4 pt-6">
      <h1 className="screen-title">Stats</h1>

      {/* Přepínač pohledů. Vybraný se pozná výplní i tučností (.chip-on)
          a čtečce to řekne aria-pressed. */}
      <div className="mt-4 flex gap-2" role="group" aria-label="Stats view">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`chip flex-1 ${tab === t.id ? 'chip-on' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'progres' && <ProgressCharts />}
        {tab === 'sila' && (
          <RankSafe>
            <ExerciseRanks />
          </RankSafe>
        )}
        {tab === 'telo' && (
          <div className="space-y-8">
            <BodyweightTracker />
            <div className="border-t border-line pt-6">
              <MeasurementsTracker />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
