// NÁHLED designu ranků — veřejná stránka bez přihlášení (/rank-preview).
// Vzorník: každý tier ve všech velikostech, ve kterých se v appce objevuje
// (150 hrdina, 74, 34, 18 u XP lišty) + zamčený stav a všechny divize.
// Odznaky se nedají posoudit z kódu — tady se kontrolují očima, v tmavém
// i světlém tématu.
import { RANKS } from '../lib/ranks'
import RankBadge from '../components/RankBadge'

export default function RankPreview() {
  const tiers = []
  for (const r of RANKS) {
    let g = tiers.find((t) => t.tier === r.tier)
    if (!g) {
      g = { tier: r.tier, items: [] }
      tiers.push(g)
    }
    g.items.push(r)
  }

  return (
    <div className="mx-auto min-h-full max-w-md bg-bg px-4 pb-8 pt-6">
      <h1 className="screen-title">The ranks</h1>
      <p className="mt-1 text-sm text-ink2">Every tier, in every size the app shows it.</p>

      <div className="mt-6 flex flex-col gap-4">
        {tiers.map((t) => {
          const top = t.items[t.items.length - 1]
          return (
            <section key={t.tier} className="card" data-tier={t.tier}>
              <h2 className="sec-title">{t.tier}</h2>
              <div className="mt-4 flex items-end justify-between gap-2 px-4" role="img" aria-label={`${t.tier} emblem in four sizes and locked`}>
                <RankBadge rank={top} size={150} glow={false} emblemOnly />
                <div className="flex flex-col items-center gap-4">
                  <RankBadge rank={top} size={74} glow={false} emblemOnly />
                  <div className="flex items-end gap-3">
                    <RankBadge rank={top} size={34} glow={false} emblemOnly />
                    <RankBadge rank={top} size={18} glow={false} emblemOnly />
                    {/* Zamčený stav jako v galerii: zšedlý a ztlumený obal.
                        Vlastní „dim" silueta odznaku na světlém tématu mizí. */}
                    <span className="block opacity-50 grayscale">
                      <RankBadge rank={top} size={34} glow={false} emblemOnly />
                    </span>
                  </div>
                </div>
              </div>
              <ul className="mt-4 flex justify-center gap-6 border-t border-line pt-4">
                {t.items.map((r) => (
                  <li key={r.name} className="flex flex-col items-center gap-1">
                    <span aria-hidden="true">
                      <RankBadge rank={r} size={56} emblemOnly glow={false} />
                    </span>
                    <span className="text-sm text-ink2">{r.division || 'Top tier'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
