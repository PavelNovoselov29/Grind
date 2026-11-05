// Profil — rank, celkové XP, nejdelší série, odhlášení a zrušení účtu.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getProfile, deleteAccount, getNutritionGoal, getFoodLog } from '../lib/backend'
import ConfirmSheet from '../components/ConfirmSheet'
import { Gl } from '../components/glyphs'
import { useAuth } from '../context/AuthContext'
import { getRank, TIER_LIST, RANKS } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import XpProgressBar from '../components/XpProgressBar'
import { ChevronRight, AppleIcon } from '../components/icons'
import { useCountUp } from '../lib/useCountUp'

export default function Profile() {
  const { user, logout } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const [askDelete, setAskDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true) // než data dorazí
  const [error, setError] = useState('') // kdyby dotaz selhal
  const [kcalToday, setKcalToday] = useState(null) // { kcal, goal } pro řádek Výživy

  useEffect(() => {
    if (!userId) return
    // Načti profil. Zpracujeme i error, aby appka nezůstala viset.
    getProfile(userId).then(({ data, error }) => {
      if (error) setError('Couldn’t load your profile.')
      else setProfile(data)
      setLoading(false)
    })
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
  const longest = useCountUp(profile?.longest_streak ?? 0)

  if (loading) return <p className="p-6 text-gray-400">Loading…</p>
  if (error || !profile)
    return <p className="p-6 text-accent">{error || 'Profile not found.'}</p>

  // Bezpečné výchozí hodnoty, kdyby nějaký sloupec chyběl.
  const rankInfo = getRank(profile.total_xp ?? 0)

  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-7">
      <h1 className="text-3xl font-extrabold tracking-tight animate-fade-up">
        <span className="text-gradient">{profile.username}</span>
      </h1>

      <section
        className="relative overflow-hidden rounded-3xl border p-6 animate-fade-up edge-light"
        style={{
          animationDelay: '60ms',
          borderColor: `${rankInfo.current.color}44`,
          background: `radial-gradient(130% 120% at 50% -10%, ${rankInfo.current.color}2e, rgb(var(--color-card)) 65%)`,
        }}
      >
        <div className="aura" style={{ filter: 'blur(20px)' }} />
        <RankBadge rank={rankInfo.current} size="lg" />
        <div className="mt-5">
          <XpProgressBar rankInfo={rankInfo} />
        </div>
        <button
          onClick={() => navigate('/ranks')}
          className="relative mt-4 w-full rounded-xl border border-line py-2.5 text-sm text-gray-300 active:scale-95"
        >
          <Gl name="trophy" size={15} /> View all ranks
        </button>
      </section>

      <section className="grid grid-cols-2 gap-3 animate-fade-up" style={{ animationDelay: '120ms' }}>
        <Stat label="Total XP" value={totalXp.toLocaleString('en')} />
        <Stat
          label="Longest streak"
          value={`${longest} ${(profile.longest_streak ?? 0) === 1 ? 'day' : 'days'}`}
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
        <Gl name="gear" size={16} className="glyph-spin" /> Appearance settings
      </button>

      <button
        onClick={logout}
        className="tap w-full rounded-xl border border-line py-3 text-gray-300 transition-colors hover:border-danger/40 hover:text-white animate-fade-up"
        style={{ animationDelay: '220ms' }}
      >
        Log out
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
          {deleting ? 'Deleting…' : 'Delete account'}
        </button>
        <p className="mt-2 text-center text-[11px] leading-snug text-gray-600">
          Permanently removes your account and every workout, set and record in it.
        </p>
        {deleteError && (
          <p className="mt-2 text-center text-xs text-danger">{deleteError}</p>
        )}
      </div>

      {/* Přehled stupňů (tierů) s mini-emblémy — zvýrazní ten tvůj */}
      <section className="card animate-fade-up" style={{ animationDelay: '320ms' }}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-white">Tiers</h2>
          <button
            onClick={() => navigate('/ranks')}
            className="flex items-center gap-0.5 text-xs text-gray-400 active:scale-95"
          >
            gallery <ChevronRight size={14} />
          </button>
        </div>
        <ul className="space-y-1.5">
          {TIER_LIST.map((t) => {
            const isCurrent = t.name === rankInfo.current.tier
            const reached = (profile.total_xp ?? 0) >= t.minXp
            const rep = RANKS.find((r) => r.tier === t.name)
            return (
              <li
                key={t.name}
                className="flex items-center gap-3 rounded-xl px-2 py-1.5"
                style={isCurrent ? { backgroundColor: `${t.color}1f` } : undefined}
              >
                <RankBadge rank={rep} size="sm" glow={isCurrent} showName={false} dim={!reached} />
                <div className="flex-1">
                  <p
                    className={reached ? 'font-bold' : 'font-medium text-gray-500'}
                    style={reached ? { color: t.color } : undefined}
                  >
                    {t.name}
                  </p>
                  {isCurrent ? (
                    <p className="text-xs text-gray-400">← you’re here</p>
                  ) : (
                    <p className="text-xs text-gray-500">
                      from {t.minXp.toLocaleString('en')} XP
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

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
