// =============================================================
//  GLYFY — barevné ikony, které v appce nahradily emoji.
//
//  Proč vůbec: emoji vykresluje operační systém, takže 💪 vypadá na
//  iPhonu jinak než na Androidu i v prohlížeči, nejde jim nastavit
//  barva a v tmavém UI působí jako nálepka odjinud. Tyhle glyfy jsou
//  SVG — stejné všude, laditelné barvou tématu a ostré v jakékoli
//  velikosti.
//
//  Styl navazuje na odznaky ranků: plný tvar s přechodem odspodu
//  nahoru a světlou hranou, ne tenká linka (ta už v appce je, viz
//  icons.jsx — ta sada zůstává pro navigaci a ovládací prvky).
//
//  Použití:
//    <Glyph name="trophy" size={28} />
//    <Glyph name="celebrate" size={64} motion="burst" />
// =============================================================
import { useId } from 'react'

// Paleta glyfů. Každý má hlavní a tmavší tón (přechod) a světlo.
// Držíme se barev, které už v appce jsou (gold, danger, success…),
// aby ikony nevypadaly jako cizí sada.
const P = {
  gold: ['#FFD75E', '#C98A06', '#FFF3BE'],
  bronze: ['#E8964A', '#8A4414', '#FFD0A6'],
  red: ['#FF5B6B', '#A81028', '#FFC2C9'],
  pink: ['#FF4D8D', '#A3005B', '#FFC7DE'],
  blue: ['#5CB4FF', '#1257A8', '#CDE8FF'],
  cyan: ['#4FD8E8', '#0B7C8C', '#C6F6FB'],
  green: ['#4BE08C', '#0F7A3D', '#C4FADB'],
  violet: ['#B87CF6', '#5B1C9E', '#E6D2FF'],
  slate: ['#A9B4C4', '#4A5566', '#E4EAF2'],
  cream: ['#FFE3B0', '#B07A26', '#FFF6E2'],
  // Tmavý tón pro glyfy NA barevné ploše (dlaždice dne na dashboardu).
  // Barevný glyf na stejně barevné dlaždici zmizí — stejně jako by zmizelo
  // bílé tlačítko play, proto je i ono tmavé.
  ink: ['#2A2A2A', '#000000', '#6A6A6A'],
}

// Obal: vlastní přechod pro každou instanci (useId — jinak by se
// gradienty se stejným id mezi ikonami přepisovaly) + třída pohybu.
function G({ size = 24, tone = 'gold', motion, title, children, ...rest }) {
  const uid = useId().replace(/:/g, '')
  const [a, b, hi] = P[tone] || P.gold
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={motion ? `glyph glyph-${motion}` : 'glyph'}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      <defs>
        <linearGradient id={`g${uid}`} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor={hi} />
          <stop offset="0.45" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <linearGradient id={`s${uid}`} x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor={hi} stopOpacity="0.9" />
          <stop offset="1" stopColor={a} stopOpacity="0.25" />
        </linearGradient>
      </defs>
      {children({ fill: `url(#g${uid})`, sheen: `url(#s${uid})`, a, b, hi })}
    </svg>
  )
}

// ---------- jednotlivé glyfy ----------
// Každý dostane barvy z obalu, takže se tvar a paleta drží odděleně.

