// Domovská obrazovka — rank, XP postup, streak, rutiny a rychlý start.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getProfile, listWorkouts, listRoutines, getNutritionGoal, getFoodLog } from '../lib/backend'
import { useAuth } from '../context/AuthContext'
import { getRank } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import XpProgressBar from '../components/XpProgressBar'
import { useCountUp } from '../lib/useCountUp'
import {
  PlayIcon,
  FlameIcon,
  DumbbellIcon,
  ChevronRight,
  TrophyIcon,
  ChartIcon,
} from '../components/icons'

export default function Dashboard() {
  const { user, isGuest } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [workouts, setWorkouts] = useState([])
  const [routines, setRoutines] = useState({ defaults: [], custom: [] })
  const [nutrition, setNutrition] = useState(null) // { kcal, goal }
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    Promise.all([
      getProfile(user.id),
      listWorkouts(user.id),
      listRoutines(user.id),
      getNutritionGoal(user.id),
      getFoodLog(user.id),
    ]).then(([p, w, r, g, f]) => {
      if (p.error) setError('Couldn’t load your profile.')
      else setProfile(p.data)
      setWorkouts(w.data || [])
      setRoutines(r.data || { defaults: [], custom: [] })
      // Dnešní snědené kalorie vs. cíl (jen když je cíl nastavený).
      if (g.data) {
        const t = new Date()
        const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
        const kcal = (f.data || [])
          .filter((x) => x.date === today)
          .reduce((s, x) => s + (x.kcal || 0), 0)
        setNutrition({ kcal, goal: g.data.calories })
      }
      setLoading(false)
    })
  }, [user?.id])

  const streak = useCountUp(profile?.current_streak ?? 0)

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>
  if (error) return <p className="p-6 text-accent">{error}</p>

  const rankInfo = getRank(profile?.total_xp ?? 0)

  const weekAgo = Date.now() - 7 * 86400000
  const thisWeek = workouts.filter((w) => new Date(w.finished_at) >= weekAgo).length
  const recent = workouts.slice(0, 3)
  const allRoutines = [...(routines.custom || []), ...(routines.defaults || [])]

  function startRoutine(routine) {
    navigate('/workout/active', { state: { routine } })
  }

  // Pomocník pro postupný nástup sekcí.
  const delay = (i) => ({ animationDelay: `${i * 60}ms` })

  return (
    <div className="mx-auto max-w-md space-y-6 p-5 pt-7">
      <header className="flex items-center justify-between animate-fade-up">
        <div>
          <p className="text-sm text-gray-500">Welcome back,</p>
          <h1 className="text-3xl font-extrabold tracking-tight">
            <span className="text-gradient">{profile?.username || 'lifter'}</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-2 text-sm font-bold text-white tabular-nums">
          <FlameIcon size={16} className="text-orange-400" />
          {streak}
        </div>
      </header>

      {isGuest && (
        <div className="-mt-2 rounded-xl border border-line bg-card/60 px-4 py-2.5 text-xs text-gray-400 animate-fade-up">
          👀 Browsing as guest — your data is stored in this browser.
        </div>
      )}

      {/* HERO — rank karta s rotující aurou (klik → galerie ranků) */}
      <section
        onClick={() => navigate('/ranks')}
        className="relative cursor-pointer overflow-hidden rounded-3xl border p-7 animate-fade-up edge-light active:scale-[0.99]"
        style={{
          ...delay(1),
          borderColor: `${rankInfo.current.color}44`,
          background: `radial-gradient(130% 120% at 50% -10%, ${rankInfo.current.color}2e, rgb(var(--color-card)) 65%)`,
        }}
      >
        <div className="aura" style={{ filter: 'blur(20px)' }} />
        <div className="relative flex flex-col items-center">
          <RankBadge rank={rankInfo.current} size="lg" />
          <div className="mt-6 w-full">
            <XpProgressBar rankInfo={rankInfo} />
          </div>
        </div>
      </section>

      {/* Primární CTA */}
      <button
        onClick={() => navigate('/workout/new')}
        className="btn-primary flex w-full items-center justify-center gap-2 text-lg animate-fade-up"
        style={delay(2)}
      >
        <PlayIcon size={20} />
        Start workout
      </button>

      {/* Rychlé statistiky */}
      <section className="grid grid-cols-2 gap-3 animate-fade-up" style={delay(3)}>
        <MiniStat icon={<DumbbellIcon size={18} />} label="Total workouts" value={workouts.length} />
        <MiniStat icon={<ChartIcon size={18} />} label="This week" value={thisWeek} />
      </section>

      {/* Výživa dnes */}
      <button
        onClick={() => navigate('/nutrition')}
        className="card w-full text-left active:scale-[0.98] animate-fade-up"
        style={delay(3)}
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Nutrition today</span>
          {nutrition ? (
            <span className="text-xs text-gray-400">
              <span className="font-bold text-white">{nutrition.kcal}</span> / {nutrition.goal} kcal
            </span>
          ) : (
            <span className="flex items-center gap-0.5 text-xs text-gray-400">
              set up <ChevronRight size={13} />
            </span>
          )}
        </div>
        {nutrition && (
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, nutrition.goal ? (nutrition.kcal / nutrition.goal) * 100 : 0)}%`,
                background:
                  nutrition.kcal > nutrition.goal ? '#ef4444' : 'rgb(var(--color-accent))',
              }}
            />
          </div>
        )}
      </button>

      {/* Rutiny / šablony */}
      <section className="space-y-3 animate-fade-up" style={delay(4)}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Routines</h2>
        <div className="grid grid-cols-2 gap-3">
          {allRoutines.map((r) => (
            <button
              key={r.id}
              onClick={() => startRoutine(r)}
              className="card group relative overflow-hidden text-left active:scale-[0.97]"
              style={{ borderColor: r.accent ? `${r.accent}44` : undefined }}
            >
              {/* barevný nádech v rohu */}
              <span
                className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full blur-xl"
                style={{ background: r.accent || 'rgb(var(--color-accent))', opacity: 0.25 }}
              />
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl text-bg"
                style={{ background: r.accent || 'rgb(var(--color-accent))' }}
              >
                <DumbbellIcon size={18} />
              </span>
              <p className="mt-3 font-bold text-white">{r.name}</p>
              <p className="text-xs text-gray-500">
                {r.exercises.length} exercises{!r.builtin && ' · custom'}
              </p>
              {r.note && (
                <p className="mt-0.5 text-[11px] leading-tight text-gray-600">{r.note}</p>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Poslední tréninky */}
      {recent.length > 0 && (
        <section className="space-y-3 animate-fade-up" style={delay(5)}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
              Recent workouts
            </h2>
            <button
              onClick={() => navigate('/history')}
              className="flex items-center gap-0.5 text-xs text-gray-400 active:scale-95"
            >
              all <ChevronRight size={14} />
            </button>
          </div>
          {recent.map((w) => (
            <button
              key={w.id}
              onClick={() => navigate(`/history/${w.id}`)}
              className="card flex w-full items-center gap-3 text-left active:scale-[0.98]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-gold">
                <TrophyIcon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{w.name}</p>
                <p className="text-xs text-gray-500">
                  {new Date(w.finished_at).toLocaleDateString('en')}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-gold">+{w.xp_earned} XP</span>
            </button>
          ))}
        </section>
      )}
    </div>
  )
}

function MiniStat({ icon, label, value }) {
  const shown = useCountUp(value)
  return (
    <div className="card flex items-center gap-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-accent">
        {icon}
      </span>
      <div>
        <p className="text-xl font-bold leading-none text-white tabular-nums">{shown}</p>
        <p className="mt-1 text-xs text-gray-500">{label}</p>
      </div>
    </div>
  )
}
