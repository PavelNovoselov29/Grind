import fs from 'node:fs'

const BG = '#080808'
const CARD = '#111111'
const LINE = '#222222'
const ACCENT = '#FF6A1A'
const DIM = '#D64A08'
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

// Každý znak má VLASTNÍ geometrii, kreslenou od nuly. Postupně přibývá
// vrstev: holá deska → trám → zuby → nýty → paprsky → trhlina → věnec →
// koruna. Barva se drží jednoho akcentu, mění se jen plnost.
const RANKS = [
  {
    id: 'Uporny',
    name: 'УПОРНЫЙ',
    epitaph: 'ты просто приходил снова. вес это заметил.',
    details: [
      'форма — голая шестигранная плита',
      'наполнение — контур, пустое ядро',
      'метка — один шеврон',
    ],
    svg: `
      <polygon points="110,14 196,62 196,158 110,206 24,158 24,62" fill="none" stroke="${ACCENT}" stroke-width="3" opacity="0.75"/>
      <polygon points="110,44 170,78 170,142 110,176 50,142 50,78" fill="${ACCENT}" opacity="0.08"/>
      <polygon points="110,96 134,128 110,118 86,128" fill="${ACCENT}"/>`,
  },
  {
    id: 'Nesgibaemy',
    name: 'НЕСГИБАЕМЫЙ',
    epitaph: 'он гнул тебя, но не сложил.',
    details: [
      'форма — плита с осевым трамом',
      'наполнение — ядро залито наполовину',
      'метка — два шеврона',
    ],
    svg: `
      <polygon points="110,14 196,62 196,158 110,206 24,158 24,62" fill="none" stroke="${ACCENT}" stroke-width="3"/>
      <polygon points="110,44 170,78 170,142 110,176 50,142 50,78" fill="${ACCENT}" opacity="0.12"/>
      <rect x="103" y="44" width="14" height="132" fill="${ACCENT}" opacity="0.85"/>
      <polygon points="110,86 134,116 110,106 86,116" fill="${ACCENT}"/>
      <polygon points="110,116 134,146 110,136 86,146" fill="${ACCENT}" opacity="0.7"/>`,
  },
  {
    id: 'Neustupchivy',
    name: 'НЕУСТУПЧИВЫЙ',
    epitaph: 'ты перестал торговаться с последним повтором.',
    details: [
      'форма — щит с зубчатой кромкой',
      'наполнение — ядро плотное',
      'метка — три шеврона',
    ],
    svg: `
      <polygon points="110,12 200,52 200,140 110,208 20,140 20,52" fill="none" stroke="${ACCENT}" stroke-width="3"/>
      <polygon points="110,40 176,70 176,136 110,178 44,136 44,70" fill="${ACCENT}" opacity="0.18"/>
      <path d="M20,52 L8,62 L20,72 M200,52 L212,62 L200,72" fill="none" stroke="${ACCENT}" stroke-width="3"/>
      <path d="M20,112 L8,122 L20,132 M200,112 L212,122 L200,132" fill="none" stroke="${ACCENT}" stroke-width="3"/>
      <polygon points="110,74 134,104 110,94 86,104" fill="${ACCENT}"/>
      <polygon points="110,104 134,134 110,124 86,134" fill="${ACCENT}" opacity="0.8"/>
      <polygon points="110,134 134,164 110,154 86,164" fill="${ACCENT}" opacity="0.6"/>`,
  },
  {
    id: 'Zhelezny',
    name: 'ЖЕЛЕЗНЫЙ',
    epitaph: 'подход кончается тогда, когда скажешь ты.',
    details: [
      'форма — клёпаная плита',
      'наполнение — сплошная заливка',
      'метка — заклёпки по кромке',
    ],
    svg: `
      <polygon points="110,14 196,62 196,158 110,206 24,158 24,62" fill="${ACCENT}" opacity="0.9"/>
      <polygon points="110,46 168,80 168,140 110,174 52,140 52,80" fill="${BG}"/>
      <g fill="${ACCENT}">
        <circle cx="110" cy="26" r="5"/><circle cx="186" cy="70" r="5"/><circle cx="186" cy="150" r="5"/>
        <circle cx="110" cy="194" r="5"/><circle cx="34" cy="150" r="5"/><circle cx="34" cy="70" r="5"/>
      </g>
      <rect x="86" y="100" width="48" height="12" fill="${ACCENT}"/>
      <rect x="86" y="122" width="48" height="12" fill="${ACCENT}" opacity="0.6"/>`,
  },
  {
    id: 'Grozny',
    name: 'ГРОЗНЫЙ',
    epitaph: 'перед тобой проверяют штырь.',
    details: [
      'форма — плита с боковыми лучами',
      'наполнение — ядро с прорезью',
      'метка — острие вверх',
    ],
    svg: `
      <g stroke="${ACCENT}" stroke-width="3" fill="none" opacity="0.9">
        <path d="M24,62 L2,50 M24,158 L2,170 M196,62 L218,50 M196,158 L218,170"/>
      </g>
      <polygon points="110,14 196,62 196,158 110,206 24,158 24,62" fill="${ACCENT}" opacity="0.92"/>
      <polygon points="110,44 170,78 170,142 110,176 50,142 50,78" fill="${BG}"/>
      <polygon points="110,60 126,110 110,150 94,110" fill="${ACCENT}"/>
      <rect x="104" y="112" width="12" height="52" fill="${ACCENT}" opacity="0.55"/>`,
  },
  {
    id: 'Sokrushitel',
    name: 'СОКРУШИТЕЛЬ',
    epitaph: 'этот тренажёр чинят из-за тебя.',
    details: [
      'форма — расколотая плита',
      'наполнение — разлом по диагонали',
      'метка — обломок смещён',
    ],
    svg: `
      <polygon points="110,14 196,62 196,158 104,206 24,158 24,62" fill="${ACCENT}" opacity="0.95"/>
      <polygon points="110,14 132,80 96,108 128,132 104,206 24,158 24,62" fill="${BG}" opacity="0.55"/>
      <polyline points="110,14 132,80 96,108 128,132 104,206" fill="none" stroke="${BG}" stroke-width="6"/>
      <polyline points="110,14 132,80 96,108 128,132 104,206" fill="none" stroke="${ACCENT}" stroke-width="2"/>
      <polygon points="196,62 214,74 214,150 196,158" fill="${DIM}"/>`,
  },
  {
    id: 'Nepobezhdenny',
    name: 'НЕПОБЕЖДЁННЫЙ',
    epitaph: 'в этом зале тебя ничто не победило.',
    details: [
      'форма — плита в венце из дуг',
      'наполнение — сплошное, ядро-звезда',
      'метка — венец замкнут',
    ],
    svg: `
      <g fill="none" stroke="${ACCENT}" stroke-width="3" opacity="0.8">
        <path d="M46,180 C6,140 6,80 46,40"/>
        <path d="M174,180 C214,140 214,80 174,40"/>
      </g>
      <polygon points="110,18 190,64 190,156 110,202 30,156 30,64" fill="${ACCENT}"/>
      <polygon points="110,48 164,80 164,140 110,172 56,140 56,80" fill="${BG}"/>
      <polygon points="110,66 122,102 160,102 130,124 141,160 110,138 79,160 90,124 60,102 98,102" fill="${ACCENT}"/>`,
  },
  {
    id: 'Neprevzoydenny',
    name: 'НЕПРЕВЗОЙДЁННЫЙ',
    epitaph: 'число, которое ты назвал сам. выше нет ничего.',
    details: [
      'форма — корона-ромб в лучах',
      'наполнение — полная заливка, светлое ядро',
      'метка — лучи во все стороны',
    ],
    svg: `
      <g stroke="${ACCENT}" stroke-width="3" opacity="0.55">
        <path d="M110,0 L110,16 M110,204 L110,220 M10,110 L26,110 M194,110 L210,110"/>
        <path d="M38,38 L50,50 M182,38 L170,50 M38,182 L50,170 M182,182 L170,170"/>
      </g>
      <polygon points="110,16 190,62 190,158 110,204 30,158 30,62" fill="${ACCENT}"/>
      <polygon points="110,44 166,76 166,144 110,176 54,144 54,76" fill="${BG}"/>
      <polygon points="110,62 152,110 110,158 68,110" fill="${ACCENT}"/>
      <polygon points="110,88 130,110 110,132 90,110" fill="${BG}"/>`,
  },
]

