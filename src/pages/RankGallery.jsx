// Ranky (/ranks): nahoře TVŮJ rank (odznak, divize, XP do dalšího), pod ním
// žebřík tierů jako časová osa a úplně dole pravidla, za co se XP dostává.
// Dosažené tiery mají fajfku, tvůj je rozbalený s divizemi, zamčené mají
// zámek a zšedlý odznak.
//
// Karta „Your rank" je schválně nízká (odznak vedle textu): dřív měla 450 pt
// se 150px ilustrací a žebřík, kvůli kterému sem člověk jde, začínal až na
// druhé obrazovce.
//
// Barvu tieru nese jen odznak. Dřív jí byly obarvené i nadpisy, rámečky a
// pruhy — na světlém tématu pak stříbrná a zlatá na bílé nešly přečíst.
import { goBackOr } from '../lib/useSheetFocus'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getProfile } from '../lib/backend'
import { RANKS, getRank } from '../lib/ranks'
import { XP_RULES } from '../lib/xp'
import RankBadge from '../components/RankBadge'
import { ChevronLeft, CheckIcon, LockIcon } from '../components/icons'
import { useCountUp } from '../lib/useCountUp'

const xpText = (n) => n.toLocaleString('en')

// Popis tieru říká jen to, co appka opravdu ví: kolik XP stojí. Dřív tu
// stálo „Top 10% of lifters" a podobně — žádná statistika ostatních lidí
// za tím není, takže to byla vymyšlená čísla.
function tierNote(t) {
  if (t.items.length < 2) return 'The top tier. It has no divisions and nothing above it.'
  const step = t.items[1].minXp - t.items[0].minXp
  const first = t.items[0].minXp === 0 ? 'Where everyone starts. ' : ''
  return `${first}Each division takes ${xpText(step)} XP.`
}

// Za co se XP dostává. Čísla se berou přímo z pravidel výpočtu (lib/xp.js),
// takže když se pravidla změní, text se změní s nimi a nikdy nelže. Názvy
// zdrojů sedí s rozpisem XP v souhrnu po tréninku (XP_LABELS
// v ActiveWorkout.jsx). Jiný zdroj XP než dokončený trénink v appce není.
const XP_SOURCES = [
  { name: 'Workout completed', amount: `+${XP_RULES.workoutBase} XP`, note: 'For every workout you finish.' },
  {
    name: 'Volume (lifted)',
    amount: `+1 XP per ${xpText(Math.round(1 / XP_RULES.volumePerKg))} kg`,
    note: 'Weight × reps across the workout. Warm-up sets do not count.',
  },
  {
    name: 'Day streak',
    amount: `+${XP_RULES.streakPerDay} XP per day`,
    note: `For each day of your current streak, up to +${XP_RULES.streakCap} XP a workout.`,
  },
  { name: 'Personal records', amount: `+${XP_RULES.prBonus} XP each`, note: 'For every exercise where you beat your previous best.' },
]

// Zamčený odznak. Vlastní „dim" silueta odznaku je bílá s 16% krytím, takže
// na světlém tématu zmizí; zšednutí a ztlumení obalu funguje v obou.
// Filtr je na obalu samotného SVG — žádné fixed okno pod ním není.
function Emblem({ rank, size, locked = false }) {
  return (
    <span className={`block shrink-0 ${locked ? 'opacity-50 grayscale' : ''}`}>
      <RankBadge rank={rank} size={size} emblemOnly glow={false} />
    </span>
  )
}

