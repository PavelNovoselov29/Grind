// NÁHLED designu ranků (FORGED) — veřejná stránka bez přihlášení.
// Slouží jen k prohlédnutí nového vzhledu odznaků; mapuje styl reference
// „The Ranks". Až bude appka napojená na Supabase, ranky uvidíš v Profilu
// a v Galerii (/ranks) — tahle stránka je čistě vizuální ukázka.
import { RANKS } from '../lib/ranks'
import RankBadge from '../components/RankBadge'

// Popisky tierů přejaté z reference (The Ranks).
const TIER_META = {
  Bronze: 'Welcome to the gym. Every legend started right here.',
  Silver: 'You show up regularly. Your form is settling in.',
  Gold: 'Solid advanced strength. People are starting to notice.',
  Diamond: 'Top 10% of lifters. Seriously strong.',
  'Gym Bro': 'Certified. Lives in the gym — and it shows.',
  'Mass Monster': 'Inhuman size and strength. Elite of the elite.',
  'Mr. Olympia': 'The peak. Stage-ready, top of the world.',
}

export default function RankPreview() {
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
    <div style={{ minHeight: '100vh', background: '#070a12', padding: '32px 16px' }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        {/* Hlavička ve stylu reference */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 11, letterSpacing: 5, fontWeight: 700, color: '#5b6680' }}>
            RANKED GYM
          </div>
          <div style={{ fontSize: 34, letterSpacing: 2, fontWeight: 800, color: '#EAF0FB', marginTop: 4 }}>
            THE RANKS
          </div>
          <div style={{ fontSize: 13, color: '#7b88a6', marginTop: 6 }}>
            Brushed metal — classic premium badges (FORGED)
          </div>
        </div>

        {/* Karta se všemi tiery */}
        <div
          style={{
            background: '#0A0E1A',
            border: '1px solid rgba(255,255,255,0.06)',
            borderRadius: 24,
            padding: '24px 18px 26px',
            boxShadow: '0 24px 44px rgba(0,0,0,0.4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {tiers.map((t, i) => {
            const top = t.items[t.items.length - 1] // nejvyšší divize tieru (I / MAX)
            const minXp = t.items[0].minXp
            return (
              <div
                key={t.tier}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  background: `linear-gradient(100deg, ${t.color}1f, #0e1424 62%)`,
                  border: `1px solid ${t.color}44`,
                  borderRadius: 18,
                  padding: '16px 18px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 11,
                    right: 16,
                    fontSize: 10,
                    letterSpacing: 2,
                    fontWeight: 700,
                    color: '#6f7c98',
                  }}
                >
                  TIER {String(i + 1).padStart(2, '0')}
                </div>
                <div style={{ flex: '0 0 auto', width: 92, display: 'flex', justifyContent: 'center' }}>
                  <RankBadge rank={top} size={78} showName={false} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: 1, color: t.color, lineHeight: 1.05 }}>
                    {t.tier}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: '#9fb6d8', margin: '4px 0 6px' }}>
                    from {minXp.toLocaleString('en')} XP
                    {t.items.length > 1 ? ` · ${t.items.length} divisions` : ' · MAX'}
                  </div>
                  <div style={{ fontSize: 12, color: '#828ca3', lineHeight: 1.4 }}>
                    {TIER_META[t.tier]}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <p style={{ textAlign: 'center', color: '#5b6680', fontSize: 12, marginTop: 18 }}>
          Design preview — the crisp badge is pure CSS + SVG, so it works at any size.
        </p>
      </div>
    </div>
  )
}