const head = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
  <style>
    body { margin: 0; font-family: ${FONT}; background: ${BG}; }
    a { color: ${ACCENT}; } a:hover { color: ${DIM}; }
  </style>
</helmet>`

const foot = `</x-dc>
</body>
</html>
`

function rankBoard(r, i) {
  const details = r.details
    .map(
      (d) => `<div style="display: flex; align-items: center; gap: 10px;">
      <span style="width: 6px; height: 6px; background: ${ACCENT}; flex-shrink: 0;"></span>
      <span style="font-size: 12px; color: #d1d5db;">${d}</span>
    </div>`
    )
    .join('\n    ')

  return `${head}
<div style="width: 460px; height: 600px; box-sizing: border-box; background: ${BG}; padding: 36px 32px; display: flex; flex-direction: column; gap: 22px;">

  <div style="display: flex; align-items: center; justify-content: space-between;">
    <span style="font-size: 11px; font-weight: 700; letter-spacing: 0.22em; color: #6b7280;">GRIND · ЗНАК РАНГА</span>
    <span style="width: 34px; height: 2px; background: ${ACCENT}; opacity: ${(0.25 + i * 0.1).toFixed(2)};"></span>
  </div>

  <div style="display: flex; align-items: center; justify-content: center; height: 240px; background: ${CARD}; border: 1px solid ${LINE}; border-radius: 20px;">
    <svg width="220" height="220" viewBox="0 0 220 220" role="img" aria-label="${r.name}">${r.svg}
    </svg>
  </div>

  <div style="display: flex; flex-direction: column; gap: 8px;">
    <h1 style="margin: 0; font-size: 30px; line-height: 1; font-weight: 900; letter-spacing: 0.06em; color: #ffffff;">${r.name}</h1>
    <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #9ca3af; text-wrap: pretty;">${r.epitaph}</p>
  </div>

  <div style="height: 1px; background: ${LINE};"></div>

  <div style="display: flex; flex-direction: column; gap: 10px;">
    <span style="font-size: 10px; font-weight: 700; letter-spacing: 0.2em; color: #6b7280;">РАЗБОР ЗНАКА</span>
    ${details}
  </div>

