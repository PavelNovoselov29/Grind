// Odznak ranku — „herní emblémy" ve stylu LiftOff (listopad 2026).
// KAŽDÝ TIER MÁ VLASTNÍ EMBLÉM a čím výš, tím je bohatší:
//
//   Bronze        vroubkovaná medaile, krystal uprostřed
//   Silver        štít s ploutvemi, kamínek nahoře, krystal uprostřed
//   Gold          osmicípá hvězda s křídly, medailon s krystalem
//   Diamond       broušený diamant s jiskrami a křídly
//   Gym Bro       erb se smaragdem, velká křídla, vavřín
//   Mass Monster  ostnatý krystal s rohy, ametyst, aura
//   Mr. Olympia   slunce s rubínem, koruna, křídla, vavřín, paprsky
//
// Divize (III / II / I) jsou 1–3 NEONOVÉ kosočtverečky na stuze pod
// odznakem. Barvy drží rodinu tieru (kov, kámen, stuha i neon) — dřív měl
// každý tier stejnou karmínovou stuhu a Gold modrozelený kámen, a to
// Pavlovi nesedělo. Všechny barvy jsou v tabulce PAL níž.
//
// Detaily přibývají s velikostí: pod 28 px jen silueta a stuha, od 56 px
// křídla a plošky, od 100 px aura a třpyt. Zamčený rank je jednotná
// silueta. Hexy tady jsou v pořádku — je to kreslení odznaku, ne téma appky.
import { useId } from 'react'

const TIER_KEY = {
  Bronze: 'bronze',
  Silver: 'silver',
  Gold: 'gold',
  Diamond: 'diamond',
  'Gym Bro': 'gymbro',
  'Mass Monster': 'massmonster',
  'Mr. Olympia': 'mrolympia',
}

// Paleta každého tieru — barevná rodina: kov, deska a kámen ve stejném
// odstínu, kámen sytější nebo posunutý, ať se neslije s rámem. Stuha je
// tmavá a sytá, neon divize přes 80 % jasu, takže na ní svítí. Gym Bro má
// nefritový a Olympia růžovozlatý rám — zlatý rám s jiným kamenem působil
// jako „gold + cizí barva". neon.px = síla záře při velikosti 150.
const PAL = {
  // Měď + ohnivě oranžový krystal.
  bronze: {
    metal: { hi: '#F6C08A', a: '#C47A3A', b: '#5E2E10' },
    face: { hi: '#B8743F', a: '#7A4120', b: '#3A1A0A' },
    gem: { hi: '#FFE0A3', a: '#FF7A1A', b: '#A33A05' },
    ribbon: { a: '#7A3410', b: '#3D1606', hi: '#B5602A' },
    neon: { c: '#FFA040', glow: '#FF7A1A', px: 6 },
    glow: '#FF8A2E',
  },
  // Šedá ocel + ledový stříbrně modrý kámen.
  silver: {
    metal: { hi: '#FFFFFF', a: '#B8C3CF', b: '#4E5966' },
    face: { hi: '#9AA6B4', a: '#5F6B79', b: '#2A313A' },
    gem: { hi: '#F4FBFF', a: '#A9DCF5', b: '#4E8FB8' },
    ribbon: { a: '#3F4A57', b: '#1C232C', hi: '#7A8796' },
    neon: { c: '#E6F4FF', glow: '#BFE3FF', px: 5 },
    glow: '#C9D6EA',
  },
  // Žluté zlato + jantar na tmavé zlaté desce.
  gold: {
    metal: { hi: '#FFF1B8', a: '#F2C14E', b: '#7A5204' },
    face: { hi: '#C98A12', a: '#8A5A06', b: '#3E2702' },
    gem: { hi: '#FFE9A8', a: '#FF9F0A', b: '#9A4A00' },
    ribbon: { a: '#8A5A00', b: '#3F2800', hi: '#C8901A' },
    neon: { c: '#FFD23F', glow: '#FFB800', px: 7 },
    glow: '#F5B50A',
  },
  // Celé tělo je kámen; kov = ledově modrá ocel křídel.
  diamond: {
    metal: { hi: '#EAF6FF', a: '#8FB4CF', b: '#33526B' },
    face: { hi: '#9FE3FF', a: '#2A9BE0', b: '#0B4A80' },
    gem: { hi: '#E6FAFF', a: '#4CC2FF', b: '#0E5E9A' },
    ribbon: { a: '#0E4A7A', b: '#06223D', hi: '#2F86C4' },
    neon: { c: '#5CD6FF', glow: '#1FB4FF', px: 8 },
    glow: '#4CC2FF',
  },
  // Nefritový kov, tmavé pole a sytý smaragd.
  gymbro: {
    metal: { hi: '#D9F7C8', a: '#5FB37A', b: '#1E4F33' },
    face: { hi: '#1F5A3E', a: '#0F3524', b: '#05140D' },
    gem: { hi: '#C8FFE6', a: '#19E08F', b: '#05663D' },
    ribbon: { a: '#0A5A36', b: '#032818', hi: '#2E9C66' },
    neon: { c: '#3DFFAA', glow: '#00E68A', px: 8 },
    glow: '#34D399',
  },
  // Obsidián + zářivý ametyst (kontrast jasem, ne odstínem).
  massmonster: {
    metal: { hi: '#B48AE0', a: '#3A1E5C', b: '#12081F' },
    face: { hi: '#4A2575', a: '#26103F', b: '#0D0517' },
    gem: { hi: '#F2D6FF', a: '#B45CFF', b: '#4E1490' },
    ribbon: { a: '#4A1680', b: '#1E0838', hi: '#8A3FD6' },
    neon: { c: '#C77DFF', glow: '#A855F7', px: 9 },
    glow: '#A855F7',
  },
  // Růžové zlato + rubín.
  mrolympia: {
    metal: { hi: '#FFE1D6', a: '#E8907E', b: '#7A2E2A' },
    face: { hi: '#9A2F3E', a: '#5C1424', b: '#2A060E' },
    gem: { hi: '#FFC2CC', a: '#FF2E55', b: '#7A0620' },
    ribbon: { a: '#8A1430', b: '#3D0614', hi: '#D23A5C' },
    neon: { c: '#FF5C7A', glow: '#FF2E55', px: 10 },
    glow: '#FF4D6D',
  },
}

