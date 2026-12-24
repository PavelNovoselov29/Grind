// Ranky (/ranks) — ve stylu LiftOff: nahoře TVŮJ rank jako hrdina (velký
// odznak, divize, XP do dalšího), pod ním žebřík tierů jako časová osa.
// Dosažené tiery svítí a mají fajfku, tvůj je rozbalený s divizemi, další
// je upoutávka a zamčené jsou siluety se zámkem — obrys láká.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getProfile } from '../lib/backend'
import { RANKS, getRank } from '../lib/ranks'
import RankBadge from '../components/RankBadge'
import { ChevronRight, CheckIcon, LockIcon } from '../components/icons'
import { useCountUp } from '../lib/useCountUp'

const TIER_META = {
  Bronze: 'Welcome to the gym. Every legend started right here.',
  Silver: 'You show up regularly. Your form is settling in.',
  Gold: 'Solid advanced strength. People are starting to notice.',
  Diamond: 'Seriously strong. Hard work you can see from across the gym.',
  'Gym Bro': 'Certified. Lives in the gym — and it shows.',
  'Mass Monster': 'Inhuman size and strength. Elite of the elite.',
  'Mr. Olympia': 'The peak. Stage-ready, top of the world.',
}

// Barva tieru s průhledností (barvy tierů jsou hex v ranks.js).
const tint = (hex, a) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`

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
  const shownXp = useCountUp(info.totalXp)

  // Po načtení odjet k vlastnímu tieru — u vysokých ranků je jinak dole.
  useEffect(() => {
    if (xp == null) return
    const t = setTimeout(() => myTierRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 450)
    return () => clearTimeout(t)
  }, [xp])

  const tiers = []
  for (const r of RANKS) {
    let g = tiers.find((t) => t.tier === r.tier)
    if (!g) {
      g = { tier: r.tier, color: r.color, items: [] }
      tiers.push(g)
    }
    g.items.push(r)
  }
  const myTierIdx = tiers.findIndex((t) => t.tier === me.tier)
  const myTier = tiers[myTierIdx]

  return (
    <div className="mx-auto max-w-md p-5 pt-7">
      <button
        onClick={() => navigate(-1)}
        className="mb-3 flex items-center gap-1 text-sm text-gray-400 active:scale-95"
      >
        <ChevronRight size={16} className="rotate-180" /> Back
      </button>

      {/* HRDINA — tmavá karta, barva tieru jen jako světlo za odznakem
          (celá karta v barvě tieru dávala hořčicovou plochu bez kontrastu). */}
      <section
        className="card rank-shine relative overflow-hidden px-5 pb-6 pt-8 text-center animate-fade-up"
        style={{
          borderColor: tint(me.color, 0.5),
          background: `linear-gradient(135deg, color-mix(in srgb, ${me.color} 46%, rgb(var(--color-bg))), color-mix(in srgb, ${me.color} 16%, rgb(var(--color-bg))) 75%)`,
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-8 h-56 w-56 -translate-x-1/2 rounded-full blur-2xl"
          style={{ background: `radial-gradient(circle, ${tint(me.color, 0.35)}, transparent 70%)` }}
        />
        <p className="relative text-[11px] font-bold uppercase tracking-[0.3em] text-white/75">Your rank</p>
        <div className="relative mt-5 flex justify-center">
          <RankBadge rank={me} size={150} showName={false} />
        </div>
        <h1 className="relative mt-6 text-3xl font-black tracking-tight" style={{ color: me.color }}>
          {me.name}
        </h1>

        {myTier.items.length > 1 && (
          <div className="relative mt-3 flex items-center justify-center">
            {myTier.items.map((r, i) => {
              const got = info.totalXp >= r.minXp
              const isMe = r.name === me.name
              return (
                <div key={r.name} className="flex items-center">
                  {i > 0 && (
                    <span className="h-0.5 w-8" style={{ background: got ? me.color : 'rgb(var(--color-line))' }} />
                  )}
                  <span
                    className="flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[10px] font-black"
                    style={
                      isMe
                        ? { background: me.color, color: 'rgb(var(--color-bg))', boxShadow: `0 0 12px ${tint(me.color, 0.6)}` }
                        : got
                          ? { border: `1.5px solid ${me.color}`, color: me.color }
                          : { border: '1.5px solid rgb(var(--color-line))', color: 'rgb(156 163 175)' }
                    }
                  >
                    {r.division}
                  </span>
                </div>
              )
            })}
          </div>
        )}

        <div className="relative mt-6 text-left">
          <div className="mb-1.5 flex items-baseline justify-between text-xs">
            <span className="font-semibold text-white tabular-nums">{shownXp.toLocaleString('en')} XP</span>
            {info.next ? (
              <span className="text-gray-400">
                <span className="font-bold text-gold tabular-nums">{info.xpToNext.toLocaleString('en')} XP</span> to{' '}
                {info.next.name}
              </span>
            ) : (
              <span className="font-bold text-gold">Top of the world</span>
            )}
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{
                width: `${Math.max(info.progress, 3)}%`,
                background: `linear-gradient(90deg, ${me.color}, rgb(var(--color-gold)))`,
              }}
            />
          </div>
        </div>
      </section>

      {/* ŽEBŘÍK TIERŮ — časová osa */}
      <h2 className="mb-3 mt-8 text-xs font-bold uppercase tracking-[0.2em] text-gray-500">The ladder</h2>
      <ol className="relative">
        {tiers.map((t, i) => {
          const reached = info.totalXp >= t.items[0].minXp
          const isMine = i === myTierIdx
          const isNext = i === myTierIdx + 1
          const top = t.items[t.items.length - 1]
          const last = i === tiers.length - 1
          return (
            <li
              key={t.tier}
              ref={isMine ? myTierRef : undefined}
              className="relative flex gap-4 pb-5 animate-fade-up"
              style={{ animationDelay: `${80 + i * 40}ms` }}
            >
              {!last && (
                <span
                  className="absolute bottom-0 left-[27px] top-14 w-0.5"
                  style={{
                    background: i < myTierIdx ? t.color : 'transparent',
                    borderLeft: i < myTierIdx ? 'none' : '2px dashed rgb(var(--color-line))',
                  }}
                />
              )}
              <div className="relative flex w-14 shrink-0 justify-center pt-1">
                <RankBadge rank={isMine ? me : top} size={isMine ? 52 : 44} emblemOnly glow={isMine} dim={!reached} />
              </div>
              <div
                className={`min-w-0 flex-1 ${isMine ? 'rounded-2xl border p-3.5' : 'pt-1'}`}
                style={
                  isMine
                    ? { borderColor: tint(t.color, 0.5), background: tint(t.color, 0.08), boxShadow: `0 0 22px ${tint(t.color, 0.18)}` }
                    : undefined
                }
              >
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold tracking-wide" style={{ color: reached ? t.color : 'rgb(156 163 175)' }}>
                    {t.tier.toUpperCase()}
                  </h3>
                  {isMine && (
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-black" style={{ background: t.color, color: 'rgb(var(--color-bg))' }}>
                      YOU
                    </span>
                  )}
                  {reached && !isMine && <CheckIcon size={15} className="text-success" />}
                  {!reached && <LockIcon size={14} className="text-gray-500" />}
                </div>
                <p className="mt-0.5 text-xs font-semibold text-gray-400">
                  {reached ? `from ${t.items[0].minXp.toLocaleString('en')} XP` : `Unlocks at ${t.items[0].minXp.toLocaleString('en')} XP`}
                  {t.items.length > 1 ? ` · ${t.items.length} divisions` : ' · MAX'}
                </p>
                {(isMine || isNext || !reached) && <p className="mt-1 text-xs leading-snug text-gray-500">{TIER_META[t.tier]}</p>}
                {isNext && (
                  <p className="mt-1.5 text-xs font-bold" style={{ color: t.color }}>
                    Next tier · {(t.items[0].minXp - info.totalXp).toLocaleString('en')} XP away
                  </p>
                )}
                {isMine && t.items.length > 1 && (
                  <div className="mt-3 flex gap-4">
                    {t.items.map((r) => {
                      const got = info.totalXp >= r.minXp
                      return (
                        <div key={r.name} className="flex flex-col items-center gap-1">
                          <RankBadge rank={r} size={38} emblemOnly glow={r.name === me.name} dim={!got} />
                          <span className="text-[10px] font-bold" style={{ color: r.name === me.name ? t.color : 'rgb(107 114 128)' }}>
                            {r.division}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