const SHAPES = {
  // Oslava po tréninku — kornout a odlétající kousky.
  celebrate: ({ fill, hi, a }) => (
    <>
      <path d="M3.4 20.6 9 9l6 6-11.6 5.6a.6.6 0 0 1-.8-.8Z" fill={fill} />
      <path d="M9 9l6 6-2.6 1.3L7.7 11.6 9 9Z" fill={hi} opacity="0.35" />
      <circle cx="17.5" cy="4.5" r="1.3" fill={a} />
      <circle cx="21" cy="9" r="1" fill={hi} />
      <circle cx="13.5" cy="3" r="1" fill={hi} />
      <path d="M19 13.5h2.5M20.2 12.2v2.6" stroke={a} strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),

  // Pohár — osobní rekord, dokončené tréninky.
  trophy: ({ fill, hi }) => (
    <>
      <path d="M7 3h10v6a5 5 0 0 1-10 0V3Z" fill={fill} />
      <path d="M7 4.5H4.8a.8.8 0 0 0-.8.8V7a3.5 3.5 0 0 0 3 3.46M17 4.5h2.2a.8.8 0 0 1 .8.8V7a3.5 3.5 0 0 1-3 3.46" stroke={hi} strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <path d="M10.5 14h3l.5 3.5h-4l.5-3.5Z" fill={fill} />
      <rect x="7.5" y="17.5" width="9" height="2.8" rx="1" fill={fill} />
      <path d="M9.3 4.6v3.6" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
    </>
  ),

  // Terč — cíl (kalorie, cílová opakování).
  target: ({ fill, a, hi }) => (
    <>
      <circle cx="12" cy="12" r="9" fill={fill} opacity="0.22" />
      <circle cx="12" cy="12" r="9" stroke={a} strokeWidth="1.7" />
      <circle cx="12" cy="12" r="5.2" stroke={a} strokeWidth="1.5" opacity="0.75" />
      <circle cx="12" cy="12" r="2" fill={hi} />
    </>
  ),

  // Řetěz — superset (dva cviky svázané dohromady).
  link: ({ a, hi }) => (
    <>
      <path d="M10 14a3.6 3.6 0 0 1 0-5l2-2a3.6 3.6 0 0 1 5 5l-1 1" stroke={hi} strokeWidth="2" strokeLinecap="round" />
      <path d="M14 10a3.6 3.6 0 0 1 0 5l-2 2a3.6 3.6 0 0 1-5-5l1-1" stroke={a} strokeWidth="2" strokeLinecap="round" />
    </>
  ),

  // Disketa — uložit jako rutinu.
  save: ({ fill, hi }) => (
    <>
      <path d="M4 5.6A1.6 1.6 0 0 1 5.6 4h10.2L20 8.2v10.2A1.6 1.6 0 0 1 18.4 20H5.6A1.6 1.6 0 0 1 4 18.4V5.6Z" fill={fill} />
      <rect x="8" y="4" width="8" height="5" rx="0.8" fill={hi} opacity="0.9" />
      <rect x="7" y="12.5" width="10" height="7.5" rx="1" fill={hi} opacity="0.45" />
      <rect x="13" y="5" width="2" height="3" rx="0.5" fill="#1a1a1a" opacity="0.45" />
    </>
  ),

  // Oko — režim hosta, náhled.
  eye: ({ fill, hi, a }) => (
    <>
      <path d="M2.6 12S6 6.2 12 6.2 21.4 12 21.4 12 18 17.8 12 17.8 2.6 12 2.6 12Z" fill={fill} opacity="0.28" stroke={a} strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3.1" fill={fill} />
      <circle cx="10.9" cy="10.9" r="1" fill={hi} />
    </>
  ),

  // Zkumavka — demo účet.
  flask: ({ fill, hi, a }) => (
    <>
      <path d="M10 3h4v6.2l4.3 7.4A2 2 0 0 1 16.6 20H7.4a2 2 0 0 1-1.7-3.4L10 9.2V3Z" fill={fill} opacity="0.35" stroke={a} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M7.9 15h8.2l2 3.4A1.4 1.4 0 0 1 16.9 20H7.1a1.4 1.4 0 0 1-1.2-1.6L7.9 15Z" fill={fill} />
      <path d="M9 2.6h6" stroke={hi} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="11" cy="17.4" r="0.9" fill={hi} opacity="0.8" />
    </>
  ),

  // Ozubené kolo — nastavení.
  gear: ({ fill, hi }) => (
    <>
      <path d="M12 2.6l1.5 2.1 2.5-.5.4 2.5 2.3 1.1-1.2 2.3 1.2 2.3-2.3 1.1-.4 2.5-2.5-.5L12 21.4l-1.5-2.1-2.5.5-.4-2.5-2.3-1.1 1.2-2.3-1.2-2.3 2.3-1.1.4-2.5 2.5.5L12 2.6Z" fill={fill} />
      <circle cx="12" cy="12" r="3.2" fill="#12120f" opacity="0.55" />
      <circle cx="12" cy="12" r="3.2" stroke={hi} strokeWidth="1.2" opacity="0.7" />
    </>
  ),

  // Dokument — zásady ochrany údajů, podpora.
  doc: ({ fill, hi }) => (
    <>
      <path d="M6 3.6A1.6 1.6 0 0 1 7.6 2h6L19 7.4v13A1.6 1.6 0 0 1 17.4 22H7.6A1.6 1.6 0 0 1 6 20.4V3.6Z" fill={fill} />
      <path d="M13.6 2 19 7.4h-4.4a1 1 0 0 1-1-1V2Z" fill={hi} opacity="0.85" />
      <path d="M9 12h7M9 15h7M9 18h4.5" stroke="#12120f" strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
    </>
  ),

  // Sloupcový graf — export dat, statistiky.
  chart: ({ fill, hi, a }) => (
    <>
      <rect x="3.5" y="13" width="4" height="7.5" rx="1.2" fill={fill} opacity="0.65" />
      <rect x="10" y="8.5" width="4" height="12" rx="1.2" fill={fill} />
      <rect x="16.5" y="4" width="4" height="16.5" rx="1.2" fill={fill} opacity="0.85" />
      <path d="M5.5 11 12 6.5 18.5 2.5" stroke={hi} strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
      <circle cx="18.5" cy="2.6" r="1.4" fill={a} />
    </>
  ),

  // Fotoaparát — skener čárového kódu.
  camera: ({ fill, hi, a }) => (
    <>
      <path d="M3 8.4A2 2 0 0 1 5 6.4h2.2l1.2-2h7.2l1.2 2H19a2 2 0 0 1 2 2v9.2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.4Z" fill={fill} />
      <circle cx="12" cy="13" r="4.2" fill="#12120f" opacity="0.5" />
      <circle cx="12" cy="13" r="4.2" stroke={hi} strokeWidth="1.3" opacity="0.8" />
      <circle cx="10.6" cy="11.6" r="1.2" fill={hi} opacity="0.7" />
      <circle cx="18" cy="9.4" r="0.9" fill={a} />
    </>
  ),

  // Biceps — den Upper. Stavěný z jednoduchých objemů (předloktí, pěst,
  // nadloktí, bicepsová kopule), ne z jedné kudrlinky: na 30 px na dlaždici
  // se z detailní kresby stane šmouha.
  arm: ({ fill, hi }) => (
    <>
      <rect x="8" y="12.4" width="13" height="6.6" rx="3.3" fill={fill} />
      <path d="M8.6 13.4c0-3.9 2.6-6.5 6.2-6.5 3.4 0 5.9 2.2 6.3 5.7.2 1.6-.8 2.8-2.4 2.8H10.8c-1.4 0-2.2-.8-2.2-2Z" fill={fill} />
      <rect x="4.2" y="4" width="6.3" height="11" rx="3.15" fill={fill} />
      <circle cx="7.35" cy="4.6" r="3.35" fill={fill} />
      <path d="M11.8 10.6c1.4-1.2 3-1.6 4.8-1.2" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
    </>
  ),

  // Noha — den Lower. Stehno vodorovně, lýtko dolů, chodidlo — silueta
  // dřepu, ne anatomický nákres.
  leg: ({ fill, hi }) => (
    <>
      <rect x="5.6" y="3.2" width="13.4" height="7.2" rx="3.6" fill={fill} />
      <rect x="12.4" y="7.6" width="6.8" height="11" rx="3.4" fill={fill} />
      <path d="M12.4 10.6c0-1.7 1.2-2.8 3-2.8 1.9 0 3.1 1.3 3.1 3.4 0 2.5-1.2 4.2-3.1 4.2-1.7 0-3-1.7-3-4.8Z" fill={fill} />
      <path d="M12.6 17.4h6.6c1.5 0 2.4 1 2.4 2.1 0 1.2-1 1.9-2.4 1.9h-8.6c-1 0-1.7-.6-1.7-1.5 0-1 .7-1.7 1.9-2.1Z" fill={fill} />
      <path d="M8.6 5.6c2-.9 3.9-.9 5.8 0" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
    </>
  ),

  // Činka — obecná rutina, prázdný trénink.
  barbell: ({ fill, hi, a }) => (
    <>
      <rect x="2" y="10.4" width="2.6" height="3.2" rx="0.9" fill={a} />
      <rect x="4.8" y="8.2" width="3.2" height="7.6" rx="1.2" fill={fill} />
      <rect x="8.2" y="11" width="7.6" height="2" rx="1" fill={hi} opacity="0.9" />
      <rect x="16" y="8.2" width="3.2" height="7.6" rx="1.2" fill={fill} />
      <rect x="19.4" y="10.4" width="2.6" height="3.2" rx="0.9" fill={a} />
    </>
  ),

  // Koruna — nejvyšší rank.
  crown: ({ fill, hi }) => (
    <>
      <path d="M3 8.6l3.6 3 3.2-5.2a1.4 1.4 0 0 1 2.4 0l3.2 5.2 3.6-3c.9-.8 2.2 0 2 1.2l-1.7 8.4a1.5 1.5 0 0 1-1.5 1.2H6.2a1.5 1.5 0 0 1-1.5-1.2L3 9.8C2.8 8.6 4.1 7.8 5 8.6Z" fill={fill} />
      <circle cx="12" cy="15.2" r="1.3" fill={hi} opacity="0.85" />
      <path d="M5.5 18.6h13" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
    </>
  ),

  // Hvězda — nový cvik v rozboru.
  star: ({ fill, hi }) => (
    <>
      <path d="M12 2.8l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9L12 2.8Z" fill={fill} />
      <path d="M12 4.8l2 4.3" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
    </>
  ),

  // Šipka nahoru / dolů / váha — cíle v onboardingu.
  up: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="12" r="9.4" fill={fill} opacity="0.22" />
      <path d="M12 6.6 18 14h-3.6v3.8h-4.8V14H6l6-7.4Z" fill={fill} />
      <path d="M12 8.4 15.6 13" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
    </>
  ),
  down: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="12" r="9.4" fill={fill} opacity="0.22" />
      <path d="M12 17.4 6 10h3.6V6.2h4.8V10H18l-6 7.4Z" fill={fill} />
      <path d="M9.8 10.4h4.4" stroke={hi} strokeWidth="1.3" strokeLinecap="round" opacity="0.5" />
    </>
  ),
  scale: ({ fill, hi, a }) => (
    <>
      <path d="M12 3.2v15.4" stroke={a} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4.6 6.6h14.8" stroke={a} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="3.4" r="1.6" fill={fill} />
      <path d="M4.6 6.6 1.8 12.4a2.9 2.9 0 0 0 5.6 0L4.6 6.6Z" fill={fill} opacity="0.8" />
      <path d="M19.4 6.6l-2.8 5.8a2.9 2.9 0 0 0 5.6 0l-2.8-5.8Z" fill={fill} opacity="0.8" />
      <rect x="8.2" y="18.2" width="7.6" height="2.4" rx="1.2" fill={fill} />
      <path d="M4.6 8.4 3.2 11.4" stroke={hi} strokeWidth="1.1" strokeLinecap="round" opacity="0.5" />
    </>
  ),

  // Fajfka a sdílení — rank-up overlay.
  check: ({ fill, hi }) => (
    <>
      <circle cx="12" cy="12" r="9.4" fill={fill} />
      <path d="m7.6 12.3 3 3 5.8-6.2" stroke="#0d1a12" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
      <path d="M6.6 7.4A9.4 9.4 0 0 1 14 4" stroke={hi} strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
    </>
  ),
  share: ({ fill, hi, a }) => (
    <>
      <circle cx="17.6" cy="5.4" r="2.9" fill={fill} />
      <circle cx="6.4" cy="12" r="2.9" fill={fill} opacity="0.85" />
      <circle cx="17.6" cy="18.6" r="2.9" fill={fill} />
      <path d="M9 10.5 15 7M9 13.5l6 3.5" stroke={a} strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="16.7" cy="4.5" r="0.9" fill={hi} opacity="0.7" />
    </>
  ),

  // Plamen — série (streak). Line verze je v icons.jsx, tahle je plná.
  flame: ({ fill, hi }) => (
    <>
      <path d="M12 2.4c3.4 3 5 5.7 5 8.2 0 1.3-.4 2.4-1.1 3.3.9.2 1.6 1 1.6 2.1 0 2.5-2.4 4.6-5.5 4.6S6.5 18.5 6.5 16c0-1.9.9-3.6 2.2-5.3-.1 1.3.3 2.3 1.2 3 .5-4.2 1.2-7 2.1-11.3Z" fill={fill} />
      <path d="M12 12.6c1.3 1.1 2 2.3 2 3.6 0 1.3-.9 2.3-2 2.3s-2-1-2-2.3c0-1.3.7-2.5 2-3.6Z" fill={hi} opacity="0.8" />
    </>
  ),
}