const GLOW_K = { bronze: 0.1, silver: 0.13, gold: 0.18, diamond: 0.22, gymbro: 0.25, massmonster: 0.3, mrolympia: 0.36 }
const SIZES = { sm: 60, md: 104, lg: 150 }
const DIVS = { III: 1, II: 2, I: 3 }

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// Pravidelný mnohoúhelník / hvězda kolem středu (body pro polygon).
function starPoints(n, rOut, rIn, rot = -90, cx = 50, cy = 50) {
  const pts = []
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? rIn : rOut
    const a = ((rot + (i * 180) / n) * Math.PI) / 180
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

export default function RankBadge({
  rank,
  size = 'md',
  // Záře kolem emblému je ve výchozím stavu vypnutá — nový vzhled ji
  // nepoužívá. Kresba emblému se nemění.
  glow = false,
  showName = true,
  dim = false,
  emblemOnly = false,
}) {
  const uid = useId().replace(/:/g, '')
  const key = TIER_KEY[rank.tier] || 'bronze'
  const P = PAL[key]
  const s = typeof size === 'number' ? size : SIZES[size] || SIZES.md

  const lod = { tiny: s < 28, mid: s >= 28, full: s >= 56 && !dim, hero: s >= 100 && !dim }
  const motion = lod.hero && !prefersReducedMotion() && ['diamond', 'gymbro', 'massmonster', 'mrolympia'].includes(key)
  const divs = DIVS[rank.division] || 0

  const id = (n) => `${n}${uid}`
  const url = (n) => `url(#${id(n)})`

  const metalGrad = (name, p) => (
    <linearGradient id={id(name)} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor={p.hi} />
      <stop offset=".4" stopColor={p.a} />
      <stop offset=".72" stopColor={p.b} />
      <stop offset=".9" stopColor={p.hi} />
      <stop offset="1" stopColor={p.b} />
    </linearGradient>
  )
  const gemGrad = (name, p) => (
    <radialGradient id={id(name)} cx=".38" cy=".28" r=".85">
      <stop offset="0" stopColor={p.hi} />
      <stop offset=".45" stopColor={p.a} />
      <stop offset="1" stopColor={p.b} />
    </radialGradient>
  )
  const mStroke = { stroke: P.metal.b, strokeWidth: 1.3, strokeLinejoin: 'round' }

  // Stuha s neonovými kosočtverečky divize.
  const ribbon = () =>
    divs > 0 ? (
      <g>
        <path d="M27 83 L50 91 L73 83 L73 94.5 L50 102.5 L27 94.5 Z" fill={url('rib')} stroke={P.ribbon.b} strokeWidth="1.3" strokeLinejoin="round" />
        {!lod.tiny && <path d="M27 83 L50 91 L73 83" fill="none" stroke={P.ribbon.hi} strokeOpacity=".7" strokeWidth="1" />}
        {!lod.tiny && (
          <g style={{ filter: `drop-shadow(0 0 1px ${P.neon.c}) drop-shadow(0 0 ${Math.max(1.2, (P.neon.px * s) / 150).toFixed(1)}px ${P.neon.glow})` }}>
            {Array.from({ length: divs }, (_, i) => {
              const x = 50 + (i - (divs - 1) / 2) * 9
              const y = 93
              return <polygon key={i} points={`${x},${y - 4} ${x + 3.2},${y} ${x},${y + 4} ${x - 3.2},${y}`} fill={P.neon.c} />
            })}
          </g>
        )}
      </g>
    ) : null

  // Broušený trojúhelníkový krystal uprostřed (Bronze–Gold).
  const triGem = (cy, r) => {
    const L = [50 - r, cy - r * 0.62]
    const R = [50 + r, cy - r * 0.62]
    const B = [50, cy + r * 0.95]
    const M = [50, cy - r * 0.1]
    const pt = (...q) => q.map((v) => v.join(',')).join(' ')
    return (
      <g>
        <polygon points={pt(L, R, B)} fill={url('gem')} stroke={P.gem.b} strokeWidth="1.5" strokeLinejoin="round" />
        {lod.full && (
          <>
            <polygon points={pt(L, R, M)} fill="#fff" opacity=".35" />
            <polygon points={pt(R, B, M)} fill="#000" opacity=".18" />
            <polygon points={pt(L, B, M)} fill="#fff" opacity=".08" />
          </>
        )}
      </g>
    )
  }

  const sparkle = (x, y, r) => (
    <path
      d={`M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`}
      fill="#fff"
      opacity=".9"
    />
  )
  const shimmer = (clip) =>
    motion ? <rect x="-10" y="-10" width="120" height="120" fill={url('shim')} clipPath={url(clip)} /> : null

  // ---------- Emblémy ----------
  let art
  if (key === 'bronze') {
    art = (
      <>
        <polygon points={starPoints(18, 45, 41.5)} fill={url('m')} {...mStroke} />
        <circle cx="50" cy="50" r="35" fill={P.metal.b} />
        <circle cx="50" cy="50" r="32" fill={url('face')} />
        {!lod.tiny && <circle cx="50" cy="50" r="27" fill="none" stroke={P.metal.b} strokeOpacity=".55" strokeWidth="1.2" strokeDasharray="2 2.6" />}
        {triGem(47, 15)}
      </>
    )
  } else if (key === 'silver') {
    const shield = 'M22 12 H78 Q86 12 86 20 V46 C86 68 69 83 50 93 C31 83 14 68 14 46 V20 Q14 12 22 12 Z'
    art = (
      <>
        {lod.full && (
          <g fill={url('m')} {...mStroke}>
            <path d="M15 26 L-4 18 L4 40 L15 46 Z" />
            <path d="M15 52 L0 56 L11 68 Z" />
            <path d="M85 26 L104 18 L96 40 L85 46 Z" />
            <path d="M85 52 L100 56 L89 68 Z" />
          </g>
        )}
        <path d={shield} fill={url('m')} {...mStroke} />
        <path d={shield} transform="translate(50 52) scale(.84) translate(-50 -52)" fill={P.metal.b} />
        <path d={shield} transform="translate(50 52) scale(.8) translate(-50 -52)" fill={url('face')} />
        {!lod.tiny && <path d="M24 34 H76" stroke={P.metal.hi} strokeOpacity=".5" strokeWidth="1.2" />}
        {lod.mid && <polygon points="50,14 56,22 50,30 44,22" fill={url('gem')} stroke={P.metal.b} strokeWidth="1" />}
        {triGem(53, 16)}
      </>
    )
  } else if (key === 'gold') {
    art = (
      <>
        {lod.full && <Wings n={3} fill={url('m')} stroke={P.metal.b} y={50} x={90} />}
        <polygon points={starPoints(8, 49, 33)} fill={url('m')} {...mStroke} />
        {lod.full && <polygon points={starPoints(8, 41, 30, -67.5)} fill={P.metal.b} opacity=".3" />}
        <circle cx="50" cy="50" r="25" fill={P.metal.b} />
        <circle cx="50" cy="50" r="22.5" fill={url('face')} />
        {triGem(48, 13)}
      </>
    )
  } else if (key === 'diamond') {
    const A = [36, 14], B = [64, 14], Pt = [50, 94]
    const G = [[12, 34], [31, 34], [50, 34], [69, 34], [88, 34]]
    const tri = (...p) => p.map((q) => q.join(',')).join(' ')
    const facets = [
      [G[0], A, G[1]], [G[1], A, G[2]], [A, B, G[2]], [G[2], B, G[3]], [G[3], B, G[4]],
      [G[0], G[1], Pt], [G[1], G[2], Pt], [G[2], G[3], Pt], [G[3], G[4], Pt],
    ]
    const outline = `M${A} L${B} L${G[4]} L${Pt} L${G[0]} Z`
    art = (
      <>
        <defs>
          <clipPath id={id('gemclip')}><path d={outline} /></clipPath>
        </defs>
        {lod.full && <Wings n={4} fill={url('m')} stroke={P.metal.b} y={40} />}
        <path d={outline} fill={url('gem')} stroke={P.gem.b} strokeWidth="1.6" strokeLinejoin="round" />
        {lod.full &&
          facets.map((f, i) => (
            <polygon key={i} points={tri(...f)} fill={i % 2 ? '#000' : '#fff'} opacity={i % 2 ? 0.13 : 0.2} stroke={P.gem.hi} strokeOpacity=".35" strokeWidth=".5" />
          ))}
        {!lod.full && !lod.tiny && <path d={`M${G[0]} L${G[4]}`} stroke={P.gem.hi} strokeOpacity=".6" strokeWidth="1.2" />}
        {shimmer('gemclip')}
        {lod.full && (
          <>
            {sparkle(86, 12, 6)}
            {sparkle(14, 66, 3.5)}
          </>
        )}
      </>
    )
  } else if (key === 'gymbro') {
    const crest = 'M50 4 L86 18 V46 C86 69 69 84 50 94 C31 84 14 69 14 46 V18 Z'
    art = (
      <>
        <defs>
          <clipPath id={id('gemclip')}><polygon points="50,24 69,44 50,64 31,44" /></clipPath>
        </defs>
        {lod.full && <Wings n={5} fill={url('m')} stroke={P.metal.b} y={44} big />}
        {lod.full && <Laurel fill={url('m')} stroke={P.metal.b} />}
        <path d={crest} fill={url('m')} {...mStroke} />
        <path d={crest} transform="translate(50 50) scale(.84) translate(-50 -50)" fill={url('face')} />
        <polygon points="50,24 69,44 50,64 31,44" fill={url('gem')} stroke={P.metal.b} strokeWidth="1.4" strokeLinejoin="round" />
        {lod.full && (
          <g opacity=".5">
            <polygon points="50,24 69,44 50,44" fill="#fff" opacity=".35" />
            <polygon points="50,44 50,64 31,44" fill="#000" opacity=".3" />
          </g>
        )}
        {shimmer('gemclip')}
        {lod.mid && <polygon points={starPoints(5, 6, 2.6, -90, 50, 4)} fill={P.metal.hi} stroke={P.metal.b} strokeWidth=".8" />}
      </>
    )
  } else if (key === 'massmonster') {
    const spikes = '50,1 60,28 80,14 72,42 97,50 72,58 80,86 60,72 50,99 40,72 20,86 28,58 3,50 28,42 20,14 40,28'
    art = (
      <>
        <defs>
          <clipPath id={id('gemclip')}><polygon points={starPoints(3, 24, 24, -90, 50, 52)} /></clipPath>
        </defs>
        {lod.hero && (
          <g opacity=".6">
            <circle cx="50" cy="50" r="62" fill="none" stroke={P.glow} strokeWidth="1.3" />
            <circle cx="50" cy="50" r="69" fill="none" stroke={P.glow} strokeWidth=".7" strokeDasharray="2 5" />
          </g>
        )}
        {lod.mid && (
          <g fill={url('m')} {...mStroke}>
            <path d="M34 26 C16 20 8 4 18 -10 C20 4 28 12 42 18 Z" />
            <path d="M66 26 C84 20 92 4 82 -10 C80 4 72 12 58 18 Z" />
          </g>
        )}
        <polygon points={spikes} fill={url('m')} {...mStroke} />
        {lod.full && <polygon points={spikes} transform="translate(50 50) scale(.72) translate(-50 -50)" fill={url('face')} opacity=".9" />}
        <polygon points={starPoints(3, 26, 26, -90, 50, 52)} fill={url('gem')} stroke={P.gem.b} strokeWidth="1.4" strokeLinejoin="round" />
        {lod.full && (
          <g stroke={P.gem.hi} strokeOpacity=".45" strokeWidth=".7">
            <path d="M50 26 L50 78 M27.5 39 L72.5 65 M72.5 39 L27.5 65" />
          </g>
        )}
        {shimmer('gemclip')}
      </>
    )
  } else {
    art = (
      <>
        <defs>
          <clipPath id={id('gemclip')}><circle cx="50" cy="52" r="23" /></clipPath>
        </defs>
        {lod.hero && (
          <g opacity=".42">
            {Array.from({ length: 16 }, (_, i) => (
              <path key={i} d="M47.4 -2 L52.6 -2 L50 -26 Z" fill={P.glow} transform={`rotate(${i * 22.5 + 11.25} 50 52)`} />
            ))}
          </g>
        )}
        {lod.full && <Wings n={5} fill={url('m')} stroke={P.metal.b} y={48} x={91} big />}
        {lod.full && <Laurel fill={url('m')} stroke={P.metal.b} />}
        <polygon points={starPoints(12, 44, 35, -90, 50, 52)} fill={url('m')} {...mStroke} />
        <circle cx="50" cy="52" r="28" fill={P.metal.b} />
        <circle cx="50" cy="52" r="25.5" fill={url('face')} />
        <circle cx="50" cy="52" r="22" fill={url('gem')} stroke={P.gem.b} strokeWidth="1" />
        {lod.full && (
          <g clipPath={url('gemclip')} opacity=".55">
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} d="M50 52 L50 28 L59.2 29.8 Z" fill={i % 2 ? '#000' : '#fff'} opacity={i % 2 ? 0.25 : 0.3} transform={`rotate(${i * 45} 50 52)`} />
            ))}
          </g>
        )}
        {shimmer('gemclip')}
        {!lod.tiny && <polygon points={starPoints(5, 9, 3.8, -90, 50, 53)} fill={P.metal.hi} stroke={P.metal.b} strokeWidth=".8" />}
        {lod.mid && (
          <g stroke={P.metal.b} strokeWidth="1.2" strokeLinejoin="round">
            <path d="M30 14 L30 -1 L40 7 L50 -10 L60 7 L70 -1 L70 14 Z" fill={url('m')} />
            <circle cx="50" cy="-1" r="2.6" fill={P.gem.a} />
            <circle cx="36" cy="6" r="1.7" fill={P.gem.a} />
            <circle cx="64" cy="6" r="1.7" fill={P.gem.a} />
          </g>
        )}
      </>
    )
  }

  const svg = (
    <svg
      width={s}
      height={s}
      viewBox="0 0 100 100"
      overflow="visible"
      aria-hidden="true"
      style={{
        display: 'block',
        overflow: 'visible',
        flex: '0 0 auto',
        filter: glow && !dim ? `drop-shadow(0 0 ${(s * GLOW_K[key]).toFixed(1)}px ${P.glow})` : 'none',
      }}
    >
      <defs>
        {metalGrad('m', P.metal)}
        {gemGrad('face', P.face)}
        {gemGrad('gem', P.gem)}
        {metalGrad('rib', P.ribbon)}
        {motion && (
          <linearGradient id={id('shim')} x1="0" y1="0" x2="1" y2="0" gradientTransform="translate(-1 0)">
            <stop offset=".35" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".5" />
            <stop offset=".65" stopColor="#fff" stopOpacity="0" />
            {/* SVG animace, ne CSS transform rodiče — nerozbije fixed modály. */}
            <animateTransform attributeName="gradientTransform" type="translate" values="-1 0; 1.6 0; 1.6 0" keyTimes="0; 0.55; 1" dur="4.5s" repeatCount="1" fill="freeze" />
          </linearGradient>
        )}
        {/* Zamčený rank: jednotná silueta (každý tier stejně „zhasnutý"). */}
        <filter id={id('sil')} x="-20%" y="-20%" width="140%" height="140%">
          <feFlood style={{ floodColor: 'rgb(255 255 255 / 0.16)' }} />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </defs>
      <g filter={dim ? url('sil') : undefined}>
        {art}
        {ribbon()}
      </g>
    </svg>
  )

  if (emblemOnly) return svg

  return (
    <div className="flex flex-col items-center gap-2">
      {svg}
      {!rank.division && !dim && (
        // Štítek i název v barvách tématu: světlý kov tieru (stříbrná,
        // zlatá) nebyl na bílé kartě světlého tématu k přečtení.
        <span className="rounded-lg border border-line px-2 py-1 text-xs font-bold text-ink2">Top tier</span>
      )}
      {showName && (
        <span className={`font-bold text-ink ${size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-xl'}`}>
          {rank.name}
        </span>
      )}
    </div>
  )
}

