// =============================================================
//  IKONY JÍDEL — náhrada za emoji v jídelníčku.
//
//  Ve výživě je ikona jen orientační bod: člověk hledá „kuřecí prsa"
//  očima podle názvu a ikona mu jen napoví kategorii. Proto jsou
//  záměrně jednoduché — silueta plus jeden akcent. Detail se na
//  24–40 px stejně ztratí a jen by zašuměl seznam.
//
//  Barva nese informaci: maso červené, ryby modré, mléčné krémové,
//  sacharidy zlaté, zelenina zelená, ovoce podle skutečné barvy,
//  sladké hnědé. Kategorie se tak dá poznat i koutkem oka.
// =============================================================
import { useId } from 'react'

// [světlo, základ, stín] — jídlo vypadá líp s plným tvarem než s linkou.
const C = {
  meat: ['#FF8A7A', '#E4573F', '#9B2C18'],
  ham: ['#FFB3B8', '#F0798A', '#A8324A'],
  fish: ['#8FD9F5', '#3FA8DC', '#1A5E8C'],
  shell: ['#FFB79E', '#F2795A', '#A33C25'],
  egg: ['#FFF4E0', '#FFD98A', '#C99A2E'],
  dairy: ['#FFFFFF', '#F0EDE4', '#B9B2A0'],
  cheese: ['#FFE08A', '#F5BE3C', '#A8770C'],
  butter: ['#FFEFA8', '#F7D861', '#B08A12'],
  bread: ['#F0C48A', '#CF9550', '#8A5620'],
  rice: ['#FBFBF7', '#E8E6DC', '#A9A392'],
  green: ['#8FE39C', '#3FAF57', '#1B6B2C'],
  leaf: ['#A8EE9C', '#4CBE4A', '#1F7027'],
  olive: ['#C4D98A', '#87A83C', '#4A6414'],
  red: ['#FF9A8A', '#E8453C', '#992019'],
  orange: ['#FFC97A', '#F59A22', '#A65C05'],
  yellow: ['#FFE484', '#F5C51E', '#A8820A'],
  purple: ['#C9A3F0', '#8B55CC', '#4A2480'],
  blue: ['#A8C0F5', '#5E7FD9', '#2B3F8C'],
  brown: ['#C99A6E', '#8A5A32', '#4E2F14'],
  cocoa: ['#B07A50', '#7A4A22', '#3E2210'],
  nut: ['#E8BE8A', '#BC8B4E', '#6E4A1E'],
  pink: ['#FFB6D2', '#F06AA0', '#A22560'],
  plain: ['#C8D2DE', '#8C99AA', '#4A5666'],
}

function F({ size = 24, tone = 'plain', children, ...rest }) {
  const uid = useId().replace(/:/g, '')
  const [hi, a, b] = C[tone] || C.plain
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="glyph"
      aria-hidden="true"
      {...rest}
    >
      <defs>
        <linearGradient id={`f${uid}`} x1="6" y1="3" x2="18" y2="21" gradientUnits="userSpaceOnUse">
          <stop stopColor={hi} />
          <stop offset="0.5" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      {children({ fill: `url(#f${uid})`, hi, a, b })}
    </svg>
  )
}

// Kulaté ovoce se stopkou a lístkem — jablko, hruška, pomeranč…
const round = (r, cy) => ({ fill, hi }) => (
  <>
    <circle cx="12" cy={cy} r={r} fill={fill} />
    <path d="M12 5.4V3" stroke="#6B4A22" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M12.4 4.4c1-1.4 2.4-1.8 3.6-1.2-.4 1.6-1.8 2.4-3.6 1.2Z" fill="#4CBE4A" />
    <ellipse cx={12 - r * 0.38} cy={cy - r * 0.35} rx={r * 0.26} ry={r * 0.18} fill={hi} opacity="0.65" transform={`rotate(-30 ${12 - r * 0.38} ${cy - r * 0.35})`} />
  </>
)

