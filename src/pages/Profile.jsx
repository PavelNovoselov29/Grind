// Profil — kdo jsem (jméno, rank, XP, série) a rozcestník na věci mimo
// trénink (ranky, váha, plány, výživa, nastavení). Odhlášení a zrušení účtu jsou na konci
// Nastavení: červené tlačítko „Delete account" tu dřív sedělo těsně nad
// spodní lištou, v zóně palce, a bylo nejvýraznější věcí na obrazovce.
// Dřív tu byl rank třikrát (velký odznak, pruh, dlaždice „Total XP") a pod
// ním stoh různě vypadajících tlačítek; teď je rank jednou a zbytek jsou
// obyčejné řádky.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getProfile, getNutritionGoal, getFoodLog } from '../lib/backend'
import { useAuth } from '../context/AuthContext'
import { getRank } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import { ChevronRight } from '../components/icons'

const dayCount = (n) => `${n} ${n === 1 ? 'day' : 'days'}`

export default function Profile() {
  const { user, logout } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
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

      {/* Série zvlášť, jako číslo s popiskem. Dřív stála šedou větou hned pod
          „N XP to …" — dva stejně vypadající řádky o různých věcech splývaly.
          Číslo je tučné základním písmem (jako název ranku), ne obří číslice:
          série je doplněk, ne hlavní údaj obrazovky. */}
      <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4" aria-label="Streak">
        <div>
          <dt className="text-sm text-ink2">Current streak</dt>
          <dd className="text-xl font-bold tabular-nums text-ink">{dayCount(streak)}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink2">Best streak</dt>
          <dd className="text-xl font-bold tabular-nums text-ink">{dayCount(longest)}</dd>
        </div>
      </dl>

      <nav className="mt-6 border-t border-line" aria-label="More">
        <button onClick={() => navigate('/ranks')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Ranks</span>
            <span className="block text-sm text-ink2">All tiers and how XP is earned</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
        {/* Váha a plány mají vstup i na úvodní obrazovce; tady jsou proto, že
            profil je rozcestník „všechno ostatní" a se třemi řádky zůstávala
            víc než půlka obrazovky prázdná. Podtitul váhy ukazuje poslední
            zapsanou váhu z profilu, když nějaká je. */}
        <button onClick={() => navigate('/weight')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Body weight</span>
            <span className="block text-sm text-ink2 tabular-nums">
              {Number(profile.bodyweight) > 0 ? `${Number(profile.bodyweight)} kg · trend and weigh-ins` : 'Trend and weigh-ins'}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
        <button onClick={() => navigate('/dashboard')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Plans</span>
            <span className="block text-sm text-ink2">Your split and workout days</span>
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
        {/* „Settings", ne „Appearance settings": je tam i export, nápověda
            a účet (odhlášení, zrušení) — podtitul to musí říct, jinak by
            odhlášení nikdo nenašel. */}
        <button onClick={() => navigate('/settings')} className="row">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Settings</span>
            <span className="block text-sm text-ink2">Theme, data export, account</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink3" />
        </button>
      </nav>
    </div>
  )
}