// Křídla — vějíř pírek z boků emblému ven a nahoru, druhé zrcadlově.
// x = kořen křídla (u velké hvězdy / slunce dál ven, jinak je schovají).
function Wings({ n, fill, stroke, y = 50, big = false, x }) {
  const one = (
    <g transform={`translate(${x ?? (big ? 82 : 80)} ${y})`}>
      {Array.from({ length: n }, (_, i) => {
        const t = n <= 1 ? 0 : i / (n - 1)
        const ang = -(6 + t * 52)
        const len = (big ? 40 : 32) * (1 - 0.14 * t)
        const fw = (big ? 10 : 8.5) * (1 - 0.2 * t)
        return (
          <path
            key={i}
            d={`M0 ${fw * 0.25} C ${len * 0.32} ${-fw}, ${len * 0.78} ${-fw * 0.7}, ${len} ${-fw * 0.05} C ${len * 0.78} ${fw * 0.55}, ${len * 0.34} ${fw * 0.9}, 0 ${fw * 0.5} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth=".9"
            transform={`rotate(${ang})`}
            opacity={0.97 - 0.04 * i}
          />
        )
      })}
    </g>
  )
  return (
    <>
      {one}
      <g transform="translate(100 0) scale(-1 1)">{one}</g>
    </>
  )
}

// Vavřín kolem spodku — levá ratolest a zrcadlově pravá.
function Laurel({ fill, stroke }) {
  const leaves = [
    [31, 98, -25],
    [22, 93, -42],
    [15, 85, -58],
    [10, 75, -72],
    [8, 64, -86],
  ]
  const one = (
    <g>
      <path d="M40 101 Q14 95 7 58" fill="none" stroke={stroke} strokeWidth="1.2" />
      {leaves.map(([x, yy, a], i) => (
        <ellipse key={i} cx={x} cy={yy} rx="5.6" ry="2.3" fill={fill} stroke={stroke} strokeWidth=".6" transform={`rotate(${a} ${x} ${yy})`} />
      ))}
    </g>
  )
  return (
    <>
      {one}
      <g transform="translate(100 0) scale(-1 1)">{one}</g>
    </>
  )
}
