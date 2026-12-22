// Pruh postupu (progress bar) do dalšího ranku.
// Očekává objekt z getRank(): { current, next, progress, xpToNext, totalXp }.
import RankBadge from './RankBadge'

export default function XpProgressBar({ rankInfo }) {
  const { next, progress, xpToNext, totalXp } = rankInfo

  return (
    <div className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold tabular-nums text-ink">{totalXp.toLocaleString('en')} XP</span>
        {next ? (
          <span className="flex items-center gap-1 text-ink2">
            <span className="font-semibold tabular-nums text-ink">{xpToNext.toLocaleString('en')} XP</span> to
            <RankBadge rank={next} size={18} glow={false} emblemOnly />
            {next.name}
          </span>
        ) : (
          <span className="font-semibold text-ink">Top rank reached</span>
        )}
      </div>

      {/* Plochý pruh v barvě XP. Dřív přechod z barvy tieru do žluté a lesk,
          který přes něj přejížděl: stříbrná výplň na světlém tématu nebyla
          vidět a lesk nic neříkal. */}
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        aria-label={next ? `Progress to ${next.name}` : 'Top rank reached'}
      >
        <div
          className="h-full rounded-full bg-gold transition-[width] duration-300 ease-out"
          style={{ width: `${Math.max(progress, 3)}%` }}
        />
      </div>
    </div>
  )
}
