// Síla — ranky jednotlivých cviků podle poměru výkon / tělesná váha.
// Nejlepší váhy se plní automaticky z odcvičených tréninků (Fáze 2),
// dají se ale i ručně přepsat.
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { getProfile, updateProfile, getBestLifts } from '../lib/backend'
import { getExerciseRank, getMuscleRanks } from '../lib/exerciseRanks'
import BodyMap from './BodyMap'

// Hlavní cviky, pro které ukážeme rank.
const MAIN_LIFTS = [
  'Bench Press',
  'Squat',
  'Deadlift',
  'Overhead Press',
  'Barbell Row',
  'Pull-up',
  'Barbell Curl',
]

export default function StrengthRanks() {
  const { user } = useAuth()
  const [bodyweight, setBodyweight] = useState('')
  const [lifts, setLifts] = useState({}) // název cviku -> nejlepší váha
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    getProfile(user.id).then(({ data }) => {
      if (data?.bodyweight) setBodyweight(String(data.bodyweight))
      setLoading(false)
    })
    // Nejlepší váhy se dopočítají z odcvičených tréninků (server / localStorage).
    getBestLifts(user.id).then(setLifts)
  }, [user?.id])

  // Uloží tělesnou váhu do profilu (po opuštění políčka).
  function saveBodyweight() {
    const value = Number(bodyweight)
    if (!user || !value || value <= 0) return
    updateProfile(user.id, { bodyweight: value })
  }

  function setLift(name, value) {
    const updated = { ...lifts, [name]: value }
    setLifts(updated)
    try {
      localStorage.setItem(`gymrat_lifts_${user.id}`, JSON.stringify(updated))
    } catch {
      /* prázdné */
    }
  }

  if (loading) return <p className="text-gray-400">Loading…</p>

  const muscleRanks = getMuscleRanks(lifts, Number(bodyweight))

  return (
    <div className="space-y-5">
      {/* Mapa svalů — rank každé partie */}
      <BodyMap ranks={muscleRanks} />

      {/* Tělesná váha */}
      <section className="card space-y-2">
        <label className="text-sm font-medium text-gray-300">
          Your body weight (kg)
        </label>
        <input
          className="input"
          type="number"
          inputMode="decimal"
          placeholder="e.g. 75"
          value={bodyweight}
          onChange={(e) => setBodyweight(e.target.value)}
          onBlur={saveBodyweight}
        />
        <p className="text-xs text-gray-500">
          An exercise’s rank = how many times your body weight you lift
          (strength-to-bodyweight ratio).
        </p>
      </section>

      {/* Ranky cviků */}
      <section className="space-y-3">
        <div>
          <h2 className="font-semibold text-white">Exercise ranks</h2>
          <p className="text-xs text-gray-400">
            Auto-filled from your logged workouts — log a few and your ranks appear.
          </p>
        </div>
        {MAIN_LIFTS.map((name) => {
          const best = lifts[name] || ''
          const info = getExerciseRank(best, bodyweight, name)
          return (
            <div key={name} className="card flex items-center gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 bg-bg text-2xl"
                style={{ borderColor: info.ranked ? info.rank.color : '#374151' }}
              >
                {info.ranked ? info.rank.icon : '❔'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{name}</p>
                {info.ranked ? (
                  <p className="text-sm" style={{ color: info.rank.color }}>
                    {info.rank.name}{' '}
                    <span className="text-gray-500">
                      ({info.ratio.toFixed(2)}× bodyweight)
                    </span>
                  </p>
                ) : (
                  <p className="text-sm text-gray-500">
                    enter a weight on the right and your body weight
                  </p>
                )}
              </div>
              <input
                className="input w-20 shrink-0 text-center"
                type="number"
                inputMode="decimal"
                placeholder="kg"
                value={best}
                onChange={(e) => setLift(name, e.target.value)}
              />
            </div>
          )
        })}
      </section>

      <p className="text-center text-xs text-gray-500">
        Best weights fill in automatically from your workouts — you can also override them.
      </p>
    </div>
  )
}
