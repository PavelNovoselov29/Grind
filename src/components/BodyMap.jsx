// Mapa svalů (LiftOff styl) — figura zepředu i zezadu, každá partie obarvená
// podle tvého nejlepšího ranku v ní (Gym Bro = zelená, Mr. Olympia = červená…).
import { MUSCLE_GROUPS, UNRANKED_COLOR } from '../lib/exerciseRanks'
import { MUSCLE_LABELS } from '../lib/exercises'

const NEUTRAL = '#242a33' // hlava/krk/klouby (neobarvované)
const OUTLINE = 'rgb(255 255 255 / 0.08)'

// Popisky partií pod figurou.
const GROUP_ORDER = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core']

export default function BodyMap({ ranks }) {
  const c = (g) => ranks?.[g]?.color || UNRANKED_COLOR
  // Společné props pro obarvené svaly.
  const m = (g) => ({ fill: c(g), stroke: OUTLINE, strokeWidth: 0.6 })
  const n = { fill: NEUTRAL, stroke: OUTLINE, strokeWidth: 0.6 }

  return (
    <div className="card">
      <h3 className="mb-1 text-sm font-semibold text-white">Muscle ranks</h3>
      <p className="mb-3 text-xs text-gray-400">
        Each muscle is colored by your best rank in it.
      </p>

      <div className="flex items-end justify-center gap-4">
        {/* ---------- PŘEDNÍ POHLED ---------- */}
        <svg viewBox="0 0 120 250" className="h-64 w-auto" aria-label="Front body">
          {/* trup (neutrální podklad, ať to drží pohromadě) */}
          <path d="M40,50 Q60,47 80,50 L76,120 Q60,127 44,120 Z" {...n} />
          {/* hlava + krk */}
          <circle cx="60" cy="18" r="13" {...n} />
          <rect x="54" y="29" width="12" height="8" rx="3" {...n} />
          {/* ramena (delty) */}
          <ellipse cx="33" cy="52" rx="13" ry="11" {...m('shoulders')} />
          <ellipse cx="87" cy="52" rx="13" ry="11" {...m('shoulders')} />
          {/* hrudník (prsa) — dva velké pecy */}
          <path d="M42,54 Q59,50 59,56 L59,74 Q49,79 43,72 Q39,62 42,54 Z" {...m('chest')} />
          <path d="M78,54 Q61,50 61,56 L61,74 Q71,79 77,72 Q81,62 78,54 Z" {...m('chest')} />
          {/* biceps (nadloktí) */}
          <ellipse cx="26" cy="82" rx="8" ry="17" {...m('arms')} />
          <ellipse cx="94" cy="82" rx="8" ry="17" {...m('arms')} />
          {/* předloktí */}
          <ellipse cx="20" cy="112" rx="6.5" ry="15" {...m('arms')} />
          <ellipse cx="100" cy="112" rx="6.5" ry="15" {...m('arms')} />
          {/* ruce */}
          <circle cx="17" cy="130" r="5" {...n} />
          <circle cx="103" cy="130" r="5" {...n} />
          {/* břicho */}
          <rect x="50" y="74" width="20" height="46" rx="6" {...m('core')} />
          {/* trup mezi prsy a břichem (neutrální výplň) */}
          <path d="M46,68 Q60,74 74,68 L72,76 L48,76 Z" {...n} />
          {/* pas / pánev */}
          <path d="M48,120 Q60,128 72,120 L70,134 L50,134 Z" {...n} />
          {/* kvadricepsy */}
          <path d="M49,136 Q58,138 58,140 L56,196 Q49,200 43,196 L47,140 Q47,137 49,136 Z" {...m('legs')} />
          <path d="M71,136 Q62,138 62,140 L64,196 Q71,200 77,196 L73,140 Q73,137 71,136 Z" {...m('legs')} />
          {/* kolena */}
          <circle cx="49.5" cy="200" r="5" {...n} />
          <circle cx="70.5" cy="200" r="5" {...n} />
          {/* lýtka (přední) */}
          <ellipse cx="49" cy="222" rx="8" ry="18" {...m('legs')} />
          <ellipse cx="71" cy="222" rx="8" ry="18" {...m('legs')} />
        </svg>

        {/* ---------- ZADNÍ POHLED ---------- */}
        <svg viewBox="0 0 120 250" className="h-64 w-auto" aria-label="Back body">
          {/* hlava + krk */}
          <circle cx="60" cy="18" r="13" {...n} />
          <rect x="54" y="29" width="12" height="7" rx="3" {...n} />
          {/* zadní delty */}
          <ellipse cx="34" cy="52" rx="13" ry="11" {...m('shoulders')} />
          <ellipse cx="86" cy="52" rx="13" ry="11" {...m('shoulders')} />
          {/* trapézy + horní záda */}
          <path d="M47,42 Q60,38 73,42 L70,58 Q60,54 50,58 Z" {...m('back')} />
          {/* široké svaly zádové (lats) */}
          <path d="M47,58 Q60,64 60,64 L58,104 Q50,108 45,98 Q43,74 47,58 Z" {...m('back')} />
          <path d="M73,58 Q60,64 60,64 L62,104 Q70,108 75,98 Q77,74 73,58 Z" {...m('back')} />
          {/* triceps */}
          <ellipse cx="26" cy="82" rx="8" ry="17" {...m('arms')} />
          <ellipse cx="94" cy="82" rx="8" ry="17" {...m('arms')} />
          {/* předloktí */}
          <ellipse cx="20" cy="112" rx="6.5" ry="15" {...m('arms')} />
          <ellipse cx="100" cy="112" rx="6.5" ry="15" {...m('arms')} />
          <circle cx="17" cy="130" r="5" {...n} />
          <circle cx="103" cy="130" r="5" {...n} />
          {/* hýždě (glutes → legs) */}
          <path d="M48,110 Q60,116 72,110 Q74,128 60,130 Q46,128 48,110 Z" {...m('legs')} />
          {/* hamstringy */}
          <path d="M49,132 Q58,134 58,138 L56,196 Q49,200 43,196 L47,138 Q47,133 49,132 Z" {...m('legs')} />
          <path d="M71,132 Q62,134 62,138 L64,196 Q71,200 77,196 L73,138 Q73,133 71,132 Z" {...m('legs')} />
          <circle cx="49.5" cy="200" r="5" {...n} />
          <circle cx="70.5" cy="200" r="5" {...n} />
          {/* lýtka */}
          <ellipse cx="49" cy="222" rx="8" ry="18" {...m('legs')} />
          <ellipse cx="71" cy="222" rx="8" ry="18" {...m('legs')} />
        </svg>
      </div>

      {/* Souhrn po partiích */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {GROUP_ORDER.map((g) => {
          const r = ranks?.[g]
          return (
            <div key={g} className="flex items-center gap-2 rounded-lg bg-white/5 px-2.5 py-1.5">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ background: r?.color || UNRANKED_COLOR }}
              />
              <span className="flex-1 text-xs font-medium text-gray-300">
                {MUSCLE_LABELS[g] || g}
              </span>
              <span
                className="text-xs font-bold"
                style={{ color: r?.ranked ? r.color : '#6b7280' }}
              >
                {r?.ranked ? r.tier.name : '—'}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
