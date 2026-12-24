// Sada SVG ikon — bez závislosti navíc. Dvoutónový styl: zaoblený obrys
// a uvnitř slabá výplň stejné barvy (`tone`), takže ikona má tělo i na
// tmavém pozadí. Dědí barvu z `currentColor` a velikost z prop `size`.
const tone = { fill: 'currentColor', fillOpacity: 0.24 }
const solid = { fill: 'currentColor', stroke: 'none' }

function Svg({ size = 24, children, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const LockIcon = (p) => (
  <Svg {...p}>
    <rect x="5" y="11" width="14" height="10" rx="3" {...tone} />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    <path d="M12 15v2" />
  </Svg>
)

export const HomeIcon = (p) => (
  <Svg {...p}>
    <path d="M4 10.6 10.7 4.5a2 2 0 0 1 2.6 0L20 10.6V18a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3Z" {...tone} />
    <path d="M9.5 21v-4.5a2.5 2.5 0 0 1 5 0V21" />
  </Svg>
)

export const HistoryIcon = (p) => (
  <Svg {...p}>
    <circle cx="12.5" cy="12" r="8.5" {...tone} stroke="none" />
    <path d="M4 12a8.5 8.5 0 1 0 2.6-6.1L4 8.4" />
    <path d="M4 3.8v4.6h4.6" />
    <path d="M12.5 7.8V12l2.8 1.8" />
  </Svg>
)

export const AppleIcon = (p) => (
  <Svg {...p}>
    <path d="M12 20.9c1.4 0 2.4 1 3.7 1 2.8 0 5.3-6.6 5.3-11.2A4.6 4.6 0 0 0 16.6 6C14.6 6 13 7.2 12 7.6 11 7.200 9.400 6 7.400 6A4.600 4.600 0 0 0 3 10.700C3 15.300 5.500 21.900 8.300 21.900c1.300 0 2.300-1 3.700-1Z" {...tone} />
    <path d="M12 7.300C12 4.700 13.300 3 15.500 2.500" />
  </Svg>
)

export const ChartIcon = (p) => (
  <Svg {...p}>
    <rect x="3.500" y="12.500" width="4.400" height="8" rx="1.600" {...tone} />
    <rect x="9.800" y="8" width="4.400" height="12.500" rx="1.600" {...tone} />
    <rect x="16.100" y="3.500" width="4.400" height="17" rx="1.600" {...solid} />
  </Svg>
)

export const UserIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4.200" {...tone} />
    <path d="M4.500 20.500c.4-3.900 3.300-6 7.500-6s7.100 2.100 7.500 6Z" {...tone} />
  </Svg>
)

export const PlusIcon = (p) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" strokeWidth="2.600" />
  </Svg>
)

export const TrashIcon = (p) => (
  <Svg {...p}>
    <path d="M6 7l.9 11.300A2.900 2.900 0 0 0 9.800 21h4.400a2.900 2.900 0 0 0 2.900-2.700L18 7Z" {...tone} />
    <path d="M4 7h16M9 7V5.500A1.500 1.500 0 0 1 10.500 4h3A1.500 1.500 0 0 1 15 5.500V7" />
    <path d="M10.200 11v5.500M13.800 11v5.500" />
  </Svg>
)

export const DumbbellIcon = (p) => (
  <Svg {...p}>
    <rect x="4.700" y="6" width="4" height="12" rx="1.700" {...tone} />
    <rect x="15.300" y="6" width="4" height="12" rx="1.700" {...tone} />
    <path d="M8.700 12h6.600" strokeWidth="2.600" />
    <path d="M2 9.700v4.600M22 9.700v4.600" strokeWidth="2.200" />
  </Svg>
)

export const FlameIcon = (p) => (
  <Svg {...p}>
    <path d="M12.300 2.800c.5 3.200 5.900 5.300 5.900 11a6.200 6.200 0 0 1-12.400 0c0-2.600 1.300-4.300 2.600-5.700.2 1.500.8 2.400 1.700 2.900-.2-3.300.4-6 2.200-8.200Z" {...tone} />
    <path d="M12 13.200c1.300 1.100 2 2 2 3.200a2 2 0 0 1-4 0c0-1.200.7-2.100 2-3.200Z" {...solid} />
  </Svg>
)

export const ClockIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.800" {...tone} />
    <path d="M12 7.300V12l3 1.900" />
  </Svg>
)

export const TrophyIcon = (p) => (
  <Svg {...p}>
    <path d="M7 4h10v5.500a5 5 0 0 1-10 0Z" {...tone} />
    <path d="M7 5.500H4V7a3.400 3.400 0 0 0 3.300 3.400M17 5.500h3V7a3.400 3.400 0 0 1-3.300 3.400" />
    <path d="M12 14.500V17" />
    <rect x="8" y="17.200" width="8" height="3.600" rx="1.300" {...tone} />
  </Svg>
)

export const ChevronRight = (p) => (
  <Svg {...p}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
)

export const CheckIcon = (p) => (
  <Svg {...p}>
    <path d="m4.500 12.500 5 5L19.500 6.500" strokeWidth="2.800" />
  </Svg>
)

export const XIcon = (p) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
)

export const PlayIcon = (p) => (
  <Svg {...p}>
    <path d="M7.500 5.300v13.400a1.200 1.200 0 0 0 1.800 1l11-6.700a1.200 1.200 0 0 0 0-2l-11-6.700a1.200 1.200 0 0 0-1.800 1Z" {...solid} />
  </Svg>
)

export const SearchIcon = (p) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" {...tone} />
    <path d="m20.500 20.500-4.300-4.300" />
  </Svg>
)

// Osobní váha — vstup do trackeru váhy.
export const ScaleIcon = (p) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" {...tone} />
    <path d="M7.500 10.500a5 5 0 0 1 9 0Z" />
    <path d="m12 10.500 1.500-2.300" />
  </Svg>
)

// Tužka — úprava (split, den).
export const PencilIcon = (p) => (
  <Svg {...p}>
    <path d="M15.800 4.200a2.500 2.500 0 0 1 3.600 0l.4.4a2.500 2.500 0 0 1 0 3.600L8.800 19.200 4 20l.8-4.800Z" {...tone} />
    <path d="m13.700 6.300 4 4" />
  </Svg>
)

// Tři tečky — menu cviku.
export const MoreIcon = (p) => (
  <Svg {...p}>
    <circle cx="5" cy="12" r="1.9" {...solid} />
    <circle cx="12" cy="12" r="1.9" {...solid} />
    <circle cx="19" cy="12" r="1.9" {...solid} />
  </Svg>
)

// Dva spojené články — superset.
export const LinkIcon = (p) => (
  <Svg {...p}>
    <rect x="2.5" y="7.5" width="11" height="9" rx="4.500" {...tone} />
    <rect x="10.500" y="7.500" width="11" height="9" rx="4.500" {...tone} />
  </Svg>
)

// Šipky doleva a doprava — jednoruční cvik (L / R).
export const SidesIcon = (p) => (
  <Svg {...p}>
    <path d="M12 4v16" />
    <path d="M8 8.500 4.500 12 8 15.500M16 8.500l3.500 3.500-3.500 3.500" />
  </Svg>
)