export default function RankGallery() {
  const { user } = useAuth()
  const userId = user?.id
  const navigate = useNavigate()
  const [xp, setXp] = useState(null)
  const myTierRef = useRef(null)

  useEffect(() => {
    if (!userId) return
    getProfile(userId).then(({ data }) => setXp(data?.total_xp ?? 0))
  }, [userId])

  const info = getRank(xp ?? 0)
  const me = info.current
  const shownXp = useCountUp(info.totalXp, 300)

  // Po načtení odjet k vlastnímu tieru — u vysokých ranků je jinak dole.
  useEffect(() => {
    if (xp == null) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t = setTimeout(
      () => myTierRef.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }),
      450
    )
    return () => clearTimeout(t)
  }, [xp])

  const tiers = []
  for (const r of RANKS) {
    let g = tiers.find((t) => t.tier === r.tier)
    if (!g) {
      g = { tier: r.tier, items: [] }
      tiers.push(g)
    }
    g.items.push(r)
  }
  const myTierIdx = tiers.findIndex((t) => t.tier === me.tier)
  const myTier = tiers[myTierIdx]

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-2">
      {/* Zpět je všude v appce stejně: samotná ikona na vlastním řádku
          vlevo nahoře, nadpis obrazovky pod ní. */}
      <button onClick={() => goBackOr(navigate, '/profile')} className="btn-icon -ml-3" aria-label="Back">
        <ChevronLeft size={24} />
      </button>
      <h1 className="screen-title mt-2">Ranks</h1>

      {/* TVŮJ RANK */}
      <section className="card mt-4" aria-label="Your rank">
        <div className="flex items-center gap-4">
          <span className="shrink-0" aria-hidden="true">
            <Emblem rank={me} size={112} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink2">Your rank</p>
            <p className="mt-1 break-words font-num text-4xl font-extrabold uppercase leading-none text-ink">{me.name}</p>

            {myTier.items.length > 1 && (
              <ol className="mt-3 flex flex-wrap items-center gap-y-1" aria-label="Divisions">
                {myTier.items.map((r, i) => {
                  const got = info.totalXp >= r.minXp
                  const isMe = r.name === me.name
                  return (
                    <li key={r.name} className="flex items-center">
                      {i > 0 && <span className={`h-0.5 w-4 ${got ? 'bg-ink' : 'bg-line'}`} aria-hidden="true" />}
                      {/* Tvoje divize vyplněná a tučná, dosažená s plným obrysem,
                          další s tenkým — pozná se i bez barvy. */}
                      <span
                        className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm ${
                          isMe
                            ? 'bg-ink font-bold text-bg'
                            : got
                              ? 'border-2 border-ink font-semibold text-ink'
                              : 'border border-line text-ink2'
                        }`}
                      >
                        {r.division}
                        <span className="sr-only">{isMe ? ' (your division)' : got ? ' (reached)' : ' (locked)'}</span>
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        </div>

        <div className="mt-4 border-t border-line pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
            <span className="font-semibold tabular-nums text-ink">{xpText(shownXp)} XP</span>
            {info.next ? (
              <span className="text-ink2">
                <span className="font-semibold tabular-nums text-ink">{xpText(info.xpToNext)} XP</span> to {info.next.name}
              </span>
            ) : (
              <span className="font-semibold text-ink">Top tier reached</span>
            )}
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(info.progress)}
            aria-label={info.next ? `Progress to ${info.next.name}` : 'Top tier reached'}
          >
            <div
              className="h-full rounded-full bg-gold transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(info.progress, 3)}%` }}
            />
          </div>
        </div>
      </section>

      {/* ŽEBŘÍK TIERŮ — časová osa */}
      <h2 className="sec-title mt-8">The ladder</h2>
      <ol className="mt-4">
        {tiers.map((t, i) => {
          const reached = info.totalXp >= t.items[0].minXp
          const isMine = i === myTierIdx
          const isNext = i === myTierIdx + 1
          const top = t.items[t.items.length - 1]
          const last = i === tiers.length - 1
          return (
            <li key={t.tier} ref={isMine ? myTierRef : undefined} className="relative flex gap-4 pb-6 last:pb-0">
              {/* Osa: plná, kde už jsi prošel, čárkovaná, kam teprve půjdeš. */}
              {!last && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 left-[27px] top-14 border-l-2 ${
                    i < myTierIdx ? 'border-ink2' : 'border-dashed border-line'
                  }`}
                />
              )}
              <div className="flex w-14 shrink-0 justify-center pt-1" aria-hidden="true">
                <Emblem rank={isMine ? me : top} size={isMine ? 52 : 44} locked={!reached} />
              </div>
              <div className={`min-w-0 flex-1 ${isMine ? 'card' : 'pt-1'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Název zamčeného tieru má stejnou barvu jako ostatní: šedý
                      nadpis vypadal jako vypnutý text. Že je tier zamčený,
                      říká zámek, „Unlocks at…" a zšedlý odznak. */}
                  <h3 className="text-base font-bold text-ink">{t.tier}</h3>
                  {isMine && <span className="rounded-lg bg-ink px-2 py-1 text-xs font-bold text-bg">You</span>}
                  {reached && !isMine && <CheckIcon size={16} className="text-success" role="img" aria-label="Reached" />}
                  {!reached && <LockIcon size={16} className="text-ink2" role="img" aria-label="Locked" />}
                </div>
                <p className="mt-1 text-sm tabular-nums text-ink2">
                  {reached ? `From ${xpText(t.items[0].minXp)} XP` : `Unlocks at ${xpText(t.items[0].minXp)} XP`}
                  {t.items.length > 1 ? ` · ${t.items.length} divisions` : ''}
                </p>
                {(isMine || isNext || !reached) && <p className="mt-1 text-sm text-ink2">{tierNote(t)}</p>}
                {isNext && (
                  <p className="mt-2 text-sm font-semibold tabular-nums text-ink">
                    Next tier · {xpText(t.items[0].minXp - info.totalXp)} XP away
                  </p>
                )}
                {isMine && t.items.length > 1 && (
                  <ul className="mt-4 flex gap-4 border-t border-line pt-4" aria-label={`${t.tier} divisions`}>
                    {t.items.map((r) => {
                      const got = info.totalXp >= r.minXp
                      const isMe = r.name === me.name
                      return (
                        <li key={r.name} className="flex flex-col items-center gap-1">
                          <span aria-hidden="true">
                            <Emblem rank={r} size={40} locked={!got} />
                          </span>
                          <span
                            className={`border-b-2 px-1 text-sm ${
                              isMe ? 'border-ink font-bold text-ink' : 'border-transparent text-ink2'
                            }`}
                          >
                            {r.division}
                            <span className="sr-only">{isMe ? ' (yours)' : got ? ' (reached)' : ' (locked)'}</span>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      {/* Profil na tuhle obrazovku láká slovy „how XP is earned", tak to tu
          musí být. Řádky, ne karty; částka vpravo jako v souhrnu tréninku. */}
      <section className="mt-8" aria-labelledby="ranks-xp-title">
        <h2 id="ranks-xp-title" className="sec-title">
          How XP is earned
        </h2>
        <p className="mt-1 text-sm text-ink2">XP comes from finished workouts. Each one adds up four parts.</p>
        <ul className="mt-2">
          {XP_SOURCES.map((x) => (
            <li key={x.name} className="border-t border-line py-3 first:border-t-0">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold text-ink">{x.name}</span>
                <span className="font-semibold tabular-nums text-ink">{x.amount}</span>
              </p>
              <p className="mt-1 text-sm text-ink2">{x.note}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 border-t border-line pt-3 text-sm text-ink2">
          Deleting a workout takes back the XP it earned.
        </p>
      </section>
    </div>
  )
}
