// NÁHLED designu ranků — veřejná stránka bez přihlášení (/rank-preview).
// Vzorník: každý tier ve všech velikostech, ve kterých se v appce objevuje
// (150 hrdina, 74 galerie, 34 úvod, 18 XP lišta) + zamčená silueta a všechny
// divize. Odznaky se nedají posoudit z kódu — tady se kontrolují očima.
import { RANKS } from '../lib/ranks'
import RankBadge from '../components/RankBadge'

export default function RankPreview() {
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
    <div className="min-h-full bg-bg px-4 py-8">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-center">
          <div className="text-[11px] font-bold tracking-[0.3em] text-gray-500">RANKED GYM</div>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-white">THE RANKS</h1>
          <p className="mt-1 text-sm text-gray-400">Badge swatch — every tier, every size.</p>
        </div>
        <div className="flex flex-col gap-4">
          {tiers.map((t) => {
            const top = t.items[t.items.length - 1]
            return (
              <section key={t.tier} className="card overflow-hidden" data-tier={t.tier}>
                <h2 className="mb-3 text-lg font-extrabold" style={{ color: t.color }}>
                  {t.tier}
                </h2>
                <div className="flex items-end justify-between gap-2 px-6">
                  <RankBadge rank={top} size={150} showName={false} />
                  <div className="flex flex-col items-center gap-4">
                    <RankBadge rank={top} size={74} showName={false} glow={false} />
                    <div className="flex items-end gap-3">
                      <RankBadge rank={top} size={34} emblemOnly />
                      <RankBadge rank={top} size={18} emblemOnly glow={false} />
                      <RankBadge rank={top} size={34} emblemOnly dim />
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex justify-center gap-6">
                  {t.items.map((r) => (
                    <div key={r.name} className="flex flex-col items-center gap-1">
                      <RankBadge rank={r} size={56} emblemOnly glow={false} />
                      <span className="text-[10px] font-bold text-gray-400">{r.division || 'MAX'}</span>
                    </div>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
