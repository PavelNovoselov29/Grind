// Historie tréninků — seznam odcvičených tréninků (nejnovější první).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listWorkouts } from '../lib/backend'
import TrainingCalendar from '../components/TrainingCalendar'
import { DumbbellIcon, ClockIcon } from '../components/icons'
import { Gl } from '../components/glyphs'

export default function History() {
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    listWorkouts(userId).then(({ data }) => {
      setWorkouts(data || [])
      setLoading(false)
    })
  }, [userId])

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>

  return (
    <div className="mx-auto max-w-md space-y-4 p-5 pt-7">
      <h1 className="text-3xl font-extrabold tracking-tight animate-fade-up">
        <span className="text-gradient">History</span>
      </h1>

      <div className="animate-fade-up" style={{ animationDelay: '40ms' }}>
        <TrainingCalendar workouts={workouts} />
      </div>

      {workouts.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 py-10 text-center text-gray-400 animate-fade-up">
          <DumbbellIcon size={32} className="text-gray-600" />
          <p>No workouts yet.</p>
          <p className="text-xs text-gray-500">Tap <Gl name="barbell" size={16} /> below and start your first!</p>
        </div>
      ) : (
        workouts.map((w, i) => (
          <button
            key={w.id}
            onClick={() => navigate(`/history/${w.id}`)}
            className="card flex w-full items-center gap-3 text-left active:scale-[0.98] animate-fade-up"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-accent">
              <DumbbellIcon size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-white">{w.name}</p>
              <p className="text-xs text-gray-500">{formatDate(w.finished_at)}</p>
              <div className="mt-1 flex gap-3 text-xs text-gray-400">
                <span>{Math.round(w.total_volume).toLocaleString('en')} kg</span>
                {duration(w) && (
                  <span className="flex items-center gap-1">
                    <ClockIcon size={12} /> {duration(w)}
                  </span>
                )}
              </div>
            </div>
            <span className="shrink-0 text-sm font-bold text-gold">+{w.xp_earned} XP</span>
          </button>
        ))
      )}
    </div>
  )
}

// Trvání tréninku (z started_at → finished_at) jako "55 min" / "1 h 5 min".
function duration(w) {
  if (!w.started_at || !w.finished_at) return null
  const min = Math.round((new Date(w.finished_at) - new Date(w.started_at)) / 60000)
  if (min <= 0) return null
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${min % 60} min`
}

// Date and time (e.g. "Jun 22, 2026, 2:30 PM").
function formatDate(iso) {
  return new Date(iso).toLocaleString('en', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
