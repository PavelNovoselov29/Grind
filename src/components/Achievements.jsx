// Odznaky za milníky — mřížka mincí v Profilu. Všechny mince mají stejný
// tvar, stupeň se pozná podle barvy prstence (bronz / stříbro / zlato) a
// oblouk kolem ukazuje postup k dalšímu stupni. Zamčené jsou tlumené, ale
// s postupem („7/10") — blízký cíl motivuje nejvíc, proto „almost" od 70 %.
// Ťuknutí rozbalí pod mřížkou všechny tři stupně odznaku.
import { useState } from 'react'
import { Gl } from './glyphs'
import { LEVEL_COLORS, LEVEL_NAMES, formatValue } from '../lib/achievements'
import { CheckIcon } from './icons'

export function AchievementCoin({ a, size = 56 }) {
  const r = 25
  const len = 2 * Math.PI * r
  const ring = a.level > 0 ? LEVEL_COLORS[a.level] : null
  const nextColor = LEVEL_COLORS[Math.min(3, a.level + 1)]
  return (
    <span className="relative inline-flex" style={{ width: size, height: size }}>
      <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden="true">
        <circle cx="30" cy="30" r={r} fill="rgb(var(--color-card))" stroke={ring || 'rgb(var(--color-line))'} strokeWidth="3.2" />
        {a.next != null && a.progress > 0 && (
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={nextColor}
            strokeOpacity={a.level > 0 ? 0.9 : 0.6}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={`${len * a.progress} ${len}`}
            transform="rotate(-90 30 30)"
          />
        )}
        {ring && <circle cx="30" cy="30" r="20.5" fill="none" stroke={ring} strokeOpacity=".25" strokeWidth="1" />}
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center"
        style={{ opacity: a.level > 0 ? 1 : 0.32, filter: a.level > 0 ? 'none' : 'grayscale(1)' }}
      >
        <Gl name={a.glyph} size={size * 0.46} />
      </span>
    </span>
  )
}

export default function Achievements({ list }) {
  const [open, setOpen] = useState(null)
  const unlocked = list.filter((a) => a.level > 0).length
  const sel = list.find((a) => a.id === open)

  return (
    <section className="card">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-semibold text-white">Achievements</h2>
        <span className="text-xs text-gray-500 tabular-nums">
          {unlocked}/{list.length} unlocked
        </span>
      </div>

      <div className="grid grid-cols-4 gap-x-2 gap-y-4">
        {list.map((a) => {
          const almost = a.level < 3 && a.next != null && a.progress >= 0.7
          return (
            <button
              key={a.id}
              onClick={() => setOpen(open === a.id ? null : a.id)}
              className={`tap flex flex-col items-center gap-1 rounded-xl py-1 ${open === a.id ? 'bg-white/5' : ''}`}
              aria-expanded={open === a.id}
            >
              <span className="relative">
                <AchievementCoin a={a} />
                {almost && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1 text-[8px] font-black uppercase text-bg">
                    almost
                  </span>
                )}
              </span>
              <span className={`w-full truncate text-center text-[11px] font-semibold ${a.level ? 'text-white' : 'text-gray-500'}`}>
                {a.name}
              </span>
              <span className="text-[10px] text-gray-500 tabular-nums">
                {a.single
                  ? a.level
                    ? 'Done'
                    : 'Locked'
                  : a.next != null
                    ? `${a.value.toLocaleString('en')}/${a.next.toLocaleString('en')}`
                    : 'Gold'}
              </span>
            </button>
          )
        })}
      </div>

      {/* Detail vybraného odznaku — všechny stupně a kde právě jsi */}
      {sel && (
        <div className="mt-4 rounded-xl border border-line bg-bg/40 p-3 animate-fade-up">
          <div className="flex items-center gap-3">
            <AchievementCoin a={sel} size={44} />
            <div className="min-w-0">
              <p className="font-bold text-white">{sel.name}</p>
              <p className="text-xs text-gray-400">{sel.desc}</p>
            </div>
          </div>
          {!sel.single && (
            <ul className="mt-3 space-y-1.5">
              {sel.tiers.map((t, i) => {
                const done = sel.level > i
                return (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLORS[i + 1], opacity: done ? 1 : 0.35 }} />
                    <span className={done ? 'font-semibold text-white' : 'text-gray-500'}>{LEVEL_NAMES[i + 1]}</span>
                    <span className="ml-auto text-gray-400 tabular-nums">{formatValue(sel, t)}</span>
                    {done && <CheckIcon size={13} className="text-success" />}
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-gray-500">
            Now: <span className="text-gray-300 tabular-nums">{formatValue(sel, sel.value)}</span>
          </p>
        </div>
      )}
    </section>
  )
}
