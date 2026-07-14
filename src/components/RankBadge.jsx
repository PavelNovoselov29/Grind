// Odznak ranku — design „FORGED" (broušený kov) dle reference The Ranks.
// KAŽDÝ tier má kovový ŠESTIHRANNÝ (hexagon) emblém: zkosený lesklý okraj,
// broušený kovový povrch a nýty v rozích (bez ikony uprostřed). Od Goldu
// výš přibývají kovová křídla, vrchol (Mr. Olympia) má korunu + paprsky.
// Celé z CSS + SVG (žádné obrázky) → ostré v jakékoli velikosti.

// Mapování názvu tieru (z ranks.js) na klíč designu.
const TIER_KEY = {
  Bronze: 'bronze',
  Silver: 'silver',
  Gold: 'gold',
  Diamond: 'diamond',
  'Gym Bro': 'gymbro',
  'Mass Monster': 'massmonster',
  'Mr. Olympia': 'mrolympia',
}

// Paleta barev pro každý tier (a = základ, b = stín, hi = světlo, glow = záře).
const C = {
  bronze: { a: '#E08B43', b: '#7A3E12', hi: '#FFCC8E', glow: '#FF9A3D' },
  silver: { a: '#CDD6E2', b: '#6E7A8C', hi: '#FFFFFF', glow: '#C9D6EA' },
  gold: { a: '#FFC94D', b: '#9A6A06', hi: '#FFF3BE', glow: '#FFCB3D' },
  diamond: { a: '#5FD0F7', b: '#1C76B8', hi: '#DFF6FF', glow: '#46C6FF' },
  gymbro: { a: '#46E08C', b: '#0F7A3D', hi: '#BFFAD7', glow: '#28E07C' },
  massmonster: { a: '#C06BF5', b: '#5B1C9E', hi: '#ECD0FF', glow: '#B14DFF' },
  mrolympia: { a: '#FFD75E', b: '#9A6A06', hi: '#FFF3BE', glow: '#FFD75E' },
}

// Šestihran s vrcholem nahoře (pointy-top) — tvar emblému dle reference.
const HEX = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)'

// Konfigurace každého tieru: ikona, počet křídel, intenzita záře, extra.
const CFG = {
  bronze: { icon: 'dumbbell', wings: 0, glowK: 0.1 },
  silver: { icon: 'kettlebell', wings: 0, glowK: 0.13 },
  gold: { icon: 'plate', wings: 2, glowK: 0.17 },
  diamond: { icon: 'barbell', wings: 2, glowK: 0.22 },
  gymbro: { icon: 'biceps', wings: 3, glowK: 0.24 },
  massmonster: { icon: 'gorilla', wings: 3, glowK: 0.28 },
  mrolympia: { icon: 'crown', wings: 4, glowK: 0.34, rays: true, crown: true },
}

const SIZES = { sm: 60, md: 104, lg: 150 }

// Z divize spočítá počet rozsvícených hvězd (víc = vyšší divize).
function divisionStars(division) {
  return { III: 1, II: 2, I: 3 }[division] || 0
}

// --- SVG pomocníci (vracejí řetězec markup, vkládá se přes innerHTML) ---

