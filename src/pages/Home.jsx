// Úvodní rozcestník — první obrazovka po zapnutí appky. Celoobrazovkový,
// bez spodní lišty. Dvě velké dlaždice: Trénink (hlavní akce) a Výživa.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  getProfile,
  listWorkouts,
  getNutritionGoal,
  getFoodLog,
} from '../lib/backend'
import { DumbbellIcon, AppleIcon, ChevronRight, FlameIcon } from '../components/icons'
import { useI18n } from '../lib/i18n'
import { useCountUp } from '../lib/useCountUp'

function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Home() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const [stats, setStats] = useState(null) // { streak, workouts, kcal, goal }
  // Plynulé narolování čísel při načtení (premium detail).
  const streak = useCountUp(stats?.streak ?? 0)
  const workouts = useCountUp(stats?.workouts ?? 0)
  const kcal = useCountUp(stats?.kcal ?? 0)

  useEffect(() => {
    if (!userId) return
    Promise.all([
      getProfile(userId),
      listWorkouts(userId),
      getNutritionGoal(userId),
      getFoodLog(userId),
    ]).then(([p, w, g, f]) => {
      const today = todayKey()
      const kcal = (f.data || [])
        .filter((x) => x.date === today)
        .reduce((s, x) => s + (x.kcal || 0), 0)
      setStats({
        streak: p.data?.current_streak ?? 0,
        workouts: (w.data || []).length,
        kcal,
        goal: g.data?.calories ?? 0,
      })
    })
  }, [userId])

  return (
    <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col overflow-hidden px-5 pb-8 pt-14">
      {/* Ambientní záře v barvě aktuálního tématu */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: 'rgb(var(--color-accent) / 0.18)' }}
      />

      <header className="relative mb-8" style={{ animation: 'fadeUp 0.4s both' }}>
        <h1 className="text-5xl font-black tracking-tight text-gradient">Grind</h1>
        <p className="mt-2 text-gray-400">{t('home.tagline')}</p>
      </header>

      <div className="relative flex flex-1 flex-col gap-4">
        {/* Trénink — hlavní akce: výrazná akcentová dlaždice */}
        <button
          onClick={() => navigate('/dashboard')}
          className="group relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl p-6 text-left text-bg transition-transform active:scale-[0.98]"
          style={{
            backgroundImage:
              'linear-gradient(150deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
            boxShadow: '0 20px 45px -20px rgb(var(--color-accent) / 0.7)',
            animation: 'fadeUp 0.4s 0.05s both',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-black/15">
              <DumbbellIcon size={30} />
            </span>
            <ChevronRight
              size={26}
              className="opacity-70 transition-transform group-active:translate-x-1"
            />
          </div>
          <div>
            {stats && (
              <div className="mb-3 flex items-center gap-3 text-sm font-bold">
                <span className="flex items-center gap-1">
                  <FlameIcon size={15} /> {streak} day{stats.streak === 1 ? '' : 's'}
                </span>
                <span className="opacity-60">·</span>
                <span className="tabular-nums">{workouts} workout{stats.workouts === 1 ? '' : 's'}</span>
              </div>
            )}
            <span className="block text-3xl font-black">{t('home.training')}</span>
            <span className="mt-1 block text-sm font-medium opacity-80">
              {t('home.training.sub')}
            </span>
          </div>
        </button>

        {/* Výživa — elegantní glass dlaždice */}
        <button
          onClick={() => navigate('/nutrition')}
          className="group card edge-light relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl p-6 text-left transition-transform active:scale-[0.98]"
          style={{ animation: 'fadeUp 0.4s 0.12s both' }}
        >
          <div className="flex items-center justify-between">
            <span
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-bg"
              style={{
                backgroundImage:
                  'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
              }}
            >
              <AppleIcon size={30} />
            </span>
            <ChevronRight
              size={26}
              className="text-gray-500 transition-transform group-active:translate-x-1"
            />
          </div>
          <div>
            {stats && (
              <div className="mb-3 text-sm font-bold text-accent">
                {stats.goal
                  ? `${kcal} / ${stats.goal} kcal today`
                  : 'Set your daily goal'}
              </div>
            )}
            <span className="block text-3xl font-black text-white">{t('home.nutrition')}</span>
            <span className="mt-1 block text-sm text-gray-400">
              {t('home.nutrition.sub')}
            </span>
          </div>
        </button>
      </div>
    </div>
  )
}
