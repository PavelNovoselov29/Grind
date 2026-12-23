// =============================================================
//  STATS → STRENGTH — ranky všech odcvičených cviků na jednom místě.
//  Nahoře souhrn (kolik cviků v jakém ranku), pod tím cviky seřazené od
//  nejvyššího ranku. Ťuk otevře detail cviku s celým žebříčkem.
//  Nahrazuje starou obrazovku milníků s ručně zadávanými cíli.
// =============================================================
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getBestLifts, getExerciseSettings, listExercises } from '../lib/backend'
import { EXERCISES } from '../lib/exercises'
import { RANKS, fmtKg, rankInfo } from '../lib/exerciseRanks'
import { RankBadge } from './ExerciseRank'
import { ChevronRight } from './icons'

export default function ExerciseRanks() {
  const { user } = useAuth()
  const userId = user?.id
  const navigate = useNavigate()
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!userId) return
    Promise.all([getBestLifts(userId), getExerciseSettings(userId), listExercises()]).then(([lifts, settings, lib]) => {
      setData({ lifts: lifts || {}, settings: settings || {}, lib: lib.data?.length ? lib.data : EXERCISES })
    })
  }, [userId])

  const rows = useMemo(() => {
    if (!data) return []
    const byName = new Map(data.lib.map((e) => [e.name, e]))
    return Object.entries(data.lifts)
      .filter(([, w]) => Number(w) > 0)
      .map(([name, w]) => {
        const ex = byName.get(name) || { name, equipment: 'barbell' }
        return { name, best: Number(w), info: rankInfo(ex, data.settings[name], Number(w)) }
      })
      .filter((r) => r.info.kind !== 'none')
      .sort((a, b) => {
        const ai = a.info.progress?.index ?? -2
        const bi = b.info.progress?.index ?? -2
        return bi - ai || (b.info.progress?.pct ?? 0) - (a.info.progress?.pct ?? 0) || a.name.localeCompare(b.name)
      })
  }, [data])

  if (!data) return <p className="text-ink2" aria-busy="true">Loading…</p>

  if (!rows.length) {
    return (
      <section>
        <h2 className="sec-title">No ranks yet</h2>
        <p className="mt-1 text-base text-ink2">
          Every exercise has its own ladder, from Bronze to the top 1%. Log one working set and the exercise is on it.
        </p>
        <button onClick={() => navigate('/workout/active')} className="btn-secondary mt-4 w-full">
          Start a workout
        </button>
      </section>
    )
  }

  // Souhrn: kolik cviků drží který rank (jen ty, co nějaký mají).
  const counts = RANKS.map((r, i) => ({ r, n: rows.filter((x) => x.info.progress?.index === i).length })).filter(
    (x) => x.n > 0
  )
  const needStack = rows.filter((x) => x.info.needsStack).length

  return (
    <div>
      {/* Souhrn je řádek textu s odznaky (odznak = ilustrace ranku), ne
          řada barevných štítků. */}
      <section aria-label="Your ranks">
        <h2 className="sec-title">Your ranks</h2>
        {counts.length === 0 ? (
          <p className="mt-1 text-base text-ink2">Nothing ranked yet.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {[...counts].reverse().map(({ r, n }) => (
              <li key={r.key} className="flex items-center gap-2 text-sm text-ink">
                <RankBadge rank={r} size={22} />
                <span className="font-semibold">{r.name}</span>
                <span className="tabular-nums text-ink2">× {n}</span>
              </li>
            ))}
          </ul>
        )}
        {needStack > 0 && (
          <p className="mt-3 text-sm text-ink2">
            {needStack} {needStack === 1 ? 'machine needs' : 'machines need'} a full-stack weight to rank. Tap them below.
          </p>
        )}
      </section>

      <section className="mt-6" aria-label="Exercises by rank">
        {rows.map(({ name, best, info }) => {
          const p = info.progress
          // Pruh ukazuje totéž co text vedle: kolik z váhy dalšího ranku už
          // je naloženo (100 kg of 130 → 77 %). Dřív měřil postup od prahu
          // současného ranku, takže zdvih přesně na prahu měl pruh prázdný
          // a vedle „100 kg of 130" to vypadalo jako chyba.
          const share = p?.next ? Math.max(0, Math.min(100, (best / p.next.weight) * 100)) : 100
          return (
            <button key={name} onClick={() => navigate(`/exercise/${encodeURIComponent(name)}`)} className="row">
              <RankBadge rank={p?.rank} locked={!p?.rank} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold text-ink">{name}</span>
                {info.needsStack ? (
                  <span className="block text-sm text-ink2">Set the full stack to unlock ranks</span>
                ) : (
                  <>
                    <span className="flex items-baseline justify-between gap-2 text-sm text-ink2">
                      <span className="min-w-0 break-words">{p.rank ? p.rank.name : 'Unranked'}</span>
                      <span className="shrink-0 whitespace-nowrap tabular-nums">
                        {fmtKg(best)} kg{p.next ? ` of ${fmtKg(p.next.weight)}` : ''}
                      </span>
                    </span>
                    {/* Podíl váhy dalšího ranku: plná barva inkoustu, bez přechodu. */}
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-raised" aria-hidden="true">
                      <span className="block h-full rounded-full bg-ink" style={{ width: `${share}%` }} />
                    </span>
                  </>
                )}
              </span>
              <ChevronRight size={18} className="shrink-0 text-ink3" />
            </button>
          )
        })}
      </section>
    </div>
  )
}