// =============================================================
//  IKONA DNE SPLITU (Upper / Lower) — největší ikona v appce, sedí na
//  barevné dlaždici na dashboardu.
//
//  Proč vlastní komponenta a ne obyčejný glyf: potřebuje DVĚ barvy
//  najednou — tmavou siluetu a rozsvícenou partii. Tmavá silueta drží
//  čitelnost na barevné dlaždici (stejně jako tlačítko play vedle),
//  světlá partie říká, co se dneska maká.
//
//  Motiv není nářadí ani písmeno, ale TĚLO: V-silueta trupu pro Upper
//  (delty, prsa, záda, pas) a mocná základna pro Lower (pánev,
//  kvadricepsy, lýtka). Obě sdílí jeden světelný model — světlo zleva
//  shora, kovový přechod, neonový rim v barvě dne, skleněný odlesk —
//  takže vedle sebe vypadají jako pár, ne jako dvě náhodné ikony.
//
//  Cesta sem vedla přes dva slepé pokusy (zatínaný biceps a pokrčená
//  noha). Oba selhaly na tom samém: anatomický detail kreslený od ruky
//  se v 30 px slije v kaňku. Pomohlo až stavět od siluety, dívat se na
//  výsledek ve zvětšení vedle zmenšeniny a detail malovat TMAVOU do
//  kovu místo světlé navrch.
// =============================================================

