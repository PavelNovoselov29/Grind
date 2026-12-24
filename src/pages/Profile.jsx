// Profil — rank, celkové XP, nejdelší série, odhlášení a zrušení účtu.
import { useEffect, useState } from 'react'
import { weekStreak } from '../lib/streak'
import { useNavigate } from 'react-router-dom'
import { getProfile, listWorkouts, deleteAccount, getNutritionGoal, getFoodLog } from '../lib/backend'
import ConfirmSheet from '../components/ConfirmSheet'
import { useAuth } from '../context/AuthContext'
import { getRank } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import XpProgressBar from '../components/XpProgressBar'
import { ChevronRight, AppleIcon } from '../components/icons'
import { useCountUp } from '../lib/useCountUp'

export default function Profile() {
  const { user, logout, isGuest } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const [askDelete, setAskDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true) // než data dorazí
  const [error, setError] = useState('') // kdyby dotaz selhal
  const [longestWeeks, setLongestWeeks] = useState(0)
  const [kcalToday, setKcalToday] = useState(null) // { kcal, goal } pro řádek Výživy

  useEffect(() => {
    if (!userId) return
    // Načti profil. Zpracujeme i error, aby appka nezůstala viset.
    getProfile(userId).then(({ data, error }) => {
      if (error) setError('Couldn’t load your profile.')
      else setProfile(data)
      setLoading(false)
    })
    listWorkouts(userId).then(({ data }) => setLongestWeeks(weekStreak(data || []).longest))
    // Dnešní kalorie do řádku Výživy — jen doplněk, profil na ně nečeká.
    Promise.all([getNutritionGoal(userId), getFoodLog(userId)]).then(([g, f]) => {
      const d = new Date()
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const kcal = (f.data || []).filter((x) => x.date === today).reduce((s, x) => s + (x.kcal || 0), 0)
      if (kcal || g.data?.calories) setKcalToday({ kcal, goal: g.data?.calories || 0 })
    })
  }, [userId]) // závisíme na ID, ne na celém objektu user

  // Narolování hlavních čísel (voláno vždy — hooky před early returnem).
  const totalXp = useCountUp(profile?.total_xp ?? 0, 1100)
  const longest = useCountUp(longestWeeks)

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>
  if (error || !profile)
    return <p className="p-6 text-accent">{error || 'Profile not found.'}</p>

  // Bezpečné výchozí hodnoty, kdyby nějaký sloupec chyběl.
  const rankInfo = getRank(profile.total_xp ?? 0)

  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
      <h1 className="text-3xl font-extrabold tracking-tight animate-fade-up">
        <span className="text-white">{profile.username}</span>
      </h1>

      <section
        className="rank-shine relative overflow-hidden rounded-3xl border p-6 animate-fade-up"
        style={{
          animationDelay: '60ms',
          borderColor: `${rankInfo.current.color}66`,
          background: `linear-gradient(135deg, color-mix(in srgb, ${rankInfo.current.color} 46%, rgb(var(--color-bg))), color-mix(in srgb, ${rankInfo.current.color} 16%, rgb(var(--color-bg))) 75%)`,
        }}
      >
        <div className="aura" style={{ filter: 'blur(20px)' }} />
        <RankBadge rank={rankInfo.current} size="lg" />
        <div className="mt-5">
          <XpProgressBar rankInfo={rankInfo} />
        </div>
        <button
          onClick={() => navigate('/ranks')}
          className="relative mt-4 w-full rounded-xl bg-black/35 py-3 text-sm font-semibold text-white active:scale-95"
        >
          View all ranks
        </button>
      </section>

      <section className="grid grid-cols-2 gap-3 animate-fade-up" style={{ animationDelay: '120ms' }}>
        <Stat label="Total XP" value={totalXp.toLocaleString('en')} />
        <Stat
          label="Longest streak"
          value={`${longest} ${longestWeeks === 1 ? 'week' : 'weeks'}`}
        />
      </section>

      {/* Výživa — z úvodní obrazovky a Dashboardu odešla (ty slouží tréninku),
          ale data i funkce zůstávají a jsou tady po ruce. */}
      <button
        onClick={() => navigate('/nutrition')}
        className="card tap tap-soft flex w-full items-center gap-3 text-left animate-fade-up"
        style={{ animationDelay: '150ms' }}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-accent">
          <AppleIcon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-white">Nutrition</span>
          <span className="block text-xs text-gray-500">
            {kcalToday
              ? `${kcalToday.kcal}${kcalToday.goal ? ` / ${kcalToday.goal}` : ''} kcal today`
              : 'Calories and macros'}
          </span>
        </span>
        <ChevronRight size={18} className="text-gray-500" />
      </button>

      <button
        onClick={() => navigate('/settings')}
        className="w-full rounded-xl border border-line py-3 text-gray-300 transition-colors hover:border-accent/40 hover:text-white active:scale-95 animate-fade-up"
        style={{ animationDelay: '180ms' }}
      >
        Appearance settings
      </button>

      {isGuest && (
        <button onClick={() => navigate('/register')} className="btn-primary w-full">
          Create account
        </button>
      )}

      <button
        onClick={logout}
        className="tap w-full rounded-xl border border-line py-3 text-gray-300 transition-colors hover:border-danger/40 hover:text-white animate-fade-up"
        style={{ animationDelay: '220ms' }}
      >
        {isGuest ? 'Log in to an existing account' : 'Log out'}
      </button>

      {/* Zrušení účtu. Tlumeně a za potvrzením, ale nad tiery, ne úplně dole —
          tam ho na iPhonu zakrývala spodní lišta a nešlo na něj ťuknout.
          Být tu musí: účet jde v appce založit, takže musí jít i zrušit. */}
      <div className="animate-fade-up pt-2" style={{ animationDelay: '260ms' }}>
        <button
          onClick={() => {
            setDeleteError('')
            setAskDelete(true)
          }}
          disabled={deleting}
          className="tap w-full rounded-xl border border-line/60 py-3 text-sm text-gray-500 transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-50"
        >
          {deleting ? 'Deleting…' : isGuest ? 'Delete my data' : 'Delete account'}
        </button>
        <p className="mt-2 text-center text-[11px] leading-snug text-gray-600">
          Permanently removes your account and every workout, set and record in it.
        </p>
        {deleteError && (
          <p className="mt-2 text-center text-xs text-danger">{deleteError}</p>
        )}
      </div>


      {askDelete && (
        <ConfirmSheet
          title="Delete your account?"
          note={
            profile
              ? `${profile.username || 'Your account'}, ${(profile.total_xp ?? 0).toLocaleString('en')} XP and every workout you have logged will be erased. This cannot be undone and there is no backup.`
              : 'Your account and every workout you have logged will be erased. This cannot be undone and there is no backup.'
          }
          confirmLabel="Delete for good"
          cancelLabel="Keep my account"
          onConfirm={async () => {
            setAskDelete(false)
            setDeleting(true)
            const { error } = await deleteAccount(userId)
            setDeleting(false)
            if (error) {
              // Účet zůstal — řekni to rovnou, ať uživatel neodejde
              // s dojmem, že je smazaný.
              setDeleteError(error.message || 'Couldn’t delete the account. Try again.')
              return
            }
            navigate('/login', { replace: true })
          }}
          onCancel={() => setAskDelete(false)}
        />
      )}
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="card text-center">
      <p className="text-xs text-gray-400">{label}</p>
      <p className="text-lg font-bold text-white">{value}</p>
    </div>
  )
}
