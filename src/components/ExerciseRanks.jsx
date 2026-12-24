// =============================================================
//  STATS → STRENGTH — ranky všech odcvičených cviků na jednom místě.
//  Nahoře souhrn (kolik cviků v jakém ranku), pod tím cviky seřazené od
//  nejvyššího ranku. Ťuk otevře detail cviku s celým žebříčkem.
//  Nahrazuje starou obrazovku milníků s ručně zadávanými cíli.
// =============================================================
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getBestE1rms, getBestLifts, getExerciseSettings, listExercises } from '../lib/backend'
import { EXERCISES } from '../lib/exercises'
import { RANKS, rankInfo } from '../lib/exerciseRanks'
import { fmtWeight, withUnit } from '../lib/units'
import { RankBadge, RankName } from './ExerciseRank'
import { ChevronRight } from './icons'

export default function ExerciseRanks() {
  const { user } = useAuth()
  const userId = user?.id
  const navigate = useNavigate()
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!userId) return
    Promise.all([getBestLifts(userId), getExerciseSettings(userId), listExercises(), getBestE1rms(userId)]).then(([lifts, settings, lib, e1rms]) => {
      setData({ lifts: lifts || {}, e1rms: e1rms || {}, settings: settings || {}, lib: lib.data?.length ? lib.data : EXERCISES })
    })
  }, [userId])

  const rows = useMemo(() => {
    if (!data) return []
    const byName = new Map(data.lib.map((e) => [e.name, e]))
    return Object.entries(data.lifts)
      .filter(([, w]) => Number(w) > 0)
      .map(([name, w]) => {
        const ex = byName.get(name) || { name, equipment: 'barbell' }
        return { name, info: rankInfo(ex, data.settings[name], Number(w), data.e1rms[name]) }
      })
      .filter((r) => r.info.kind !== 'none')
      .sort((a, b) => {
        const ai = a.info.progress?.index ?? -2
        const bi = b.info.progress?.index ?? -2
        return bi - ai || (b.info.progress?.pct ?? 0) - (a.info.progress?.pct ?? 0) || a.name.localeCompare(b.name)
      })
  }, [data])

  if (!data) {
    return (
      <div className="space-y-2" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card h-16 animate-pulse bg-card/60" />
        ))}
      </div>
    )
  }

  if (!rows.length) {
    return (
      <div className="card flex flex-col items-center py-8 text-center">
        <RankBadge locked size={56} />
        <p className="mt-3 font-bold text-white">No ranks yet</p>
        <p className="mt-1 max-w-[16rem] text-xs text-gray-400">
          Every exercise has its own ladder — Bronze to the top 1%. Log a working set and you’re on it.
        </p>
      </div>
    )
  }

  // Souhrn: kolik cviků drží který rank (jen ty, co nějaký mají).
  const counts = RANKS.map((r, i) => ({ r, n: rows.filter((x) => x.info.progress?.index === i).length })).filter(
    (x) => x.n > 0
  )
  const needStack = rows.filter((x) => x.info.needsStack).length

  return (
    <div className="space-y-4">
      <section className="card">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">Your ranks</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[...counts].reverse().map(({ r, n }) => (
            <span
              key={r.key}
              className="flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-xs font-bold"
              style={{ borderColor: `${r.color}44`, background: `${r.color}12` }}
            >
              <RankBadge rank={r} size={20} />
              <span style={{ color: r.color }}>{r.name}</span>
              <span className="tabular-nums text-gray-400">×{n}</span>
            </span>
          ))}
          {counts.length === 0 && <span className="text-xs text-gray-500">Nothing ranked yet.</span>}
        </div>
        <p className="mt-3 text-[11px] text-gray-500">
          Weight and reps both count — sets above 5 reps rank as a heavier set of 5.
        </p>
        {needStack > 0 && (
          <p className="mt-1 text-[11px] text-gray-500">
            {needStack} {needStack === 1 ? 'machine needs' : 'machines need'} a full-stack weight to rank — tap them below.
          </p>
        )}
      </section>

      <div className="stagger space-y-2">
        {rows.map(({ name, info }) => {
          const p = info.progress
          const color = p?.rank?.color || '#6b7280'
          return (
            <button
              key={name}
              onClick={() => navigate(`/exercise/${encodeURIComponent(name)}`)}
              className="card tap tap-soft flex w-full items-center gap-3 py-3 text-left"
            >
              <RankBadge rank={p?.rank} locked={!p?.rank} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-white">{name}</span>
                {info.needsStack ? (
                  <span className="block text-[11px] text-accent">Set the full stack to unlock ranks</span>
                ) : (
                  <>
                    <span className="flex items-baseline justify-between gap-2">
                      <RankName rank={p.rank} className="truncate text-[10px]" />
                      <span className="shrink-0 text-[11px] tabular-nums text-gray-500">
                        {p.next ? `${fmtWeight(info.score)} / ${withUnit(p.next.weight)}` : withUnit(info.score)}
                      </span>
                    </span>
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${p.pct}%`, background: `linear-gradient(90deg, ${color}, ${p.next?.color || color})` }}
                      />
                    </span>
                  </>
                )}
              </span>
              <ChevronRight size={16} className="shrink-0 text-gray-500" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