// V-silueta trupu: krk se zářezem, široké delty, prsa, břicho, pas.
const TORSO =
  'M24 9c-1.4-2.6-2.6-3.6-4.2-4-4.4 1-8.4 2.8-11.6 5.8C3.4 15.2 1.6 20 3.2 24.6c1.5 4.2 5.6 7 9.8 9.4 2.4 1.4 3.4 3.4 3.6 6.4l.2 2.4c.1.9.8 1.4 1.6 1.4h11.2c.8 0 1.5-.5 1.6-1.4l.2-2.4c.2-3 1.2-5 3.6-6.4 4.2-2.4 8.3-5.2 9.8-9.4 1.6-4.6-.2-9.4-5-13.8-3.2-3-7.2-4.8-11.6-5.8-1.6.4-2.8 1.4-4.2 4Z'

// Mocná základna: pánev, rozšířené kvadricepsy, kolena, lýtka.
const LEGS =
  'M15.2 4.2h17.6c1.3 0 2.3 1 2.4 2.3l.4 5.2c2.6 5 3.2 9.6 1.2 13.8-1.4 3-1 5.2-1.4 8.4-.3 2.6-.4 5-.4 7.2 0 1.2-.9 2.1-2.1 2.1h-3.9c-1.2 0-2.1-.9-2.1-2.1v-8.6c0-1.9-.6-2.9-1.5-2.9s-1.5 1-1.5 2.9v8.6c0 1.2-.9 2.1-2.1 2.1h-3.9c-1.2 0-2.1-.9-2.1-2.1 0-2.2-.1-4.6-.4-7.2-.4-3.2 0-5.4-1.4-8.4-2-4.2-1.4-8.8 1.2-13.8l.4-5.2c.1-1.3 1.1-2.3 2.4-2.3Z'

