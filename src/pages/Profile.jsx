// Profil — kdo jsem (jméno, rank, XP), rozcestník na věci mimo trénink
// (ranky, výživa, nastavení) a účet (odhlášení, zrušení).
// Dřív tu byl rank třikrát (velký odznak, pruh, dlaždice „Total XP") a pod
// ním stoh různě vypadajících tlačítek; teď je rank jednou a zbytek jsou
// obyčejné řádky.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getProfile, deleteAccount, getNutritionGoal, getFoodLog } from '../lib/backend'
import ConfirmSheet from '../components/ConfirmSheet'
import { useAuth } from '../context/AuthContext'
import { getRank } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import { ChevronRight } from '../components/icons'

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
  const [attempt, setAttempt] = useState(0) // „Try again" spustí načtení znovu
  const [kcalToday, setKcalToday] = useState(null) // { kcal, goal } pro řádek Výživy

  useEffect(() => {
    if (!userId) return
    // Načti profil. Zpracujeme i error, aby appka nezůstala viset.
    getProfile(userId).then(({ data, error }) => {
      if (error || !data) setError('Couldn’t load your profile.')
      else {
        setError('')
        setProfile(data)
      }
      setLoading(false)
    })
    // Dnešní kalorie do řádku Výživy — jen doplněk, profil na ně nečeká.
    Promise.all([getNutritionGoal(userId), getFoodLog(userId)]).then(([g, f]) => {
      const d = new Date()
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const kcal = (f.data || []).filter((x) => x.date === today).reduce((s, x) => s + (x.kcal || 0), 0)
      if (kcal || g.data?.calories) setKcalToday({ kcal, goal: g.data?.calories || 0 })
    })
  }, [userId, attempt]) // závisíme na ID, ne na celém objektu user

  if (loading) return <p className="p-6 text-ink2">Loading…</p>
  if (error || !profile)
    return (
      <div className="mx-auto max-w-md px-4 pt-6">
        <h1 className="screen-title">Profile</h1>
        <p className="mt-4 text-base text-ink" role="alert">
          {error || 'Couldn’t load your profile.'}
        </p>
        <p className="mt-1 text-sm text-ink2">Check your connection and try again. Your workouts are not affected.</p>
        <button
          onClick={() => {
            setLoading(true)
            setAttempt((n) => n + 1)
          }}
          className="btn-secondary mt-4 w-full"
        >
          Try again
        </button>
        {/* Odhlášení musí jít i tehdy, když se profil nenačte — jinak by
            člověk s rozbitým účtem zůstal v appce zavřený. */}
        <button onClick={logout} className="btn-text mt-2 w-full">
          Log out
        </button>
      </div>
    )

  // Bezpečné výchozí hodnoty, kdyby nějaký sloupec chyběl.
  const rankInfo = getRank(profile.total_xp ?? 0)
  const { current, next, progress, xpToNext, totalXp } = rankInfo
  const longest = profile.longest_streak ?? 0
  const streak = profile.current_streak ?? 0

  return (
    <div className="mx-auto max-w-md px-4 pt-6">
      <h1 className="screen-title break-words">{profile.username || 'Profile'}</h1>

      {/* Rank jednou a kompaktně: odznak, název, XP a kolik chybí do dalšího.
          Na přehled ranků vede řádek „Ranks" níž, takže tady tlačítko není. */}
      <section className="mt-6" aria-label="Rank">
        <div className="flex items-center gap-4">
          <RankBadge rank={current} size={64} glow={false} emblemOnly />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ink2">Rank</p>
            <p className="break-words text-xl font-bold text-ink">{current.name}</p>
            <p className="text-sm text-ink2 tabular-nums">{totalXp.toLocaleString('en')} XP</p>
          </div>
        </div>
        {/* Pruh v jedné barvě (XP = zlatá). Kolik chybí, říká i text pod ním,
            takže pruh není jediný nositel informace. */}
        <div
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-ink/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-label="Progress to the next rank"
        >
          <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, Math.max(progress, 2))}%` }} />
        </div>
        <p className="mt-2 text-sm text-ink2 tabular-nums">
          {next ? `${xpToNext.toLocaleString('en')} XP to ${next.name}` : 'Top rank reached'}
        </p>
      </section>

      {/* Série: dvě čísla vedle sebe, bez dlaždic. */}
      <section className="mt-6 flex border-t border-line pt-4" aria-label="Streaks">
        <div className="flex-1">
          <p className="text-sm text-ink2">Current streak</p>
          <p className="t-num mt-1 text-3xl text-ink">
            {streak} <span className="text-lg">{streak === 1 ? 'day' : 'days'}</span>
          </p>
        </div>
        <div className="flex-1">
          <p className="text-sm text-ink2">Longest streak</p>
          <p className="t-num mt-1 text-3xl text-ink">
            {longest} <span className="text-lg">{longest === 1 ? 'day' : 'days'}</span>
          </p>
        </div>
      </section>

      <nav className="mt-6 border-t border-line" aria-label="More">
        <button onClick={() => navigate('/ranks')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Ranks</span>
            <span className="block text-sm text-ink2">All tiers and how XP is earned</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
        {/* Výživa — z úvodní obrazovky odešla (ta slouží tréninku), ale data
            i funkce zůstávají a jsou tady po ruce. */}
        <button onClick={() => navigate('/nutrition')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Nutrition</span>
            <span className="block text-sm text-ink2 tabular-nums">
              {kcalToday
                ? `${kcalToday.kcal.toLocaleString('en')}${kcalToday.goal ? ` of ${Number(kcalToday.goal).toLocaleString('en')}` : ''} kcal today`
                : 'Calories and macros'}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
        {/* „Settings", ne „Appearance settings": je tam i export a nápověda. */}
        <button onClick={() => navigate('/settings')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Settings</span>
            <span className="block text-sm text-ink2">Theme, data export, app guide</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
        <button onClick={logout} className="row font-semibold text-ink">
          Log out
        </button>
      </nav>

      {/* Zrušení účtu: úplně dole a oddělené od běžných řádků, ať se nedá
          trefit omylem. Být tu musí — účet jde v appce založit, takže musí
          jít i zrušit. Pod spodní lištu nezaleze: odsazení stránky počítá
          se safe-area (viz ProtectedLayout v App.jsx). */}
      <section className="mt-12 border-t border-line pt-6" aria-label="Delete account">
        <p className="text-sm text-ink2">
          Deleting your account permanently removes every workout, set and record in it.
        </p>
        <button
          onClick={() => {
            setDeleteError('')
            setAskDelete(true)
          }}
          disabled={deleting}
          className="btn-danger mt-3 w-full"
        >
          {deleting ? 'Deleting…' : 'Delete account'}
        </button>
        {deleteError && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {deleteError}
          </p>
        )}
      </section>

      {askDelete && (
        <ConfirmSheet
          title="Delete your account?"
          note={`${profile.username || 'Your account'}, ${(profile.total_xp ?? 0).toLocaleString('en')} XP and every workout you have logged will be erased. This cannot be undone and there is no backup.`}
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
              setDeleteError(
                error.message
                  ? `${error.message} Your account was not deleted.`
                  : 'Couldn’t delete the account, so nothing was removed. Try again.'
              )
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
