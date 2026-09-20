// Pruh postupu (progress bar) do dalšího ranku.
// Očekává objekt z getRank(): { current, next, progress, xpToNext, totalXp }.
import RankBadge from './RankBadge'
import { Gl } from './glyphs'

export default function XpProgressBar({ rankInfo }) {
  const { current, next, progress, xpToNext, totalXp } = rankInfo

  return (
    <div className="w-full">
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="font-semibold text-white">
          {totalXp.toLocaleString('en')} XP
        </span>
        {next ? (
          <span className="flex items-center gap-1 text-gray-400">
            <span className="font-semibold text-white">
              {xpToNext.toLocaleString('en')} XP
            </span>{' '}
            to go →
            <RankBadge rank={next} size={18} glow={false} emblemOnly />
            {next.name}
          </span>
        ) : (
          <span className="font-semibold text-gold">Top rank! <Gl name="crown" size={15} motion="breathe" /></span>
        )}
      </div>

      {/* Samotný pruh — výplň v barvě tieru + lesklý shimmer efekt */}
      <div className="relative h-3.5 w-full overflow-hidden rounded-full border border-line bg-bg">
        <div
          className="relative h-full overflow-hidden rounded-full shimmer transition-all duration-700"
          style={{
            width: `${Math.max(progress, 4)}%`,
            background: `linear-gradient(90deg, ${current.color}, #fbbf24)`,
          }}
        />
      </div>
    </div>
  )
}