// Svalová kresba se maluje TMAVOU barvou do kovu, ne světlou navrch:
// světlá skvrna uprostřed tvaru na malé velikosti přebije obrys.
const TORSO_LINES = (
  <>
    <path d="M19.8 5.4c1.6 2.6 6.8 2.6 8.4 0" stroke="#0D1016" strokeWidth="1.7" strokeLinecap="round" opacity="0.5" fill="none" />
    <path d="M24 11.4v10.2" stroke="#0D1016" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
    <path d="M9.8 15.4c2.2 6 7.2 8.6 14.2 6.6" stroke="#0D1016" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" fill="none" />
    <path d="M38.2 15.4c-2.2 6-7.2 8.6-14.2 6.6" stroke="#0D1016" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" fill="none" />
    <path d="M24 24.6v13.2" stroke="#0D1016" strokeWidth="1.3" strokeLinecap="round" opacity="0.36" />
    <path d="M19.6 28.2h8.8M20.1 32.8h7.8M20.6 37h6.8" stroke="#0D1016" strokeWidth="1.2" strokeLinecap="round" opacity="0.3" />
  </>
)

const LEGS_LINES = (
  <>
    <path d="M24 4.6v7.8" stroke="#0D1016" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
    <path d="M13.4 12.4c1.2 6 3 10 5.8 12.6M34.6 12.4c-1.2 6-3 10-5.8 12.6" stroke="#0D1016" strokeWidth="1.8" strokeLinecap="round" opacity="0.4" fill="none" />
    <path d="M14.8 27.4c1.8 1.4 3.6 1.9 5.4 1.6M33.2 27.4c-1.8 1.4-3.6 1.9-5.4 1.6" stroke="#0D1016" strokeWidth="1.4" strokeLinecap="round" opacity="0.32" fill="none" />
    <ellipse cx="16.6" cy="36" rx="2.3" ry="3.8" fill="#0D1016" opacity="0.2" />
    <ellipse cx="31.4" cy="36" rx="2.3" ry="3.8" fill="#0D1016" opacity="0.2" />
  </>
)

