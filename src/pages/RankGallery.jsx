// Galerie ranků — přehled celého „strength ladderu" ve stylu „THE RANKS":
// tmavé řádky na každý tier s kovovým odznakem, XP rozsahem, popisem a
// hvězdičkami divizí. Tvůj aktuální rank je zvýrazněný.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getProfile } from '../lib/backend'
import { RANKS, getRank } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import { ChevronRight } from '../components/icons'

// Krátké popisky tierů (převzaté z reference The Ranks).
const TIER_META = {
  Bronze: 'Welcome to the gym. Every legend started right here.',
  Silver: 'You show up regularly. Your form is settling in.',
  Gold: 'Solid advanced strength. People are starting to notice.',
  Diamond: 'Top 10% of lifters. Seriously strong.',
  'Gym Bro': 'Certified. Lives in the gym — and it shows.',
  'Mass Monster': 'Inhuman size and strength. Elite of the elite.',
  'Mr. Olympia': 'The peak. Stage-ready, top of the world.',
}

export default function RankGallery() {
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [xp, setXp] = useState(0)

  useEffect(() => {
    if (!userId) return
    getProfile(userId).then(({ data }) => setXp(data?.total_xp ?? 0))
  }, [userId])

  const me = getRank(xp).current

  // Seskupení ranků podle tieru (zachová pořadí).
  const tiers = []
  for (const r of RANKS) {
    let g = tiers.find((t) => t.tier === r.tier)
    if (!g) {
      g = { tier: r.tier, color: r.color, items: [] }
      tiers.push(g)
    }
    g.items.push(r)
  }

  return (
    <div className="mx-auto max-w-md p-5 pt-7">
      {/* Hlavička */}
      <header className="animate-fade-up">
        <button
          onClick={() => navigate(-1)}
          className="mb-3 flex items-center gap-1 text-sm text-gray-400 active:scale-95"
        >
          <ChevronRight size={16} className="rotate-180" /> back
        </button>
        <div className="text-center">
          <div className="text-[0.65rem] font-bold tracking-[0.3em] text-gray-500">
            RANKED GYM
          </div>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
            <span className="text-gradient">THE RANKS</span>
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Climb from <span className="text-white">Bronze</span> to{' '}
            <span className="text-white">Mr. Olympia</span> — stars show divisions.
          </p>
        </div>
      </header>

      {/* Řádky tierů */}
      <div className="mt-6 flex flex-col gap-3.5">
        {tiers.map((t, i) => {
          const top = t.items[t.items.length - 1] // nejvyšší divize tieru
          const reached = xp >= t.items[0].minXp
          const isMyTier = me.tier === t.tier
          return (
            <section
              key={t.tier}
              className="animate-fade-up relative overflow-hidden rounded-2xl border p-4"
              style={{
                animationDelay: `${i * 50}ms`,
                background: `linear-gradient(100deg, ${t.color}1f, rgb(var(--color-card)) 62%)`,
                borderColor: isMyTier ? `${t.color}aa` : `${t.color}33`,
                boxShadow: isMyTier ? `0 0 22px ${t.color}33` : undefined,
                opacity: reached ? 1 : 0.65,
              }}
            >
              {/* Číslo tieru vpravo nahoře */}
              <span className="absolute right-4 top-3 text-[0.6rem] font-bold tracking-widest text-gray-500">
                TIER {String(i + 1).padStart(2, '0')}
              </span>

              <div className="flex items-center gap-4">
                {/* Odznak (nejvyšší divize tieru) */}
                <div className="flex w-[84px] shrink-0 justify-center">
                  <RankBadge
                    rank={top}
                    size={74}
                    glow={isMyTier}
                    showName={false}
                    dim={!reached}
                  />
                </div>

                {/* Texty */}
                <div className="min-w-0 flex-1">
                  <h2
                    className="text-xl font-extrabold leading-tight tracking-wide"
                    style={{ color: reached ? t.color : '#6b7280' }}
                  >
                    {t.tier.toUpperCase()}
                  </h2>
                  <p className="mb-1 mt-0.5 text-xs font-semibold text-gray-400">
                    from {t.items[0].minXp.toLocaleString('en')} XP
                    {t.items.length > 1 ? ` · ${t.items.length} divisions` : ' · MAX'}
                  </p>
                  <p className="text-xs leading-snug text-gray-500">{TIER_META[t.tier]}</p>

                  {/* Divize tieru — zvýrazní tu tvoji */}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {t.items.map((r) => {
                      const isMe = r.name === me.name
                      const rReached = xp >= r.minXp
                      return (
                        <span
                          key={r.name}
                          className="rounded-md px-1.5 py-0.5 text-[0.6rem] font-bold"
                          style={
                            isMe
                              ? { background: r.color, color: '#0b0e16' }
                              : {
                                  color: rReached ? t.color : '#6b7280',
                                  border: `1px solid ${rReached ? `${t.color}55` : '#374151'}`,
                                }
                          }
                        >
                          {isMe ? 'YOU’RE HERE' : r.division || 'MAX'}
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