const SHAPES = {
  // ---- maso, ryby ----
  chicken: ({ fill, hi }) => (
    <>
      <path d="M14.6 3.4c3.4 0 5.6 2.4 5.6 5.6 0 3.6-2.8 6.2-6.4 6.2-1.4 0-2.2.6-2.8 1.8l-1.4 2.8a2 2 0 0 1-3.6-1.8l1.2-2.6c.6-1.3.4-2.2-.6-3.2-1-1-1.4-2.2-1.4-3.6 0-3.2 2.4-5.2 5.6-5.2h3.8Z" fill={fill} />
      <path d="M6.8 19.2 4.4 21.4a1.3 1.3 0 0 1-1.8-1.8l2.2-2.4" fill={hi} />
      <path d="M10.4 6.4c-1.6.4-2.6 1.4-3 3" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  // Pečený krocan: dvě paličky nahoře dávají siluetě, co jí chybělo —
  // samotný ovál byl na malé velikosti nerozpoznatelná kaňka.
  turkey: ({ fill, hi }) => (
    <>
      <path d="M7.4 8.6c0-1.7 1-2.8 2.4-2.8 1.3 0 2.2.9 2.2 2.2v2.4H7.4V8.6Z" fill={hi} />
      <path d="M12 8c0-1.7 1-2.8 2.4-2.8 1.3 0 2.3.9 2.3 2.2v3H12V8Z" fill={hi} opacity="0.85" />
      <path d="M9.8 4.4 8.6 2.8M14.6 4 15.8 2.4" stroke="#E8E0D0" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3.6 14.6c0-2.6 3.6-4.4 8.4-4.4s8.4 1.8 8.4 4.4c0 3.4-3.8 6-8.4 6s-8.4-2.6-8.4-6Z" fill={fill} />
      <path d="M7.6 16c1.4 1.4 2.8 2 4.4 2s3-.6 4.4-2" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
    </>
  ),
  // Steak: na 26 px se vnitřní kresba ztratí, takže tvar nese bílý
  // lem tuku a kost — bez nich to byl jen červený puntík.
  steak: ({ fill, b }) => (
    <>
      <path d="M4.6 12.4c0-4.2 3.4-7.4 8-7.4 4.4 0 7.4 2.6 7.4 6.2 0 4.8-3.8 8.6-8.6 8.6-4 0-6.8-2.8-6.8-7.4Z" fill="#F7EFE0" />
      <path d="M6.8 12.6c0-3.2 2.6-5.6 6-5.6 3.2 0 5.4 2 5.4 4.6 0 3.6-2.8 6.6-6.4 6.6-3 0-5-2.2-5-5.6Z" fill={fill} />
      <path d="M10.4 11c1.6-.6 3-.4 4.2.6" stroke="#F7EFE0" strokeWidth="1.3" strokeLinecap="round" opacity="0.75" />
      <path d="M9.8 14.8c1.4-.6 2.6-.5 3.8.4" stroke="#F7EFE0" strokeWidth="1.1" strokeLinecap="round" opacity="0.55" />
      <circle cx="7" cy="8.2" r="2" fill="#F7EFE0" />
      <circle cx="7" cy="8.2" r="0.9" fill={b} opacity="0.35" />
    </>
  ),
  ham: ({ fill, hi }) => (
    <>
      <path d="M6.6 6.6c2.8-2.8 7-2.8 9.6-.2 2.6 2.6 2.6 6.8-.2 9.6-2.4 2.4-5 3.6-6.4 2.2-.8-.8-.6-1.8.2-2.8.8-1-.2-2-1.2-1.2-1 .8-2 1-2.8.2-1.4-1.4-.2-4 2.2-6.4l-1.4-1.4Z" fill={fill} />
      <path d="M4 20l2.6-2.6" stroke="#E8E0D0" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12.6" cy="10.4" r="2.2" fill={hi} opacity="0.5" />
    </>
  ),
  sausage: ({ fill, hi }) => (
    <>
      <path d="M4.4 15.4c0-1.2 1-2.2 2.2-2.2h10.8c1.2 0 2.2 1 2.2 2.2s-1 2.2-2.2 2.2H6.6a2.2 2.2 0 0 1-2.2-2.2Z" fill={fill} />
      <path d="M3 12.4c0-1 .8-1.8 1.8-1.8h14.4c1 0 1.8.8 1.8 1.8s-.8 1.8-1.8 1.8H4.8A1.8 1.8 0 0 1 3 12.4Z" fill="#E8B878" />
      <path d="M6.4 8.4c1.6 1 3.4 1.2 5.6.6 2.2-.6 4-.4 5.6.6" stroke={hi} strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </>
  ),
  bacon: ({ fill, hi }) => (
    <>
      <path d="M3 7.6c3-2.6 5.4-1 8.4.6 3 1.6 5.4 3.2 9.6.6v5c-4.2 2.6-6.6 1-9.6-.6-3-1.6-5.4-3.2-8.4-.6v-5Z" fill={fill} />
      <path d="M3 10.6c3-2.6 5.4-1 8.4.6 3 1.6 5.4 3.2 9.6.6" stroke={hi} strokeWidth="1.4" opacity="0.65" />
      <path d="M3 14.2c3-2.6 5.4-1 8.4.6 3 1.6 5.4 3.2 9.6.6v3c-4.2 2.6-6.6 1-9.6-.6-3-1.6-5.4-3.2-8.4-.6v-3Z" fill={fill} opacity="0.8" />
    </>
  ),
  fish: ({ fill, hi }) => (
    <>
      <path d="M2.6 12c2.6-4 6-6 10-6 3.6 0 6.4 1.6 8.8 4.4l-2.6 1.6 2.6 1.6c-2.4 2.8-5.2 4.4-8.8 4.4-4 0-7.4-2-10-6Z" fill={fill} />
      <circle cx="7.6" cy="10.8" r="1.2" fill="#0F2233" />
      <circle cx="7.2" cy="10.4" r="0.4" fill="#fff" />
      <path d="M12.4 8.4c1.6 1.8 1.6 5.4 0 7.2" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  shrimp: ({ fill, hi }) => (
    <>
      <path d="M19 7.4c-3.6-1.4-7.2-.6-9.8 2C6.4 12.2 6 15.4 8 18c1.4 1.8 3.6 2.2 5 1 1-.8.8-2-.2-2.6-1-.6-1.4-1.6-.8-2.6.8-1.4 2.6-2 5-1.6l2-4.8Z" fill={fill} />
      <path d="M19 7.4c1.4-1.6 2.2-3 2-4.4-1.6.6-2.8 1.8-3.6 3.4" fill={fill} opacity="0.8" />
      <circle cx="16.6" cy="9.4" r="1" fill="#5C1A0C" />
      <path d="M11 11.6c1.4-1 2.8-1.4 4.4-1.2" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  fishcake: ({ fill, a }) => (
    <>
      <circle cx="12" cy="12" r="8.6" fill={fill} />
      <path d="M12 12c0-2.6 2-4.2 4.4-3.6-1.8.6-2.6 2-2.4 3.6.2 1.8-1 3-2.6 2.8-1.4-.2-2.2-1.2-2-2.4" fill={a} opacity="0.9" />
      <circle cx="12" cy="12" r="8.6" stroke={a} strokeWidth="1.2" opacity="0.5" />
    </>
  ),

  // ---- vejce, mléčné ----
  egg: ({ fill, hi }) => (
    <>
      <path d="M12 2.6c3.8 0 6.6 5.4 6.6 9.8 0 4.2-2.8 7-6.6 7s-6.6-2.8-6.6-7c0-4.4 2.8-9.8 6.6-9.8Z" fill={fill} />
      <ellipse cx="9.6" cy="9" rx="1.6" ry="2.4" fill={hi} opacity="0.8" transform="rotate(-18 9.6 9)" />
    </>
  ),
  milk: ({ fill, a }) => (
    <>
      <path d="M8 2.6h8v3.2l2 3.6v11a1.6 1.6 0 0 1-1.6 1.6H7.6A1.6 1.6 0 0 1 6 20.4v-11l2-3.6V2.6Z" fill={fill} />
      <rect x="8" y="12" width="8" height="5.4" rx="0.8" fill={a} opacity="0.35" />
      <path d="M8 5.8h8" stroke={a} strokeWidth="1.2" opacity="0.5" />
    </>
  ),
  yogurt: ({ fill, hi, a }) => (
    <>
      <path d="M5 8.6h14l-1.4 11A2 2 0 0 1 15.6 21.4H8.4A2 2 0 0 1 6.4 19.6L5 8.6Z" fill={fill} />
      <rect x="4" y="6.4" width="16" height="2.8" rx="1.2" fill={hi} />
      <path d="M8.4 12h7.2" stroke={a} strokeWidth="1.3" strokeLinecap="round" opacity="0.4" />
    </>
  ),
  cheese: ({ fill, b }) => (
    <>
      <path d="M2.6 12.6 12 6.4l9.4 4.2v6.4a1.4 1.4 0 0 1-1.4 1.4H4a1.4 1.4 0 0 1-1.4-1.4v-4.4Z" fill={fill} />
      <circle cx="7.4" cy="14.4" r="1.5" fill={b} opacity="0.45" />
      <circle cx="13" cy="16" r="1.1" fill={b} opacity="0.45" />
      <circle cx="17.4" cy="13.4" r="1.3" fill={b} opacity="0.45" />
    </>
  ),
  butter: ({ fill, hi }) => (
    <>
      <path d="M3 13.4 8.6 8h11.8a1 1 0 0 1 1 1v6.4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2Z" fill={fill} />
      <path d="M8.6 8v8.4" stroke={hi} strokeWidth="1.3" opacity="0.6" />
      <path d="M11 10.4h7.4" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
    </>
  ),

  // ---- pečivo, obiloviny ----
  bread: ({ fill, hi }) => (
    <>
      <path d="M3.6 10.4c0-3.4 3.6-5.4 8.4-5.4s8.4 2 8.4 5.4c0 1.4-1 2.2-2.2 2.2v5a1.6 1.6 0 0 1-1.6 1.6H7.4a1.6 1.6 0 0 1-1.6-1.6v-5c-1.2 0-2.2-.8-2.2-2.2Z" fill={fill} />
      <path d="M7 9c1-1 2-1.4 3.4-1.2M13 8.2c1.2-.2 2.2.2 3.2 1" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.65" />
    </>
  ),
  baguette: ({ fill, hi }) => (
    <>
      <path d="M4.4 19.6c-1.2-1.2-1-3 .6-4.6L15.4 4.6c1.6-1.6 3.4-1.8 4.6-.6 1.2 1.2 1 3-.6 4.6L9 19.2c-1.6 1.6-3.4 1.6-4.6.4Z" fill={fill} />
      <path d="M8.6 14.4l1.8 1.8M11.4 11.6l1.8 1.8M14.2 8.8 16 10.6" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  rice: ({ fill, hi, a }) => (
    <>
      <path d="M3.6 12.6c0-3.6 3.8-6 8.4-6s8.4 2.4 8.4 6H3.6Z" fill={hi} />
      <path d="M3 13.4h18c-.4 4.4-4.2 7-9 7s-8.6-2.6-9-7Z" fill={fill} />
      <path d="M8 9.4c.8-.8 1.8-1.2 3-1.2" stroke={a} strokeWidth="1.2" strokeLinecap="round" opacity="0.4" />
    </>
  ),
  ricecracker: ({ fill, a }) => (
    <>
      <circle cx="12" cy="12" r="8.4" fill={fill} />
      <rect x="9" y="7.4" width="6" height="9.2" rx="1" fill={a} opacity="0.55" />
      <circle cx="12" cy="12" r="8.4" stroke={a} strokeWidth="1.1" opacity="0.4" />
    </>
  ),
  pasta: ({ fill, hi, a }) => (
    <>
      <path d="M3 14.6h18c-.6 4-4.4 6.4-9 6.4S3.6 18.6 3 14.6Z" fill="#EFE6D2" />
      <path d="M6 14c1.6-3.4 3.6-5.6 6-6.6 2.6-1 4.6-.4 6 1.6" stroke={fill} strokeWidth="2" strokeLinecap="round" />
      <path d="M8.6 14c1-2.6 2.6-4.4 4.6-5.2" stroke={hi} strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      <circle cx="14" cy="11.4" r="1.7" fill={a} />
      <circle cx="9.4" cy="12.6" r="1.3" fill={a} opacity="0.85" />
    </>
  ),
  cereal: ({ fill, hi, a }) => (
    <>
      <path d="M3 11h18c-.4 5-4.2 8-9 8s-8.6-3-9-8Z" fill="#E8EEF5" />
      <circle cx="8.6" cy="12.6" r="1.6" fill={fill} />
      <circle cx="13" cy="13.6" r="1.4" fill={hi} />
      <circle cx="16" cy="12" r="1.2" fill={fill} opacity="0.85" />
      <path d="M2 10.4h20" stroke={a} strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />
    </>
  ),
  corn: ({ fill, hi }) => (
    <>
      <path d="M12 2.6c3 0 5 3.4 5 8.4s-2 10.4-5 10.4-5-5.4-5-10.4 2-8.4 5-8.4Z" fill={fill} />
      <path d="M9.6 7.4c1.6.8 3.2.8 4.8 0M9.2 11c1.8.9 3.8.9 5.6 0M9.6 14.6c1.6.8 3.2.8 4.8 0" stroke={hi} strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
      <path d="M17 9c2.4-1.6 3.6-3.6 3.6-6-2.6.4-4.4 2-5.4 4.6" fill="#4CBE4A" opacity="0.9" />
    </>
  ),

  // ---- ovoce ----
  apple: round(7.4, 13.4),
  pear: ({ fill, hi }) => (
    <>
      <path d="M12 6c2 0 3 1.4 3 3 0 1.2 2.6 2.6 2.6 6.4 0 3.2-2.4 5.6-5.6 5.6S6.4 18.6 6.4 15.4C6.4 11.6 9 10.2 9 9c0-1.6 1-3 3-3Z" fill={fill} />
      <path d="M12 6V3" stroke="#6B4A22" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12.4 4.2c1-1.4 2.4-1.8 3.6-1.2-.4 1.6-1.8 2.4-3.6 1.2Z" fill="#4CBE4A" />
      <ellipse cx="9.6" cy="14" rx="1.5" ry="2.2" fill={hi} opacity="0.5" transform="rotate(-20 9.6 14)" />
    </>
  ),
  banana: ({ fill, hi }) => (
    <>
      <path d="M5 5.6c.6 6.6 4 10.6 10 11.8 2.4.5 3.8-.4 4.2-2.6-4.6.6-8.2-1.2-10.8-5.6-.9-1.5-1.8-2.7-3.4-3.6Z" fill={fill} />
      <path d="M5 5.6C4 5 3.4 5.4 3.6 6.8" stroke="#8A6A1E" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7.6 8.4c2 3.4 4.8 5.4 8.4 6" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  orange: round(7.6, 12.4),
  grapes: ({ fill, hi }) => (
    <>
      <path d="M12 2.6v3.2" stroke="#6B4A22" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12.4 4c1-1.2 2.2-1.6 3.4-1-.4 1.4-1.6 2.2-3.4 1Z" fill="#4CBE4A" />
      {[[9, 8.6], [15, 8.6], [12, 11], [7.4, 12.6], [16.6, 12.6], [12, 15.2], [9.4, 17.6], [14.6, 17.6]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill={fill} />
      ))}
      <circle cx="8.4" cy="8" r="0.8" fill={hi} opacity="0.7" />
    </>
  ),
  strawberry: ({ fill, hi }) => (
    <>
      <path d="M12 21c-4 0-6.8-3-6.8-6.8 0-3 2.4-5.6 6.8-5.6s6.8 2.6 6.8 5.6C18.8 18 16 21 12 21Z" fill={fill} />
      <path d="M6.4 8.2c1.6-1.2 3.4-1.8 5.6-1.8s4 .6 5.6 1.8c-1.4 1-3.2 1.4-5.6 1.4s-4.2-.4-5.6-1.4Z" fill="#4CBE4A" />
      <path d="M12 6.4V3.4" stroke="#2F7A2A" strokeWidth="1.6" strokeLinecap="round" />
      {[[10, 13], [14, 13], [12, 16], [9, 16.6], [15, 16.6]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.7" fill={hi} opacity="0.85" />
      ))}
    </>
  ),
  watermelon: ({ fill }) => (
    <>
      <path d="M2.6 6.6c6.2 0 12.6 0 18.8 0A9.4 9.4 0 0 1 2.6 6.6Z" fill="#4CBE4A" />
      <path d="M4.4 8.2h15.2A8 8 0 0 1 4.4 8.2Z" fill="#EAF7E4" />
      <path d="M5.6 9.6h12.8A6.8 6.8 0 0 1 5.6 9.6Z" fill={fill} />
      <circle cx="9.6" cy="11.6" r="0.7" fill="#2A1A10" />
      <circle cx="14.4" cy="11.6" r="0.7" fill="#2A1A10" />
      <circle cx="12" cy="13.6" r="0.7" fill="#2A1A10" />
    </>
  ),
  kiwi: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="12" r="8.6" fill="#8A6A2E" />
      <circle cx="12" cy="12" r="7" fill={fill} />
      <circle cx="12" cy="12" r="2.4" fill={hi} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => (
        <circle key={d} cx={12 + 4.4 * Math.cos((d * Math.PI) / 180)} cy={12 + 4.4 * Math.sin((d * Math.PI) / 180)} r="0.6" fill="#2A2A1A" />
      ))}
    </>
  ),
  blueberry: ({ fill, hi }) => (
    <>
      <circle cx="9" cy="14" r="5" fill={fill} />
      <circle cx="16" cy="10.6" r="4" fill={fill} opacity="0.9" />
      <path d="M9 9.4 7.6 8m1.4 1.4L10.4 8M9 9.4v1.2" stroke="#3E2A66" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="7.4" cy="12.4" r="1" fill={hi} opacity="0.6" />
    </>
  ),
  avocado: ({ fill, hi }) => (
    <>
      <path d="M12 2.8c4 0 6.8 4 6.8 9 0 5.6-3 9.4-6.8 9.4S5.2 17.4 5.2 11.8c0-5 2.8-9 6.8-9Z" fill="#3E7A2A" />
      <path d="M12 5.4c2.8 0 4.8 3.2 4.8 7 0 4.2-2.2 6.8-4.8 6.8s-4.8-2.6-4.8-6.8c0-3.8 2-7 4.8-7Z" fill={fill} />
      <ellipse cx="12" cy="13.6" rx="2.8" ry="3.2" fill="#8A5A22" />
      <ellipse cx="11.2" cy="12.6" rx="0.9" ry="1" fill={hi} opacity="0.5" />
    </>
  ),
  olive: ({ fill, hi }) => (
    <>
      <ellipse cx="12" cy="13.4" rx="5" ry="6.6" fill={fill} />
      <path d="M12 6.8c0-2 1.6-3.6 4-3.8-.2 2.2-1.6 3.6-4 3.8Z" fill="#4CBE4A" />
      <ellipse cx="12" cy="12.6" rx="1.6" ry="2.2" fill="#E24A3C" />
      <ellipse cx="9.8" cy="11.2" rx="0.9" ry="1.6" fill={hi} opacity="0.5" />
    </>
  ),
  tomato: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="13.6" r="7.4" fill={fill} />
      <path d="M12 6.2c-1.6-1.6-3.4-2-5-1.4.6 1.6 2 2.6 3.4 2.8m1.6-1.4c1.6-1.6 3.4-2 5-1.4-.6 1.6-2 2.6-3.4 2.8" fill="#4CBE4A" />
      <path d="M12 3.6v2.6" stroke="#2F7A2A" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="9.4" cy="11.4" rx="1.5" ry="2" fill={hi} opacity="0.55" transform="rotate(-25 9.4 11.4)" />
    </>
  ),

  // ---- zelenina ----
  broccoli: ({ fill, hi }) => (
    <>
      <path d="M10.6 13h2.8v6.6a1.4 1.4 0 0 1-2.8 0V13Z" fill="#B8D98A" />
      <path d="M7.4 6.4c.4-2 2.2-3.2 4.6-3.2s4.2 1.2 4.6 3.2c1.8.4 2.8 1.8 2.6 3.6-.2 2-1.8 3.2-4 3.2H8.8c-2.2 0-3.8-1.2-4-3.2-.2-1.8.8-3.2 2.6-3.6Z" fill={fill} />
      <circle cx="9.4" cy="7.4" r="1.2" fill={hi} opacity="0.6" />
      <circle cx="14.6" cy="8.6" r="1" fill={hi} opacity="0.5" />
    </>
  ),
  leafy: ({ fill, hi }) => (
    <>
      <path d="M12 21c-5 0-8.4-3.4-8.4-8 0-3.6 2.4-6 5.4-6 1.4 0 2.4.6 3 1.6.6-1 1.6-1.6 3-1.6 3 0 5.4 2.4 5.4 6 0 4.6-3.4 8-8.4 8Z" fill={fill} />
      <path d="M12 8.6V21M12 12c-1.6-1-3-1.4-4.4-1.2M12 15c1.6-1 3-1.4 4.4-1.2" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  carrot: ({ fill, hi }) => (
    <>
      <path d="M17.6 6.4 8.4 15.6c-1.6 1.6-3.4 3.4-5.2 5.2 2.2-.4 4.6-1.2 7-2.6 3.4-2 6-4.6 7.4-7.6.6-1.4.6-2.8 0-4.2Z" fill={fill} />
      <path d="M17.6 6.4c1.2-1.6 2.6-2.4 4.2-2.4-.4 1.6-1.4 2.8-2.8 3.6M17.6 6.4c-.4-1.8 0-3.4 1.2-4.6.8 1.4 1 2.8.6 4.4" fill="#4CBE4A" />
      <path d="M13.4 10.6 15 12.2M10.6 13.4l1.6 1.6" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  cucumber: ({ fill, hi }) => (
    <>
      <path d="M5.4 18.6c-2-2-1.6-5.6 1-8.2l4-4c2.6-2.6 6.2-3 8.2-1 2 2 1.6 5.6-1 8.2l-4 4c-2.6 2.6-6.2 3-8.2 1Z" fill={fill} />
      <circle cx="9" cy="14.4" r="0.8" fill={hi} opacity="0.7" />
      <circle cx="12" cy="11.4" r="0.8" fill={hi} opacity="0.7" />
      <circle cx="15" cy="8.6" r="0.8" fill={hi} opacity="0.7" />
    </>
  ),
  potato: ({ fill, b }) => (
    <>
      <path d="M4.4 13.6c0-4.4 3.4-7.4 8.2-7.4 4 0 6.8 2.2 6.8 5.4 0 4.6-3.8 8-8.6 8-3.8 0-6.4-2.4-6.4-6Z" fill={fill} />
      <circle cx="9.4" cy="11.6" r="0.8" fill={b} opacity="0.5" />
      <circle cx="13.6" cy="14.6" r="0.7" fill={b} opacity="0.5" />
      <circle cx="15.4" cy="10.4" r="0.6" fill={b} opacity="0.45" />
    </>
  ),
  onion: ({ fill, hi }) => (
    <>
      <path d="M12 6.4c4 0 6.8 3 6.8 7 0 4.6-3 7.6-6.8 7.6S5.2 18 5.2 13.4c0-4 2.8-7 6.8-7Z" fill={fill} />
      <path d="M12 6.4c-1 -1.6-.8-3 .6-4-.2 1.6.4 2.8 1.8 3.4" fill="#8FC96A" />
      <path d="M9.4 8.4c-1 1.6-1.4 3.2-1.2 5M14.6 8.4c1 1.6 1.4 3.2 1.2 5" stroke={hi} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
    </>
  ),
  pepper: ({ fill, hi }) => (
    <>
      <path d="M12 7.4c4 0 6.6 2.6 6.6 6.4 0 4-2.6 7-6.6 7s-6.6-3-6.6-7c0-3.8 2.6-6.4 6.6-6.4Z" fill={fill} />
      <path d="M12 7.4V4.6" stroke="#2F7A2A" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12.4 5.6c1.2-1.2 2.6-1.6 4-1-.6 1.4-2 2.2-4 1Z" fill="#4CBE4A" />
      <path d="M9.4 10c-.8 1.6-1 3.2-.6 5" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.6" />
    </>
  ),
  peas: ({ fill, hi }) => (
    <>
      <path d="M4 12.6c0-3.6 3.6-6.4 8.4-6.4 4.2 0 7.6 2.2 7.6 5.2 0 3.6-3.6 6.4-8.4 6.4C7.4 17.8 4 15.6 4 12.6Z" fill={fill} />
      <circle cx="8.6" cy="12.2" r="1.9" fill={hi} opacity="0.85" />
      <circle cx="12.6" cy="12.6" r="1.9" fill={hi} opacity="0.85" />
      <circle cx="16.4" cy="12" r="1.7" fill={hi} opacity="0.85" />
    </>
  ),
  sprout: ({ fill, hi }) => (
    <>
      <path d="M12 21v-8.4" stroke={fill} strokeWidth="2" strokeLinecap="round" />
      <path d="M12 13.4C9.4 13.4 7 11.6 6.4 8.6c3 0 5.2 1.6 5.6 4.8Z" fill={fill} />
      <path d="M12 12.4c.4-3.6 2.8-5.8 6.2-5.8-.4 3.6-2.8 5.8-6.2 5.8Z" fill={hi} />
    </>
  ),

  // ---- ořechy, luštěniny ----
  peanut: ({ fill, hi }) => (
    <>
      <path d="M8.6 3.4c2.6 0 4.2 2 4 4.4-.2 1.8.4 2.6 1.6 3.4 2.2 1.4 3 4 1.8 6.4-1.2 2.6-4.4 3.6-7 2.2-2.4-1.2-3.2-4-2-6.4.6-1.2.6-2-.4-3.2C4.8 8 5.4 5 7.6 3.8c.4-.2.8-.4 1-.4Z" fill={fill} />
      <circle cx="9.6" cy="8" r="1.1" fill={hi} opacity="0.55" />
      <circle cx="12.6" cy="15.4" r="1.3" fill={hi} opacity="0.5" />
    </>
  ),
  chestnut: ({ fill, hi }) => (
    <>
      <path d="M12 5.4c4.2 0 7 2.8 7 6.8 0 4.4-3 7.4-7 7.4s-7-3-7-7.4c0-4 2.8-6.8 7-6.8Z" fill={fill} />
      <path d="M12 5.4c-1.2-1.4-1-2.8.4-3.6.2 1.4.8 2.4 2 2.8" fill="#6B4A22" />
      <ellipse cx="12" cy="15" rx="3.4" ry="2.4" fill={hi} opacity="0.4" />
    </>
  ),
  beans: ({ fill, hi }) => (
    <>
      <path d="M5 10c0-2 1.8-3.4 4.2-3.4 2.6 0 4 1.6 4 3.4 0 2-1.8 3.4-4.2 3.4C6.4 13.4 5 11.8 5 10Z" fill={fill} />
      <path d="M11 15.4c0-2 1.8-3.4 4.2-3.4 2.6 0 4 1.6 4 3.4 0 2-1.8 3.4-4.2 3.4-2.6 0-4-1.6-4-3.4Z" fill={fill} opacity="0.85" />
      <path d="M7 9.4c.8-.8 1.8-1.2 3-1M13 14.8c.8-.8 1.8-1.2 3-1" stroke={hi} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
    </>
  ),
  seeds: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="12" r="4.2" fill="#6B4A22" />
      {[0, 60, 120, 180, 240, 300].map((d) => (
        <ellipse key={d} cx={12 + 6.6 * Math.cos((d * Math.PI) / 180)} cy={12 + 6.6 * Math.sin((d * Math.PI) / 180)} rx="2.6" ry="1.5" fill={fill} transform={`rotate(${d} ${12 + 6.6 * Math.cos((d * Math.PI) / 180)} ${12 + 6.6 * Math.sin((d * Math.PI) / 180)})`} />
      ))}
      <circle cx="10.8" cy="10.8" r="0.8" fill={hi} opacity="0.4" />
    </>
  ),

  // ---- sladké, rychlé ----
  chocolate: ({ fill, b }) => (
    <>
      <rect x="4.6" y="4.6" width="14.8" height="14.8" rx="1.6" fill={fill} />
      <path d="M12 4.6v14.8M4.6 12h14.8" stroke={b} strokeWidth="1.4" opacity="0.6" />
      <path d="M8.3 4.6v14.8M15.7 4.6v14.8M4.6 8.3h14.8M4.6 15.7h14.8" stroke={b} strokeWidth="0.9" opacity="0.35" />
    </>
  ),
  candy: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="12" r="4.8" fill={fill} />
      <path d="M7.6 10 3.4 7.4v9.2L7.6 14v-4ZM16.4 10l4.2-2.6v9.2L16.4 14v-4Z" fill={fill} opacity="0.75" />
      <circle cx="10.6" cy="10.6" r="1.2" fill={hi} opacity="0.6" />
    </>
  ),
  honey: ({ fill, hi }) => (
    <>
      <path d="M7 7.4h10v11.2a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7.4Z" fill={fill} />
      <rect x="6" y="5" width="12" height="2.8" rx="1.2" fill="#C98A06" />
      <path d="M9 11.4h6M9 14.6h6" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
      <path d="M10.4 3.4h3.2" stroke="#8A5A12" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  pizza: ({ fill, a }) => (
    <>
      <path d="M12 3 21.4 19.6a1.4 1.4 0 0 1-1.6 2C17 20.8 14.6 20.4 12 20.4s-5 .4-7.8 1.2a1.4 1.4 0 0 1-1.6-2L12 3Z" fill="#F0C070" />
      <path d="M12 6.4 18.6 18c-2.2-.6-4.4-.9-6.6-.9s-4.4.3-6.6.9L12 6.4Z" fill={fill} />
      <circle cx="12" cy="12" r="1.3" fill={a} />
      <circle cx="9.8" cy="15.4" r="1.1" fill={a} />
      <circle cx="14.2" cy="15.4" r="1.1" fill={a} />
    </>
  ),
  fries: ({ fill, hi }) => (
    <>
      <path d="M7.6 8.6h8.8l-1 10.4a2 2 0 0 1-2 1.8h-2.8a2 2 0 0 1-2-1.8L7.6 8.6Z" fill="#E24A3C" />
      <path d="M8.4 3.4h1.8v5.2H8.4zM11.1 2.2h1.8v6.4h-1.8zM13.8 3.8h1.8v4.8h-1.8z" fill={fill} />
      <path d="M6.8 11h10.4" stroke={hi} strokeWidth="1.4" opacity="0.5" />
    </>
  ),
  hotdog: ({ fill, hi }) => (
    <>
      <path d="M2.6 14.4c0-1.6 1.2-2.8 2.8-2.8h13.2c1.6 0 2.8 1.2 2.8 2.8s-1.2 2.8-2.8 2.8H5.4a2.8 2.8 0 0 1-2.8-2.8Z" fill="#E8B878" />
      <path d="M4 12.8c0-1.2 1-2.2 2.2-2.2h11.6c1.2 0 2.2 1 2.2 2.2s-1 2.2-2.2 2.2H6.2A2.2 2.2 0 0 1 4 12.8Z" fill={fill} />
      <path d="M6 12c1.4 1.4 2.8 1.4 4.2 0s2.8-1.4 4.2 0 2.8 1.4 3.6.4" stroke={hi} strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  drink: ({ fill, hi }) => (
    <>
      <path d="M6 8h12l-1.2 11.6a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8Z" fill={fill} />
      <rect x="5" y="6" width="14" height="2.6" rx="1.2" fill={hi} />
      <path d="M13.4 5.6 15.6 2" stroke="#E8E8E8" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M9 12h6" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity="0.4" />
    </>
  ),
  plate: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="12" r="8.6" fill={fill} opacity="0.35" />
      <circle cx="12" cy="12" r="8.6" stroke={hi} strokeWidth="1.5" />
      <circle cx="12" cy="12" r="4.6" stroke={hi} strokeWidth="1.2" opacity="0.6" />
    </>
  ),
}