let WGID = 0
// Jedno křídlo (míří ven & nahoru z kořene) — těsný vějíř kovových pírek.
function wingSVG(c, tiers, s) {
  const id = 'wg' + WGID++
  const piv = [10, 70]
  const n = Math.min(5, tiers + 2)
  let paths = ''
  for (let i = 0; i < n; i++) {
    const t = n <= 1 ? 0 : i / (n - 1)
    const ang = -(10 + t * 52)
    const len = 64 * (1 - 0.12 * t)
    const fw = 18 * (1 - 0.18 * t)
    const d = `M0 ${fw * 0.25} C ${len * 0.32} ${-fw}, ${len * 0.78} ${-fw * 0.7}, ${len} ${-fw * 0.05} C ${len * 0.78} ${fw * 0.55}, ${len * 0.34} ${fw * 0.9}, 0 ${fw * 0.5} Z`
    paths += `<path d="${d}" fill="url(#${id})" stroke="${c.b}" stroke-width="1.4" transform="translate(${piv[0]} ${piv[1]}) rotate(${ang})" opacity="${0.97 - 0.03 * i}"/>`
  }
  return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" style="display:block;overflow:visible"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c.b}"/><stop offset=".5" stop-color="${c.a}"/><stop offset="1" stop-color="${c.hi}"/></linearGradient></defs>${paths}</svg>`
}

export default function RankBadge({
  rank,
  size = 'md',
  glow = true,
  showName = true,
  dim = false,
  emblemOnly = false,
}) {
  const key = TIER_KEY[rank.tier] || 'bronze'
  const c = C[key]
  const cfg = CFG[key]
  const s = typeof size === 'number' ? size : SIZES[size] || SIZES.md
  const px = (n) => n.toFixed(2) + 'px'
  const big = s >= 40 // pod tuto velikost vynecháme křídla/paprsky/korunu/nýty

  const container = {
    position: 'relative',
    width: px(s),
    height: px(s),
    flex: '0 0 auto',
    filter: dim
      ? 'grayscale(1) brightness(0.62)'
      : glow
        ? `drop-shadow(0 0 ${px(s * cfg.glowK)} ${c.glow})`
        : 'none',
    opacity: dim ? 0.42 : 1,
  }

  // Vnější zkosený kovový okraj (rim) — lesklý kov kolem dokola.
  const rim = {
    position: 'absolute',
    inset: '0',
    clipPath: HEX,
    background: `conic-gradient(from 210deg, ${c.b}, ${c.hi} 18%, ${c.a} 38%, ${c.b} 55%, ${c.hi} 74%, ${c.a} 90%, ${c.b})`,
  }
  // Tmavá mezera mezi okrajem a vnitřní deskou (dává hloubku).
  const ringIns = s * 0.055
  const ring = {
    position: 'absolute',
    top: px(ringIns),
    left: px(ringIns),
    right: px(ringIns),
    bottom: px(ringIns),
    clipPath: HEX,
    background: c.b,
  }
  // Vnitřní kovová deska s broušeným leskem.
  const ins = s * 0.11
  const face = {
    position: 'absolute',
    top: px(ins),
    left: px(ins),
    right: px(ins),
    bottom: px(ins),
    clipPath: HEX,
    background: `radial-gradient(120% 120% at 32% 18%, ${c.hi}, ${c.a} 48%, ${c.b})`,
    boxShadow: `inset 0 ${px(s * 0.045)} ${px(s * 0.09)} rgba(255,255,255,0.4), inset 0 -${px(s * 0.06)} ${px(s * 0.11)} rgba(0,0,0,0.55)`,
  }
  // Broušená kovová textura (jemné soustředné „kartáčování") přes desku.
  const brushed = {
    position: 'absolute',
    top: px(ins),
    left: px(ins),
    right: px(ins),
    bottom: px(ins),
    clipPath: HEX,
    background: `repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.12) 0deg 1.4deg, rgba(0,0,0,0.1) 1.4deg 2.8deg)`,
    opacity: 0.35,
    mixBlendMode: 'overlay',
  }
  // Lesklý odlesk na horní hraně.
  const sheen = {
    position: 'absolute',
    top: px(s * 0.13),
    left: '26%',
    right: '26%',
    height: px(s * 0.16),
    clipPath: 'polygon(0 0,100% 0,76% 100%,24% 100%)',
    background: 'linear-gradient(rgba(255,255,255,0.7),rgba(255,255,255,0))',
    opacity: 0.6,
  }
  // Nýty v rozích šestihranu (kovový „forged" detail).
  const hasRivets = big && !dim
  const rivetR = s * 0.05
  // Pozice 6 vrcholů hexagonu (procenta) – posunuté dovnitř, ať sedí na okraji.
  const rivetPos = [
    [50, 9],
    [88, 30],
    [88, 70],
    [50, 91],
    [12, 70],
    [12, 30],
  ]
  const rivets = rivetPos.map(([x, y], i) => (
    <div
      key={i}
      style={{
        position: 'absolute',
        width: px(rivetR * 2),
        height: px(rivetR * 2),
        left: `calc(${x}% - ${px(rivetR)})`,
        top: `calc(${y}% - ${px(rivetR)})`,
        borderRadius: '50%',
        background: `radial-gradient(circle at 35% 30%, ${c.hi}, ${c.a} 55%, ${c.b})`,
        boxShadow: `inset 0 0 0 ${px(rivetR * 0.3)} ${c.b}55, 0 1px 1px rgba(0,0,0,0.5)`,
      }}
    />
  ))

  // Paprsky (jen vrchol).
  const hasRays = cfg.rays && !dim && big
  const rays = {
    position: 'absolute',
    width: px(s * 1.7),
    height: px(s * 1.7),
    left: px(-s * 0.35),
    top: px(-s * 0.35),
    borderRadius: '50%',
    background: `repeating-conic-gradient(from 0deg, ${c.glow}66 0 3deg, transparent 3deg 12deg)`,
    WebkitMaskImage: 'radial-gradient(circle,#000 38%,transparent 64%)',
    maskImage: 'radial-gradient(circle,#000 38%,transparent 64%)',
    opacity: 0.85,
  }

  // Křídla (od Goldu výš) — kořen na boku emblému, pírka ven & nahoru.
  const hasWings = cfg.wings > 0 && big
  const wingTop = px(s * 0.5 - s * 0.7)

  // Koruna (jen vrchol).
  const hasCrown = cfg.crown && !dim && big
  const cw = s * 0.5
  const ch = s * 0.26
  const crown = {
    position: 'absolute',
    left: px(s * 0.5 - cw / 2),
    top: px(-s * 0.13),
    width: px(cw),
    height: px(ch),
    clipPath: 'polygon(0 100%,14% 42%,32% 74%,50% 8%,68% 74%,86% 42%,100% 100%)',
    background: `linear-gradient(180deg, ${c.hi}, ${c.a})`,
    filter: `drop-shadow(0 0 ${px(s * 0.05)} ${c.glow})`,
  }

  const stars = divisionStars(rank.division)

  const emblem = (
    <div style={container}>
      {hasRays && <div style={rays} />}
      {hasWings && (
        <>
          <div
            style={{ position: 'absolute', left: px(s * 0.5), top: wingTop }}
            dangerouslySetInnerHTML={{ __html: wingSVG(c, cfg.wings, s) }}
          />
          <div
            style={{ position: 'absolute', left: px(-s * 0.5), top: wingTop, transform: 'scaleX(-1)' }}
            dangerouslySetInnerHTML={{ __html: wingSVG(c, cfg.wings, s) }}
          />
        </>
      )}
      <div style={rim} />
      <div style={ring} />
      <div style={face} />
      <div style={brushed} />
      <div style={sheen} />
      {hasRivets && rivets}
      {hasCrown && <div style={crown} />}
    </div>
  )

  // Režim „jen emblém" — pro malé inline použití (HUD, progress bar, hlavičky).
  if (emblemOnly) return emblem

  return (
    <div className="flex flex-col items-center gap-2">
      {emblem}

      {/* Divize jako hvězdy (apex Mr. Olympia místo nich ukáže MAX) */}
      {rank.division ? (
        <div className="flex items-center gap-0.5" style={{ opacity: dim ? 0.5 : 1 }}>
          {[1, 2, 3].map((i) => {
            const on = i <= stars
            return (
              <svg key={i} width={size === 'lg' ? 12 : 9} height={size === 'lg' ? 12 : 9} viewBox="0 0 24 24" fill={on ? c.glow : 'rgba(255,255,255,0.18)'}>
                <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 18.6 6.1 21.3l1.2-6.6L2.5 9.5l6.6-.9z" />
              </svg>
            )
          })}
        </div>
      ) : (
        !dim && (
          <span
            className="rounded-full px-2 py-0.5 text-[0.6rem] font-black tracking-widest"
            style={{ color: c.hi, border: `1px solid ${c.glow}66`, boxShadow: `0 0 12px ${c.glow}55` }}
          >
            MAX
          </span>
        )
      )}

      {/* Název ranku */}
      {showName && (
        <span
          className={`font-extrabold tracking-tight ${
            size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-xl'
          }`}
          style={{ color: c.a }}
        >
          {rank.name}
        </span>
      )}
    </div>
  )
}