</div>
${foot}`
}

for (const [i, r] of RANKS.entries()) fs.writeFileSync(`${r.id}.dc.html`, rankBoard(r, i))

const tiles = RANKS.map(
  (r, i) => `    <div style="display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 18px 10px; background: ${CARD}; border: 1px solid ${LINE}; border-radius: 16px;">
      <svg width="92" height="92" viewBox="0 0 220 220" role="img" aria-label="${r.name}">${r.svg}
      </svg>
      <span style="font-size: 11px; font-weight: 900; letter-spacing: 0.08em; color: ${
        i === RANKS.length - 1 ? ACCENT : '#e5e7eb'
      }; text-align: center;">${r.name}</span>
    </div>`
).join('\n')

fs.writeFileSync(
  'Main.dc.html',
  `${head}
<div style="width: 1040px; height: 700px; box-sizing: border-box; background: ${BG}; padding: 44px; display: flex; flex-direction: column; gap: 28px;">

  <div style="display: flex; align-items: flex-end; justify-content: space-between;">
    <div>
      <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.24em; color: #6b7280;">GRIND · СИЛА</p>
      <h1 style="margin: 0; font-size: 44px; line-height: 1; font-weight: 900; letter-spacing: -0.01em; color: #ffffff;">Лестница рангов</h1>
    </div>
    <p style="margin: 0; max-width: 330px; font-size: 13px; line-height: 1.55; color: #9ca3af; text-align: right; text-wrap: pretty;">
      Ранг даётся за поверженный вес, а не за время в зале. Знак усложняется с каждой ступенью: плита обрастает трамом, зубцами, заклёпками, лучами, потом раскалывается и в конце коронуется.
    </p>
  </div>

  <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px;">
${tiles}
  </div>

  <div style="margin-top: auto; display: flex; align-items: center; gap: 14px; padding-top: 20px; border-top: 1px solid ${LINE};">
    <span style="font-size: 10px; font-weight: 700; letter-spacing: 0.2em; color: #6b7280;">ПАЛИТРА</span>
    <span style="display: flex; gap: 8px;">
      <span style="width: 22px; height: 22px; border-radius: 6px; background: ${ACCENT};"></span>
      <span style="width: 22px; height: 22px; border-radius: 6px; background: ${DIM};"></span>
      <span style="width: 22px; height: 22px; border-radius: 6px; background: ${CARD}; border: 1px solid ${LINE};"></span>
      <span style="width: 22px; height: 22px; border-radius: 6px; background: ${BG}; border: 1px solid ${LINE};"></span>
    </span>
    <span style="margin-left: auto; font-size: 11px; color: #6b7280;">один акцент · без цифр · знак читается на тёмном</span>
  </div>

</div>
${foot}`
)

const artboards = [{ file: 'Main.dc.html', x: 0, y: 0, w: 1040, h: 700 }]
RANKS.forEach((r, i) => {
  const col = i % 4
  const row = Math.floor(i / 4)
  artboards.push({ file: `${r.id}.dc.html`, x: col * 560, y: 860 + row * 740, w: 460, h: 600 })
})

fs.writeFileSync(
  'canvas.json',
  JSON.stringify(
    {
      artboards,
      annotations: [
        {
          id: 'brief',
          x: 1120,
          y: 0,
          w: 300,
          text: 'Каждый ранг — отдельный артборд.\nМеняй форму, заливку и метку прямо на холсте.\nЦифр нет специально: вес живёт в приложении, знак несёт только характер.',
        },
      ],
      launch: { view: 'canvas' },
    },
    null,
    2
  )
)

console.log('written artboards:', RANKS.length + 1)