// Který glyf a jakou barvou.
const TONE = {
  chicken: 'meat', turkey: 'meat', steak: 'meat', ham: 'ham', sausage: 'ham',
  bacon: 'ham', fish: 'fish', shrimp: 'shell', fishcake: 'pink',
  egg: 'egg', milk: 'dairy', yogurt: 'dairy', cheese: 'cheese', butter: 'butter',
  bread: 'bread', baguette: 'bread', rice: 'rice', ricecracker: 'bread',
  pasta: 'yellow', cereal: 'bread', corn: 'yellow',
  apple: 'red', pear: 'green', banana: 'yellow', orange: 'orange',
  grapes: 'purple', strawberry: 'red', watermelon: 'red', kiwi: 'green',
  blueberry: 'blue', avocado: 'green', olive: 'olive', tomato: 'red',
  broccoli: 'green', leafy: 'leaf', carrot: 'orange', cucumber: 'green',
  potato: 'nut', onion: 'dairy', pepper: 'red', peas: 'green', sprout: 'leaf',
  peanut: 'nut', chestnut: 'brown', beans: 'brown', seeds: 'nut',
  chocolate: 'cocoa', candy: 'pink', honey: 'yellow', pizza: 'red',
  fries: 'yellow', hotdog: 'meat', drink: 'brown', plate: 'plain',
}

export default function FoodGlyph({ name, size = 24, ...rest }) {
  const shape = SHAPES[name] || SHAPES.plate
  return (
    <F size={size} tone={TONE[name] || 'plain'} {...rest}>
      {shape}
    </F>
  )
}