// Vrstvy zespodu nahoru: neonová záře → broušený kov → svalová kresba →
// neonový rim light (světlo dne olízne obrys) → skleněný odlesk zleva
// shora. Osvětlení je u obou ikon stejné, aby vedle sebe patřily k sobě.
export function SplitGlyph({ part = 'upper', size = 30, neon = '#5BA8FF', ...rest }) {
  const uid = useId().replace(/:/g, '')
  const upper = part !== 'lower'
  const d = upper ? TORSO : LEGS
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="glyph" aria-hidden="true" {...rest}>
      <defs>
        <linearGradient id={`st${uid}`} x1="10" y1="2" x2="38" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8E9AAB" />
          <stop offset="0.42" stopColor="#4A5462" />
          <stop offset="1" stopColor="#1A1E26" />
        </linearGradient>
        <linearGradient id={`ne${uid}`} x1="6" y1="44" x2="42" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor={neon} />
          <stop offset="1" stopColor={neon} stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id={`gl${uid}`} x1="12" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`bl${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path d={d} fill={neon} opacity="0.32" filter={`url(#bl${uid})`} />
      <path d={d} fill={`url(#st${uid})`} />
      {upper ? TORSO_LINES : LEGS_LINES}
      <path d={d} stroke={`url(#ne${uid})`} strokeWidth="1.7" fill="none" />
      <path d={d} stroke={`url(#gl${uid})`} strokeWidth="1" fill="none" />
    </svg>
  )
}

export default function Glyph({ name, ...rest }) {
  const shape = SHAPES[name]
  if (!shape) return null
  return <G {...rest}>{shape}</G>
}

// Výchozí barva pro každý glyf — ať se na každém místě nemusí dopisovat.
// Nevyváží se ven: mimo tenhle soubor ji nikdo nepotřebuje a eslint hlídá,
// aby komponentové soubory exportovaly jen komponenty (kvůli Fast Refresh).
const GLYPH_TONE = {
  celebrate: 'gold',
  trophy: 'gold',
  target: 'red',
  link: 'cyan',
  save: 'blue',
  eye: 'slate',
  flask: 'cyan',
  gear: 'slate',
  doc: 'slate',
  chart: 'blue',
  camera: 'slate',
  arm: 'blue',
  leg: 'red',
  barbell: 'slate',
  crown: 'gold',
  star: 'gold',
  up: 'green',
  down: 'blue',
  scale: 'slate',
  check: 'green',
  share: 'violet',
  flame: 'bronze',
}

// Ikona rutiny. Do `emoji` se dřív ukládal skutečný emoji znak a
// uživatelům sedí v uložených rutinách dodnes — proto: známý klíč
// vykreslíme jako glyf, cokoli jiného necháme projít jako text.
// Bez toho by starým rutinám ikona zmizela.
export function RoutineGlyph({ value, size = 24, tone, ...rest }) {
  if (value && SHAPES[value]) return <Gl name={value} size={size} tone={tone} {...rest} />
  return <span style={{ fontSize: size * 0.85, lineHeight: 1 }}>{value || '🏋️'}</span>
}

// Glyf s výchozí barvou (tone se dá pořád přebít).
export function Gl({ name, tone, ...rest }) {
  return <Glyph name={name} tone={tone || GLYPH_TONE[name] || 'gold'} {...rest} />
}
